
import { NextResponse } from "next/server";
import { runManualNawalaBatchCheck } from "../../../lib/nawala-batch";
import { getTenantSession } from "../../../lib/auth-server";
import { withNawalaLock } from "../../../lib/nawala-lock";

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
    const lockResult = await withNawalaLock(
      session.tenantId,
      async (signal, fencingToken) =>
        runManualNawalaBatchCheck(
          session.tenantId,
          signal,
          fencingToken
        )
    );

    if (!lockResult.acquired) {
      return NextResponse.json(
        {
          success: false,
          message: "A Nawala check is already running for this tenant",
        },
        { status: 409 }
      );
    }

    const result = lockResult.result;

    return NextResponse.json({
      success: result.success,
      message: result.message,
      data: result,
    });
  } catch (error) {
    console.error("Manual Nawala batch check error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to check all domains",
      },
      { status: 500 }
    );
  }
}
