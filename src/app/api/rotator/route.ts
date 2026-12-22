
import { NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";
import { getTenantSession } from "../../../lib/auth-server";

const SHARED_SHORTENER_HOSTNAME = "nawax.site";

function normalizeCode(value: unknown): string | null {
  if (typeof value !== "string") return null;

  const code = value.trim().toLowerCase();

  if (
    code.length < 3 ||
    code.length > 40 ||
    !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(code)
  ) {
    return null;
  }

  return code;
}

function validateDestinations(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > 100) {
    return null;
  }

  const destinations: string[] = [];

  for (const item of value) {
    if (typeof item !== "string" || !item.trim()) {
      return null;
    }

    try {
      const url = new URL(item.trim());

      if (
        !["http:", "https:"].includes(url.protocol) ||
        !url.hostname ||
        url.username ||
        url.password
      ) {
        return null;
      }

      destinations.push(url.toString());
    } catch {
      return null;
    }
  }

  if (new Set(destinations).size !== destinations.length) {
    return null;
  }

  return destinations;
}

const linkInclude = {
  domains: {
    include: {
      tenantDomain: {
        include: {
          domain: {
            select: {
              id: true,
              domain: true,
              nawalaStatus: true,
              trustStatus: true,
            },
          },
        },
      },
      _count: {
        select: {
          clickLogs: true,
        },
      },
    },
  },
  _count: {
    select: {
      clickLogs: true,
    },
  },
};

function formatLink<T extends {
  domains: Array<{
    tenantDomain: {
      id: string;
      isActive: boolean;
      status: string;
      domain: {
        id: string;
        domain: string;
        nawalaStatus: string;
        trustStatus: string;
      };
    };
    [key: string]: unknown;
  }>;
}>(link: T) {
  return {
    ...link,
    domains: link.domains.map((item) => ({
      ...item,
      domain: {
        ...item.tenantDomain.domain,
        status: item.tenantDomain.status,
        isActive: item.tenantDomain.isActive,
      },
    })),
  };
}

