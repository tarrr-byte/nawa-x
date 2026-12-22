
import { NextRequest, NextResponse } from "next/server";
import { randomInt } from "node:crypto";
import { prisma } from "../../../lib/prisma";

type RouteContext = {
  params: Promise<{ code: string }>;
};

function getRequestHostname(request: NextRequest): string {
  const forwardedHost = request.headers
    .get("x-forwarded-host")
    ?.split(",")[0]
    ?.trim();

  const host = forwardedHost || request.headers.get("host");

  if (host) {
    try {
      return new URL(`http://${host}`).hostname.toLowerCase();
    } catch {
      // Fall back to the request URL hostname.
    }
  }

  return request.nextUrl.hostname.toLowerCase();
}

export async function GET(
  request: NextRequest,
  context: RouteContext
) {
  try {
    const { code } = await context.params;
    const normalizedCode = code.trim().toLowerCase();
    const requestHostname = getRequestHostname(request);

    const hostname =
    process.env.NODE_ENV === "development" &&
    (requestHostname === "localhost" ||
    requestHostname === "127.0.0.1")
    ? "nawax.site"
    : requestHostname;

    const route = await prisma.shortLinkRoute.findFirst({
      where: {
        code: normalizedCode,
        shortenerDomain: {
          hostname,
        },
        tenantShortenerDomain: {
          isActive: true,
        },
        shortLink: {
          is: {
            deletedAt: null,
            isActive: true,
          },
        },
      },
      include: {
        shortLink: {
          include: {
            domains: {
              where: {
                isActive: true,
                tenantDomain: {
                  isActive: true,
                  status: "ACTIVE",
                  domain: {
                    nawalaStatus: {
                      not: "BLOCKED",
                    },
                  },
                },
              },
              include: {
                tenantDomain: {
                  include: {
                    domain: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!route || !route.shortLink.isActive) {
      return NextResponse.json(
        {
          success: false,
          message: "Rotator link not found or inactive",
        },
        { status: 404 }
      );
    }

    const shortLink = route.shortLink;
    const eligibleDestinations = shortLink.domains;

    if (eligibleDestinations.length === 0) {
      return NextResponse.json(
        {
          success: false,
          message: "No eligible destination URLs available",
        },
        { status: 503 }
      );
    }

    const selected =
      eligibleDestinations[randomInt(eligibleDestinations.length)];

    const destination = selected.destinationUrl;
    const destinationDomain = selected.tenantDomain.domain;

    try {
      await prisma.clickLog.create({
        data: {
          tenantId: route.tenantId,
          shortLinkId: shortLink.id,
          domainId: destinationDomain.id,
          shortLinkDomainId: selected.id,
          destinationUrl: selected.destinationUrl,
          shortCode: shortLink.code,
          destinationDomain: destinationDomain.domain,
          entryHostname: hostname,
          httpStatus: 302,
          referrer: request.headers.get("referer"),
          userAgent: request.headers.get("user-agent"),
        },
      });
    } catch (logError) {
      console.error("Rotator click logging error:", logError);
    }

    return NextResponse.redirect(destination, 302);
  } catch (error) {
    console.error("Rotator redirect error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to process rotator redirect",
      },
      { status: 500 }
    );
  }
}
