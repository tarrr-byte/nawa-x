
import { NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";
import { getTenantSession } from "../../../../lib/auth-server";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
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
    const body = await request.json();

    if (body.status !== "ACTIVE" && body.status !== "INACTIVE") {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid domain status.",
        },
        { status: 400 }
      );
    }

    const existingDomain = await prisma.tenantDomain.findFirst({
      where: {
        id,
        tenantId: session.tenantId,
        deletedAt: null,
      },
    });

    if (!existingDomain) {
      return NextResponse.json(
        {
          success: false,
          message: "Domain not found.",
        },
        { status: 404 }
      );
    }

    const updatedDomain = await prisma.tenantDomain.update({
      where: {
        id_tenantId: {
          id,
          tenantId: session.tenantId!,
        },
      },
      data: {
        status: body.status,
        isActive: body.status === "ACTIVE",
      },
      include: {
        domain: true,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Domain updated successfully.",
      data: {
        ...updatedDomain.domain,
        id: updatedDomain.id,
        domainId: updatedDomain.domainId,
        tenantDomainId: updatedDomain.id,
        status: updatedDomain.status,
      },
    });
  } catch (error) {
    console.error("Failed to update domain:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to update domain.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request, context: RouteContext) {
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

    const existingDomain = await prisma.tenantDomain.findFirst({
      where: {
        id,
        tenantId,
        deletedAt: null,
      },
      include: {
        domain: true,
      },
    });

    if (!existingDomain) {
      return NextResponse.json(
        {
          success: false,
          message: "Domain not found.",
        },
        { status: 404 }
      );
    }

    await prisma.$transaction(async (tx) => {
      // Deactivate destinations but preserve their click history.
      await tx.shortLinkDomain.updateMany({
        where: {
          tenantDomainId: id,
          tenantId,
        },
        data: {
          isActive: false,
        },
      });

      // Soft-delete the tenant association.
      await tx.tenantDomain.update({
        where: {
          id_tenantId: {
            id,
            tenantId,
          },
        },
        data: {
          deletedAt: new Date(),
          isActive: false,
          status: "INACTIVE",
        },
      });
    });

    return NextResponse.json({
      success: true,
      message: "Domain deleted successfully.",
      data: {
        id,
        domain: existingDomain.domain.domain,
      },
    });
  } catch (error) {
    console.error("Failed to delete domain:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to delete domain",
      },
      { status: 500 }
    );
  }
}