export async function GET() {
  const session = await getTenantSession();

  if (!session) {
    return NextResponse.json(
      {
        success: false,
        message: "Unauthorized. Please log in.",
      },
      { status: 401 }
    );
  }

  try {
    const links = await prisma.shortLink.findMany({
      where: {
        tenantId: session.tenantId!,
        deletedAt: null,
      },
      orderBy: {
        createdAt: "desc",
      },
      include: linkInclude,
    });

    const formattedLinks = links.map(formatLink);

    return NextResponse.json({
      success: true,
      message: "Rotator links retrieved successfully",
      total: formattedLinks.length,
      data: formattedLinks,
    });
  } catch (error) {
    console.error("Failed to retrieve rotator links:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to retrieve rotator links",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const session = await getTenantSession();

  if (!session) {
    return NextResponse.json(
      {
        success: false,
        message: "Unauthorized. Please log in.",
      },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();

    if (
      typeof body !== "object" ||
      body === null ||
      Array.isArray(body)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid request body.",
        },
        { status: 400 }
      );
    }

    const tenantId = session.tenantId!;
    const code = normalizeCode(body.code);
    const name =
      typeof body.name === "string" ? body.name.trim() : null;
    const destinations = validateDestinations(body.destinations);

    if (!code) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Invalid short link code. Use 3-40 lowercase letters, numbers, or hyphens.",
        },
        { status: 400 }
      );
    }

    if (body.name !== undefined && body.name !== null &&
      typeof body.name !== "string") {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid short link name.",
        },
        { status: 400 }
      );
    }

    if (name && name.length > 100) {
      return NextResponse.json(
        {
          success: false,
          message: "Short link name must not exceed 100 characters",
        },
        { status: 400 }
      );
    }

    if (!destinations) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Provide 1-100 valid, unique HTTP or HTTPS destination URLs.",
        },
        { status: 400 }
      );
    }

    const link = await prisma.$transaction(async (tx) => {
      const resolvedDestinations: {
        destinationUrl: string;
        tenantDomainId: string;
      }[] = [];

      for (const destinationUrl of destinations) {
        const hostname = new URL(destinationUrl).hostname.toLowerCase();

        // Maintain one global hostname registry.
        const domain = await tx.domain.upsert({
          where: {
            domain: hostname,
          },
          create: {
            domain: hostname,
          },
          update: {},
        });

        // Associate the hostname with the current tenant.
        const tenantDomain = await tx.tenantDomain.upsert({
          where: {
            tenantId_domainId: {
              tenantId,
              domainId: domain.id,
            },
          },
          create: {
            tenantId,
            domainId: domain.id,
            isActive: true,
            status: "ACTIVE",
          },
          update: {
            deletedAt: null,
            isActive: true,
            status: "ACTIVE",
          },
        });

        if (
          !tenantDomain.isActive ||
          tenantDomain.status !== "ACTIVE" ||
          domain.nawalaStatus === "BLOCKED"
        ) {
          throw new Error(`INELIGIBLE_DOMAIN:${hostname}`);
        }

        resolvedDestinations.push({
          destinationUrl,
          tenantDomainId: tenantDomain.id,
        });
      }

      // Find or create the shared shortener hostname.
      const shortenerDomain = await tx.shortenerDomain.upsert({
        where: {
          hostname: SHARED_SHORTENER_HOSTNAME,
        },
        create: {
          hostname: SHARED_SHORTENER_HOSTNAME,
          isShared: true,
          isVerified: true,
        },
        update: {},
      });

      if (!shortenerDomain.isShared || !shortenerDomain.isVerified) {
        throw new Error("SHARED_SHORTENER_UNAVAILABLE");
      }

      // Give this tenant access to the shared shortener hostname.
      const tenantShortenerDomain =
        await tx.tenantShortenerDomain.upsert({
          where: {
            tenantId_shortenerDomainId: {
              tenantId,
              shortenerDomainId: shortenerDomain.id,
            },
          },
          create: {
            tenantId,
            shortenerDomainId: shortenerDomain.id,
            isActive: true,
          },
          update: {},
        });

      if (!tenantShortenerDomain.isActive) {
        throw new Error("SHARED_SHORTENER_UNAVAILABLE");
      }

      // Create the tenant-owned rotator.
      const createdLink = await tx.shortLink.create({
        data: {
          code,
          name: name || null,
          tenant: {
            connect: {
              id: tenantId,
            },
          },
          domains: {
            create: resolvedDestinations.map((destination) => ({
              destinationUrl: destination.destinationUrl,
              tenantDomain: {
                connect: {
                  id_tenantId: {
                    id: destination.tenantDomainId,
                    tenantId,
                  },
                },
              },
            })),
          },
        },
        include: linkInclude,
      });

      // Publish the rotator on the shared shortener hostname.
      await tx.shortLinkRoute.create({
        data: {
          tenantId,
          shortLinkId: createdLink.id,
          shortenerDomainId: shortenerDomain.id,
          tenantShortenerDomainId: tenantShortenerDomain.id,
          code,
        },
      });

      return createdLink;
    });

    return NextResponse.json(
      {
        success: true,
        message: "Rotator link created successfully",
        data: formatLink(link),
      },
      { status: 201 }
    );
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.startsWith("INELIGIBLE_DOMAIN:")
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "One or more destination domains are inactive or Nawala BLOCKED.",
        },
        { status: 400 }
      );
    }

    if (
      error instanceof Error &&
      error.message === "SHARED_SHORTENER_UNAVAILABLE"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Shared shortener domain is unavailable.",
        },
        { status: 409 }
      );
    }

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Short link code or destination already exists.",
        },
        { status: 409 }
      );
    }

    console.error("Failed to create rotator link:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to create rotator link",
      },
      { status: 500 }
    );
  }
}
