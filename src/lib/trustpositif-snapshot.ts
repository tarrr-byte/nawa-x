import path from "node:path";
import fs from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

const { TrustPositifRuntime } = require("./trustpositif-runtime.cjs") as {
  TrustPositifRuntime: new (storeDir: string) => {
    manifest: { version: string } | null;
    load(): {
      version: string;
      totalLines: number;
      indexEntries: number;
      snapshotSize: number;
    };
    containsExact(domain: string): boolean;
    close(): void;
  };
};

const storeDir = process.env.TRUSTPOSITIF_STORE_DIR
  ? path.resolve(process.env.TRUSTPOSITIF_STORE_DIR)
  : path.join(process.cwd(), "trustpositif-store");

const runtime = new TrustPositifRuntime(storeDir);

let initialized = false;

export function loadTrustPositifSnapshot() {
  const result = runtime.load();
  initialized = true;

  return result;
}

export function reloadTrustPositifSnapshotIfChanged(): boolean {
  const manifestPath = path.join(
    storeDir,
    "manifests",
    "active.json"
  );

  const raw = fs.readFileSync(manifestPath, "utf8").replace(/^\uFEFF/, "");
  const activeManifest = JSON.parse(raw) as { version?: string };

  if (
    initialized &&
    typeof activeManifest.version === "string" &&
    runtime.manifest?.version === activeManifest.version
  ) {
    return false;
  }

  const result = runtime.load();
  initialized = true;

  console.info(
    `[TrustPositif Snapshot] Loaded version ${result.version}`
  );

  return true;
}

export function isDomainInTrustPositifSnapshot(domain: string): boolean {
  ensureTrustPositifSnapshotLoaded();
  return runtime.containsExact(domain);
}

export function getTrustPositifSnapshotVersion(): string | null {
  return runtime.manifest?.version ?? null;
}

export function closeTrustPositifSnapshot(): void {
  runtime.close();
  initialized = false;
}

export function ensureTrustPositifSnapshotLoaded(): boolean {
  return reloadTrustPositifSnapshotIfChanged();
}
