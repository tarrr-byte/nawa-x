
import { NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";
import { getTenantSession } from "../../../lib/auth-server";

const publicSettingsSelect = {
  id: true,
  enabled: true,
  intervalMinutes: true,
  nextRunAt: true,
  createdAt: true,
  updatedAt: true,
};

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
    const settings = await prisma.nawalaSettings.upsert({
      where: { tenantId: session.tenantId! },
      update: {},
      create: {
        tenant: {
          connect: { id: session.tenantId! },
        },
        enabled: false,
        intervalMinutes: 60,
        nextRunAt: null,
      },
      select: publicSettingsSelect,
    });

    return NextResponse.json({
      success: true,
      data: settings,
    });
  } catch (error) {
    console.error("Failed to retrieve Nawala settings:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to retrieve Nawala settings",
      },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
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
    const { enabled, intervalMinutes } = body;

    if (
      typeof enabled !== "boolean" ||
      !Number.isInteger(intervalMinutes) ||
      intervalMinutes < 5 ||
      intervalMinutes > 1440
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Interval must be between 5 and 1440 minutes.",
        },
        { status: 400 }
      );
    }

    const settings = await prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SET LOCAL lock_timeout = '10s'`;

        await tx.nawalaSettings.upsert({
          where: { tenantId: session.tenantId! },
          update: {},
          create: {
            tenant: {
              connect: { id: session.tenantId! },
            },
            enabled: false,
            intervalMinutes: 60,
            nextRunAt: null,
          },
        });

        const rows = await tx.$queryRaw<
          Array<{
            enabled: boolean;
            intervalMinutes: number;
            nextRunAt: Date | null;
          }>
        >`
          SELECT
            "enabled",
            "intervalMinutes",
            "nextRunAt"
          FROM "nawala_settings"
          WHERE "tenantId" = ${session.tenantId!}
          FOR UPDATE
        `;

        if (rows.length === 0) {
          throw new Error("Nawala settings row not found");
        }

        const currentSettings = rows[0];

        const nextRunAt = !enabled
          ? null
          : currentSettings.enabled
            ? currentSettings.nextRunAt ?? new Date()
            : new Date();

        return tx.nawalaSettings.update({
          where: { tenantId: session.tenantId! },
          data: {
            enabled,
            intervalMinutes,
            nextRunAt,
          },
          select: publicSettingsSelect,
        });
      },
      {
        maxWait: 10000,
        timeout: 15000,
      }
    );

    return NextResponse.json({
      success: true,
      message: "Nawala settings updated successfully",
      data: settings,
    });
  } catch (error) {
    console.error("Failed to update Nawala settings:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to update Nawala settings",
      },
      { status: 500 }
    );
  }
}
