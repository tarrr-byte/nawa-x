
import "dotenv/config";

import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { prisma } from "../src/lib/prisma";

type UpdaterResult =
  | {
      status: "updated";
      previousVersion: string;
      version: string;
    }
  | {
      status: "metadata-updated";
      version: string;
    }
  | {
      status: "unchanged";
      version: string;
    };

type UpdaterModule = {
  main: () => Promise<UpdaterResult>;
};

type ActiveManifest = {
  version: string;
  sourceOid?: string;
  sourceSize?: number;
  snapshotSize?: number;
  totalLines?: number;
  indexEntries?: number;
};

const PROJECT_DIR = process.cwd();
const STORE_DIR = path.join(PROJECT_DIR, "trustpositif-store");
const MANIFEST_PATH = path.join(
  STORE_DIR,
  "manifests",
  "active.json"
);

const require = createRequire(import.meta.url);

const updater = require(
  path.join(STORE_DIR, "updater", "updater.cjs")
) as UpdaterModule;

function readActiveManifest(): ActiveManifest {
  const raw = fs.readFileSync(MANIFEST_PATH, "utf8")
    .replace(/^\uFEFF/, "");

  return JSON.parse(raw) as ActiveManifest;
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.stack ?? error.message;
  }

  return String(error);
}

async function run() {
  const startedAt = new Date();
  const startedMs = Date.now();

  const runRecord = await prisma.trustPositifUpdaterRun.create({
    data: {
      status: "RUNNING",
      startedAt,
    },
  });

  console.log(
    `[TrustPositif updater] Run started: ${runRecord.id}`
  );

  try {
    const result = await updater.main();

    const manifest = readActiveManifest();

    const status = {
      updated: "UPDATED",
      "metadata-updated": "METADATA_UPDATED",
      unchanged: "UNCHANGED",
    }[result.status] as
      | "UPDATED"
      | "METADATA_UPDATED"
      | "UNCHANGED";

    const finishedAt = new Date();

    await prisma.trustPositifUpdaterRun.update({
      where: { id: runRecord.id },
      data: {
        status,
        previousVersion:
          result.status === "updated"
            ? result.previousVersion
            : null,
        activeVersion: manifest.version,
        sourceOid: manifest.sourceOid ?? null,
        sourceSize:
          manifest.sourceSize !== undefined
            ? BigInt(manifest.sourceSize)
            : null,
        snapshotSize:
          manifest.snapshotSize !== undefined
            ? BigInt(manifest.snapshotSize)
            : null,
        totalLines: manifest.totalLines ?? null,
        indexEntries: manifest.indexEntries ?? null,
        finishedAt,
        durationMs: Date.now() - startedMs,
      },
    });

    console.log(
      `[TrustPositif updater] Completed: ${status}, version ${manifest.version}`
    );
  } catch (error) {
    let manifest: ActiveManifest | null = null;

    try {
      manifest = readActiveManifest();
    } catch {
      // Preserve failure details even if the active manifest is unavailable.
    }

    const finishedAt = new Date();

    await prisma.trustPositifUpdaterRun.update({
      where: { id: runRecord.id },
      data: {
        status: "FAILED",
        activeVersion: manifest?.version ?? null,
        sourceOid: manifest?.sourceOid ?? null,
        sourceSize:
          manifest?.sourceSize !== undefined
            ? BigInt(manifest.sourceSize)
            : null,
        snapshotSize:
          manifest?.snapshotSize !== undefined
            ? BigInt(manifest.snapshotSize)
            : null,
        totalLines: manifest?.totalLines ?? null,
        indexEntries: manifest?.indexEntries ?? null,
        failureStage: "UPDATER",
        errorMessage: getErrorMessage(error),
        finishedAt,
        durationMs: Date.now() - startedMs,
      },
    });

    console.error(
      "[TrustPositif updater] FAILED:",
      getErrorMessage(error)
    );

    process.exitCode = 1;
  }
}

run()
  .catch(error => {
    console.error(
      "[TrustPositif updater] Monitoring failure:",
      error
    );

    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
