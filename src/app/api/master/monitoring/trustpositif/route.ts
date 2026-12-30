import { NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { prisma } from "../../../../../lib/prisma";
import { isMasterAuthenticated } from "../../../../../lib/auth-server";
import {
  ensureTrustPositifSnapshotLoaded,
  getTrustPositifSnapshotVersion,
} from "../../../../../lib/trustpositif-snapshot";


type SnapshotManifest = {
  version?: string;
  snapshotSize?: number;
  totalLines?: number;
  indexEntries?: number;
  stride?: number;
  source?: string;
  sourceOid?: string;
  sourceCheckedAt?: string;
  createdAt?: string;
};

function serializeRun(run: {
  id: string;
  status: string;
  previousVersion: string | null;
  activeVersion: string | null;
  sourceOid: string | null;
  sourceSize: bigint | null;
  snapshotSize: bigint | null;
  totalLines: number | null;
  indexEntries: number | null;
  failureStage: string | null;
  errorMessage: string | null;
  startedAt: Date;
  finishedAt: Date | null;
  durationMs: number | null;
}) {
  return {
    ...run,
    sourceSize: run.sourceSize?.toString() ?? null,
    snapshotSize: run.snapshotSize?.toString() ?? null,
  };
}

export async function GET() {
  try {
    if (!(await isMasterAuthenticated())) {
      return NextResponse.json(
        {
          success: false,
          message: "Unauthorized. Master access required.",
        },
        { status: 401 }
      );
    }

    let snapshot: {
      status: "AVAILABLE" | "UNAVAILABLE";
      version: string | null;
      snapshotSize: number | null;
      totalLines: number | null;
      indexEntries: number | null;
      stride: number | null;
      source: string | null;
      sourceOid: string | null;
      sourceCheckedAt: string | null;
      createdAt: string | null;
      error: string | null;
    };

    try {
      const manifestPath = path.join(
        process.cwd(),
        "trustpositif-store",
        "manifests",
        "active.json"
      );

      const rawManifest = await readFile(manifestPath, "utf8");
      const manifest = JSON.parse(
        rawManifest.replace(/^\uFEFF/, "")
      ) as SnapshotManifest;

      // Validate and initialize the actual snapshot runtime.
      ensureTrustPositifSnapshotLoaded();

      const runtimeVersion = getTrustPositifSnapshotVersion();

      if (!runtimeVersion || runtimeVersion !== manifest.version) {
        throw new Error("Snapshot runtime version does not match active manifest.");
      }

      snapshot = {
        status: "AVAILABLE",
        version: manifest.version ?? null,
        snapshotSize: manifest.snapshotSize ?? null,
        totalLines: manifest.totalLines ?? null,
        indexEntries: manifest.indexEntries ?? null,
        stride: manifest.stride ?? null,
        source: manifest.source ?? null,
        sourceOid: manifest.sourceOid ?? null,
        sourceCheckedAt: manifest.sourceCheckedAt ?? null,
        createdAt: manifest.createdAt ?? null,
        error: null,
      };
    } catch (error) {
      console.error("Failed to read TrustPositif snapshot manifest:", error);

      snapshot = {
        status: "UNAVAILABLE",
        version: null,
        snapshotSize: null,
        totalLines: null,
        indexEntries: null,
        stride: null,
        source: null,
        sourceOid: null,
        sourceCheckedAt: null,
        createdAt: null,
        error: "Unable to read active snapshot manifest.",
      };
    }

    const [latestRun, history, workerHealth] = await Promise.all([
      prisma.trustPositifUpdaterRun.findFirst({
        orderBy: { startedAt: "desc" },
      }),
      prisma.trustPositifUpdaterRun.findMany({
        orderBy: { startedAt: "desc" },
        take: 10,
      }),
      prisma.nawalaWorkerHealth.findUnique({
        where: { id: "nawala-worker" },
      }),
    ]);

    const heartbeatAge = workerHealth?.lastHeartbeatAt
      ? Date.now() - workerHealth.lastHeartbeatAt.getTime()
      : null;

    const workerStatus = !workerHealth
      ? "NOT_STARTED"
      : workerHealth.status === "RUNNING" &&
          (heartbeatAge === null || heartbeatAge > 45000)
        ? "STALE"
        : workerHealth.status;

    return NextResponse.json(
      {
        success: true,
        data: {
        snapshot,
        updater: {
          latest: latestRun ? serializeRun(latestRun) : null,
          history: history.map(serializeRun),
        },
        worker: {
          status: workerStatus,
          startedAt: workerHealth?.startedAt ?? null,
          lastHeartbeatAt: workerHealth?.lastHeartbeatAt ?? null,
          lastCycleAt: workerHealth?.lastCycleAt ?? null,
          snapshotVersion: workerHealth?.snapshotVersion ?? null,
          lastError: workerHealth?.lastError ?? null,
        },
      },
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Failed to fetch TrustPositif monitoring:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to fetch TrustPositif monitoring data.",
      },
      { status: 500 }
    );
  }
}
