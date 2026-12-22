
import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";
import { getTenantSession } from "../../../../lib/auth-server";

type RouteContext = {
  params: Promise<{ id: string }>;
};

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

export async function PATCH(
  request: Request,
  context: RouteContext
) {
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
    const { id } = await context.params;
    const tenantId = session.tenantId!;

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

    const existing = await prisma.shortLink.findFirst({
      where: {
        id,
        tenantId,
        deletedAt: null,
      },
    });

    if (!existing) {
      return NextResponse.json(
        {
          success: false,
          message: "Rotator link not found.",
        },
        { status: 404 }
      );
    }

    const data: {
      code?: string;
      name?: string | null;
      isActive?: boolean;
    } = {};

    if (body.code !== undefined) {
      const code = normalizeCode(body.code);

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

      data.code = code;
    }

    if (body.name !== undefined) {
      if (body.name !== null && typeof body.name !== "string") {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid short link name.",
          },
          { status: 400 }
        );
      }

      const name =
        typeof body.name === "string" ? body.name.trim() : "";

      if (name.length > 100) {
        return NextResponse.json(
          {
            success: false,
            message: "Short link name must not exceed 100 characters.",
          },
          { status: 400 }
        );
      }

      data.name = name || null;
    }

    if (body.isActive !== undefined) {
      if (typeof body.isActive !== "boolean") {
        return NextResponse.json(
          {
            success: false,
            message: "Invalid active status.",
          },
          { status: 400 }
        );
      }

      data.isActive = body.isActive;
    }

    let destinations: string[] | undefined;

    if (body.destinations !== undefined) {
      destinations = validateDestinations(body.destinations) ?? undefined;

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
    }

    if (Object.keys(data).length === 0 && destinations === undefined) {
      return NextResponse.json(
        {
          success: false,
          message: "No valid fields provided for update.",
        },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.shortLink.update({
        where: {
          id_tenantId: { id, tenantId },
        },
        data,
      });

      // Keep published route codes synchronized with the rotator code.
      if (data.code !== undefined) {
        await tx.shortLinkRoute.updateMany({
          where: {
            shortLinkId: id,
            tenantId,
          },
          data: {
            code: data.code,
          },
        });
      }

      if (destinations !== undefined) {
        // Deactivate previous destinations to preserve click history.
        await tx.shortLinkDomain.updateMany({
          where: {
            shortLinkId: id,
            tenantId,
            isActive: true,
          },
          data: {
            isActive: false,
          },
        });

        for (const destinationUrl of destinations) {
          const hostname = new URL(destinationUrl).hostname.toLowerCase();

          // Global hostname registry.
          const domain = await tx.domain.upsert({
            where: {
              domain: hostname,
            },
            create: {
              domain: hostname,
            },
            update: {},
          });

          // Create or retrieve this tenant's hostname association.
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

          const existingDestination =
            await tx.shortLinkDomain.findUnique({
              where: {
                shortLinkId_tenantDomainId_destinationUrl: {
                  shortLinkId: id,
                  tenantDomainId: tenantDomain.id,
                  destinationUrl,
                },
              },
            });

          if (existingDestination) {
            await tx.shortLinkDomain.update({
              where: {
                id_tenantId: {
                  id: existingDestination.id,
                  tenantId,
                },
              },
              data: {
                isActive: true,
              },
            });
          } else {
            await tx.shortLinkDomain.create({
              data: {
                shortLinkId: id,
                tenantId,
                tenantDomainId: tenantDomain.id,
                destinationUrl,
                isActive: true,
              },
            });
          }
        }
      }

      return tx.shortLink.findUnique({
        where: {
          id_tenantId: { id, tenantId },
        },
        include: linkInclude,
      });
    });

    return NextResponse.json({
      success: true,
      message: "Rotator link updated successfully.",
      data: updated,
    });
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

    console.error("Failed to update rotator link:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to update rotator link.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: RouteContext
) {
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
    const { id } = await context.params;
    const tenantId = session.tenantId!;

    const existing = await prisma.shortLink.findFirst({
      where: {
        id,
        tenantId,
        deletedAt: null,
      },
    });

    if (!existing) {
      return NextResponse.json(
        {
          success: false,
          message: "Rotator link not found.",
        },
        { status: 404 }
      );
    }

    await prisma.$transaction(async (tx) => {
      // Deactivate destinations but preserve click history.
      await tx.shortLinkDomain.updateMany({
        where: {
          shortLinkId: id,
          tenantId,
        },
        data: {
          isActive: false,
        },
      });

      // Release published hostname + code combinations.
      await tx.shortLinkRoute.deleteMany({
        where: {
          shortLinkId: id,
          tenantId,
        },
      });

      // Soft-delete the rotator.
      await tx.shortLink.update({
        where: {
          id_tenantId: { id, tenantId },
        },
        data: {
          deletedAt: new Date(),
          isActive: false,
        },
      });
    });

    return NextResponse.json({
      success: true,
      message: "Rotator link deleted successfully.",
    });
  } catch (error) {
    console.error("Failed to delete rotator link:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to delete rotator link.",
      },
      { status: 500 }
    );
  }
}
