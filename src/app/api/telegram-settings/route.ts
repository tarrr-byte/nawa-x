
import { NextResponse } from "next/server";
import {
  getTelegramSettings,
  saveTelegramSettings,
} from "../../../lib/telegram-settings";
import { getTenantSession } from "../../../lib/auth-server";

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
    const settings = await getTelegramSettings(session.tenantId);

    return NextResponse.json({
      success: true,
      data: settings,
    });
  } catch (error) {
    console.error("Telegram settings GET error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to retrieve Telegram settings",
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

    const enabled = body.enabled;
    const chatId = body.chatId;
    const botToken = body.botToken;

    if (
      typeof enabled !== "boolean" ||
      typeof chatId !== "string" ||
      (botToken !== undefined && typeof botToken !== "string")
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid Telegram settings",
        },
        { status: 400 }
      );
    }

    const normalizedToken =
      typeof botToken === "string" ? botToken.trim() : "";

    if (enabled) {
      const existingSettings = normalizedToken
        ? null
        : await getTelegramSettings(session.tenantId);

      const hasToken =
        Boolean(normalizedToken) ||
        Boolean(existingSettings?.hasBotToken);

      if (!chatId.trim() || !hasToken) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Bot Token and Chat ID are required when Telegram is enabled",
          },
          { status: 400 }
        );
      }
    }

    const settings = await saveTelegramSettings(session.tenantId, {
      enabled,
      chatId,
      botToken: normalizedToken,
    });

    return NextResponse.json({
      success: true,
      message: "Telegram settings saved successfully",
      data: {
        enabled: settings.enabled,
        chatId: settings.chatId,
        hasBotToken: Boolean(settings.botToken),
      },
    });
  } catch (error) {
    console.error("Telegram settings PUT error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to save Telegram settings",
      },
      { status: 500 }
    );
  }
}
