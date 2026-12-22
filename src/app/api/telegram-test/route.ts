
import { NextResponse } from "next/server";
import { sendTelegramMessage } from "../../../lib/telegram-sender";
import { getTenantSession } from "../../../lib/auth-server";

export async function POST() {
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
    const result = await sendTelegramMessage(
      "NawaX Telegram integration is working.",
      session.tenantId
    );

    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          message: result.message,
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Telegram test message sent successfully",
    });
  } catch (error) {
    console.error("Telegram test endpoint error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Telegram test failed",
      },
      { status: 500 }
    );
  }
}
