
import { NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";
import { checkTrustPositif } from "../../../lib/trustpositif-checker";
import { isDomainInTrustPositifSnapshot } from "../../../lib/trustpositif-snapshot";
import { saveNawalaCheckHistory } from "../../../lib/nawala-history";
import { getTenantSession } from "../../../lib/auth-server";
import { withNawalaLock } from "../../../lib/nawala-lock";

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
    const domain = String(body.domain ?? "").trim().toLowerCase();

    if (!domain) {
      return NextResponse.json(
        {
          success: false,
          message: "Domain is required",
        },
        { status: 400 }
      );
    }

    const tenantDomain = await prisma.tenantDomain.findFirst({
      where: {
        tenantId: session.tenantId,
        deletedAt: null,
        domain: { domain },
      },
      select: {
        domain: {
          select: {
            domain: true,
          },
        },
      },
    });

    if (!tenantDomain) {
      return NextResponse.json(
        {
          success: false,
          message: "Domain not found",
        },
        { status: 404 }
      );
    }

    const lockResult = await withNawalaLock(
      session.tenantId,
      async (signal, fencingToken) => {
        let result = await checkTrustPositif(
          domain,
          fetch,
          signal
        );

        let resolutionSource:
          | "KOMDIGI"
          | "SNAPSHOT"
          | "UNRESOLVED" =
          result.status === "UNKNOWN"
            ? "UNRESOLVED"
            : "KOMDIGI";

        if (signal.aborted) {
          throw new Error("Nawala check was aborted");
        }

        if (result.status === "UNKNOWN") {
          try {
            const isBlocked =
              isDomainInTrustPositifSnapshot(domain);

            result = {
              ...result,
              status: isBlocked ? "BLOCKED" : "ALLOWED",
              detail: "Status determined from local snapshot",
            };

            resolutionSource = "SNAPSHOT";

            console.warn(
              `[TrustPositif Snapshot] Manual fallback used for ${domain}`
            );
          } catch (snapshotError) {
            console.error(
              `[TrustPositif Snapshot] Manual fallback failed for ${domain}:`,
              snapshotError
            );
          }
        }

        if (signal.aborted) {
          throw new Error("Nawala check was aborted");
        }

        const saved = await saveNawalaCheckHistory(
          result,
          "MANUAL",
          session.tenantId,
          fencingToken,
          resolutionSource
        );

        return {
          domain,
          checkedStatus: result.status,
          savedStatus: saved.status,
          attempts: result.attempts,
          historySaved: saved.attemptsSaved,
        };
      }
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

    return NextResponse.json({
      success: true,
      message: "Nawala check completed successfully",
      data: lockResult.result,
    });
  } catch (error) {
    console.error("Manual Nawala check error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to check domain",
      },
      { status: 500 }
    );
  }
}
