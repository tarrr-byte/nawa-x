
import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "../../../lib/auth-server";
import {
  getTrustPositifSettings,
  updateTrustPositifSettings,
} from "../../../lib/trustpositif-settings";

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json(
      {
        success: false,
        message: "Unauthorized. Please log in.",
      },
      { status: 401 }
    );
  }

  try {
    const settings = await getTrustPositifSettings();

    return NextResponse.json({
      success: true,
      message: "TrustPositif configuration loaded successfully",
      data: settings,
    });
  } catch (error) {
    console.error("Failed to load TrustPositif settings:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to load TrustPositif configuration",
      },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  if (!(await isAdminAuthenticated())) {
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

    const { timeoutMs, maxRetries, batchSize } = body;

    if (
      !Number.isInteger(timeoutMs) ||
      timeoutMs < 1000 ||
      timeoutMs > 120000
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Timeout must be between 1000 and 120000 ms.",
        },
        { status: 400 }
      );
    }

    if (
      !Number.isInteger(maxRetries) ||
      maxRetries < 1 ||
      maxRetries > 3
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Max retries must be between 1 and 3.",
        },
        { status: 400 }
      );
    }

    if (
      !Number.isInteger(batchSize) ||
      batchSize < 1 ||
      batchSize > 100
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Batch size must be between 1 and 100.",
        },
        { status: 400 }
      );
    }

    await updateTrustPositifSettings({
      timeoutMs,
      maxRetries,
      batchSize,
    });

    const settings = await getTrustPositifSettings();

    return NextResponse.json({
      success: true,
      message: "TrustPositif settings saved successfully",
      data: settings,
    });
  } catch (error) {
    console.error("Failed to save TrustPositif settings:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to save TrustPositif settings",
      },
      { status: 500 }
    );
  }
}
