
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { execFileSync } = require("node:child_process");
const { Readable, Transform } = require("node:stream");
const { pipeline } = require("node:stream/promises");

const PROJECT_DIR = path.resolve(__dirname, "../..");
const DEFAULT_STORE_DIR = path.resolve(__dirname, "..");

const DEFAULT_CONFIG = {
  storeDir: DEFAULT_STORE_DIR,
  stagingDir: path.join(DEFAULT_STORE_DIR, "staging"),
  versionsDir: path.join(DEFAULT_STORE_DIR, "versions"),
  manifestPath: path.join(DEFAULT_STORE_DIR, "manifests", "active.json"),
  lockPath: path.join(DEFAULT_STORE_DIR, "updater.lock"),

  pointerUrl:
    "https://raw.githubusercontent.com/hydrate-id/nawala/main/data/trustpositif.txt.gz",

  mediaUrl:
    "https://media.githubusercontent.com/media/hydrate-id/nawala/main/data/trustpositif.txt.gz",

  builderPath: path.join(PROJECT_DIR, "build-versioned-index.cjs"),
  extractorPath: path.join(__dirname, "extract-upstream.cjs"),
  projectDir: PROJECT_DIR,

  fetch: globalThis.fetch,
};

const WRITER_PATH = path.join(__dirname, "activation-writer.cjs");
const { validateCandidate, activateManifest } = require(WRITER_PATH);

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function createConfig(options = {}) {
  const storeDir = path.resolve(
    options.storeDir ?? DEFAULT_STORE_DIR
  );

  const config = {
    ...DEFAULT_CONFIG,
    ...options,

    storeDir,

    stagingDir: path.resolve(
      options.stagingDir ?? path.join(storeDir, "staging")
    ),

    versionsDir: path.resolve(
      options.versionsDir ?? path.join(storeDir, "versions")
    ),

    manifestPath: path.resolve(
      options.manifestPath ??
      path.join(storeDir, "manifests", "active.json")
    ),

    lockPath: path.resolve(
      options.lockPath ?? path.join(storeDir, "updater.lock")
    ),

    builderPath: path.resolve(
      options.builderPath ?? DEFAULT_CONFIG.builderPath
    ),

    extractorPath: path.resolve(
      options.extractorPath ?? DEFAULT_CONFIG.extractorPath
    ),

    projectDir: path.resolve(
      options.projectDir ?? DEFAULT_CONFIG.projectDir
    ),
  };

  if (typeof config.fetch !== "function") {
    throw new Error("A valid fetch implementation is required");
  }

  return config;
}

function acquireLock(lockPath) {
  let fd;

  try {
    fd = fs.openSync(lockPath, "wx");
  } catch (error) {
    if (error.code === "EEXIST") {
      let details = "Lock file already exists.";

      try {
        details = fs.readFileSync(lockPath, "utf8");
      } catch {}

      throw new Error(`Another updater may be running. ${details}`);
    }

    throw error;
  }

  try {
    const payload = JSON.stringify({
      pid: process.pid,
      startedAt: new Date().toISOString(),
    }, null, 2);

    fs.writeFileSync(fd, payload, "utf8");
    fs.fsyncSync(fd);
  } catch (error) {
    try {
      fs.closeSync(fd);
    } catch {}

    try {
      fs.unlinkSync(lockPath);
    } catch {}

    throw error;
  }

  return {
    fd,
    lockPath,
    dev: fs.fstatSync(fd).dev,
    ino: fs.fstatSync(fd).ino,
  };
}

function releaseLock(lock) {
  if (!lock) return;

  try {
    fs.closeSync(lock.fd);
  } finally {
    try {
      const stat = fs.lstatSync(lock.lockPath);

      if (
        stat.isFile() &&
        stat.dev === lock.dev &&
        stat.ino === lock.ino
      ) {
        const content = JSON.parse(
          fs.readFileSync(lock.lockPath, "utf8")
        );

        if (content.pid === process.pid) {
          fs.unlinkSync(lock.lockPath);
        }
      }
    } catch (error) {
      if (error.code !== "ENOENT") {
        console.error(
          "WARNING: Could not safely remove updater lock:",
          error.message
        );
      }
    }
  }
}

function readManifest(manifestPath) {
  const raw = fs.readFileSync(manifestPath, "utf8")
    .replace(/^\uFEFF/, "");

  return JSON.parse(raw);
}

function hashFile(filePath) {
  const hash = crypto.createHash("sha256");
  const fd = fs.openSync(filePath, "r");
  const buffer = Buffer.allocUnsafe(1024 * 1024);

  try {
    let position = 0;

    while (true) {
      const bytesRead = fs.readSync(
        fd,
        buffer,
        0,
        buffer.length,
        position
      );

      if (bytesRead === 0) break;

      hash.update(buffer.subarray(0, bytesRead));
      position += bytesRead;
    }
  } finally {
    fs.closeSync(fd);
  }

  return hash.digest("hex");
}

function verifyFile(filePath, expectedSize, expectedHash) {
  try {
    const stat = fs.statSync(filePath);

    return (
      stat.isFile() &&
      stat.size === expectedSize &&
      hashFile(filePath) === expectedHash
    );
  } catch {
    return false;
  }
}

function parsePointer(body) {
  const version = /^version https:\/\/git-lfs\.github\.com\/spec\/v1$/m.exec(body);
  const oid = /^oid sha256:([a-f0-9]{64})$/m.exec(body)?.[1];
  const sizeText = /^size ([0-9]+)$/m.exec(body)?.[1];
  const size = Number(sizeText);

  if (
    !version ||
    !oid ||
    !Number.isSafeInteger(size) ||
    size <= 0
  ) {
    throw new Error("Invalid Git LFS pointer");
  }

  return { oid, size };
}

async function fetchPointer(config) {
  let lastError;

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      console.log(`Fetching upstream pointer (${attempt}/3)...`);

      const response = await config.fetch(config.pointerUrl, {
        signal: AbortSignal.timeout(30000),
        headers: {
          "User-Agent": "NawaX-TrustPositif-Updater/1.0",
          "Cache-Control": "no-cache",
        },
      });

      if (!response.ok) {
        throw new Error(`Pointer request failed: HTTP ${response.status}`);
      }

      return parsePointer(await response.text());
    } catch (error) {
      lastError = error;

      console.log(
        `Pointer attempt ${attempt}/3 failed: ${error.message}`
      );

      if (attempt < 3) {
        await sleep(attempt * 2000);
      }
    }
  }

  throw lastError;
}

async function downloadUpstream(expected, config) {
  fs.mkdirSync(config.stagingDir, { recursive: true });

  const finalPath = path.join(
    config.stagingDir,
    `upstream-${expected.oid}.gz`
  );

  if (verifyFile(finalPath, expected.size, expected.oid)) {
    console.log("Verified upstream archive already exists. Reusing.");
    return finalPath;
  }

  let lastError;

  for (let attempt = 1; attempt <= 3; attempt++) {
    const temporaryPath = path.join(
      config.stagingDir,
      `upstream-${expected.oid}-${crypto.randomUUID()}.part`
    );

    let fd;

    try {
      console.log(`Downloading upstream archive (${attempt}/3)...`);

      const response = await config.fetch(config.mediaUrl, {
        signal: AbortSignal.timeout(180000),
        headers: {
          "User-Agent": "NawaX-TrustPositif-Updater/1.0",
        },
      });

      if (!response.ok || !response.body) {
        throw new Error(`Archive request failed: HTTP ${response.status}`);
      }

      const hash = crypto.createHash("sha256");
      let totalBytes = 0;

      const verifier = new Transform({
        transform(chunk, encoding, callback) {
          totalBytes += chunk.length;
          hash.update(chunk);
          callback(null, chunk);
        },
      });

      await pipeline(
        Readable.fromWeb(response.body),
        verifier,
        fs.createWriteStream(temporaryPath, { flags: "wx" })
      );

      const actualHash = hash.digest("hex");

      if (totalBytes !== expected.size) {
        throw new Error(
          `Archive size mismatch: expected ${expected.size}, got ${totalBytes}`
        );
      }

      if (actualHash !== expected.oid) {
        throw new Error("Downloaded archive SHA256 mismatch");
      }

      fd = fs.openSync(temporaryPath, "r+");
      fs.fsyncSync(fd);
      fs.closeSync(fd);
      fd = undefined;

      if (fs.existsSync(finalPath)) {
        if (verifyFile(finalPath, expected.size, expected.oid)) {
          fs.unlinkSync(temporaryPath);
          return finalPath;
        }

        throw new Error("Existing archive is invalid; refusing overwrite");
      }

      fs.renameSync(temporaryPath, finalPath);

      console.log("Download verified:", totalBytes, "bytes");
      console.log("Download SHA256:", actualHash);

      return finalPath;
    } catch (error) {
      lastError = error;

      console.log(
        `Download attempt ${attempt}/3 failed: ${error.message}`
      );

      if (fd !== undefined) {
        try {
          fs.closeSync(fd);
        } catch {}
      }

      try {
        fs.rmSync(temporaryPath, { force: true });
      } catch {}

      if (attempt < 3) {
        await sleep(attempt * 3000);
      }
    }
  }

  throw lastError;
}

function runNode(script, args = [], cwd = PROJECT_DIR) {
  execFileSync(
    process.execPath,
    [script, ...args],
    {
      cwd,
      stdio: "inherit",
      windowsHide: true,
    }
  );
}

function getNextVersion(activeVersion) {
  const match = /^v(\d+)$/.exec(activeVersion);

  if (!match) {
    throw new Error("Unsupported active version format");
  }

  return `v${String(Number(match[1]) + 1).padStart(3, "0")}`;
}

function syncFile(filePath) {
  const fd = fs.openSync(filePath, "r+");

  try {
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
}

function validateSnapshotMetadata(snapshotPath, metadataPath, upstream) {
  if (!fs.existsSync(snapshotPath)) {
    throw new Error("Extracted snapshot not found");
  }

  if (!fs.existsSync(metadataPath)) {
    throw new Error("Snapshot metadata not found");
  }

  const metadata = readManifest(metadataPath);
  const stat = fs.lstatSync(snapshotPath);

  if (!stat.isFile() || stat.isSymbolicLink()) {
    throw new Error("Snapshot is not a regular file");
  }

  if (
    metadata.source !== "hydrate-id/nawala" ||
    metadata.sourceOid !== upstream.oid ||
    metadata.snapshot !== path.basename(snapshotPath) ||
    metadata.snapshotSize !== stat.size ||
    metadata.snapshotSha256 !== hashFile(snapshotPath) ||
    !Number.isSafeInteger(metadata.totalLines) ||
    metadata.totalLines <= 0 ||
    metadata.sorted !== true ||
    metadata.unique !== true ||
    metadata.formatValidated !== true
  ) {
    throw new Error("Snapshot metadata validation failed");
  }

  return metadata;
}


function validateBuiltIndex(indexPath, metadata) {
  if (!fs.existsSync(indexPath)) {
    throw new Error("Index builder did not produce output");
  }

  const index = readManifest(indexPath);

  const expectedStride = 1024;
  const expectedEntries = Math.ceil(
    metadata.totalLines / expectedStride
  );

  if (
    index.sourceSize !== metadata.snapshotSize ||
    index.sourceSha256 !== metadata.snapshotSha256 ||
    index.totalLines !== metadata.totalLines ||
    index.stride !== expectedStride ||
    index.indexEntries !== expectedEntries ||
    !Array.isArray(index.index) ||
    index.index.length !== expectedEntries
  ) {
    throw new Error("Built index does not match snapshot metadata");
  }

  return index;
}


async function main(options = {}) {
  const config = createConfig(options);

  let lock = null;
  let candidateVersionDir = null;
  let candidateActivated = false;

  try {
    console.log("========== TRUSTPOSITIF UPDATER ==========");

    fs.mkdirSync(config.stagingDir, { recursive: true });
    fs.mkdirSync(config.versionsDir, { recursive: true });
    fs.mkdirSync(path.dirname(config.manifestPath), { recursive: true });

    lock = acquireLock(config.lockPath);
    console.log("Updater lock: ACQUIRED");

    if (!fs.existsSync(config.manifestPath)) {
      throw new Error("Active manifest not found");
    }

    const active = readManifest(config.manifestPath);

    console.log("Active version:", active.version);
    console.log("Active SHA256:", active.snapshotSha256);

    const upstream = options.upstream
      ? options.upstream
      : await fetchPointer(config);

    console.log("Upstream OID:", upstream.oid);
    console.log("Upstream size:", upstream.size);

    if (
      active.sourceOid === upstream.oid &&
      active.sourceSize === upstream.size
    ) {
      console.log("Comparison: UNCHANGED");
      console.log("Download: SKIPPED");
      console.log("Activation: SKIPPED");
      console.log("Store modified: NO");
      return { status: "unchanged", version: active.version };
    }

    console.log("Comparison: UPDATE AVAILABLE");

    const archivePath = options.archivePath
      ? path.resolve(options.archivePath)
      : await downloadUpstream(upstream, config);

    if (!fs.existsSync(archivePath)) {
      throw new Error("Upstream archive not found");
    }

    if (!verifyFile(archivePath, upstream.size, upstream.oid)) {
      throw new Error("Upstream archive verification failed");
    }

    console.log("Download stage: PASS");

    const snapshotPath = path.join(
      config.stagingDir,
      `snapshot-${upstream.oid}.txt`
    );

    const metadataPath = `${snapshotPath}.meta.json`;

    if (!fs.existsSync(snapshotPath) || !fs.existsSync(metadataPath)) {
    console.log("Extracting upstream snapshot...");

    const staleFiles = [
      snapshotPath,
      metadataPath,
      `${snapshotPath}.tmp`,
    ];

    for (const file of staleFiles) {
      if (!fs.existsSync(file)) continue;

      const quarantinePath =
        `${file}.recovery-${crypto.randomUUID()}`;

      fs.renameSync(file, quarantinePath);

      console.log(
        "Stale staging file quarantined:",
        path.basename(quarantinePath)
      );
    }

    runNode(
      config.extractorPath,
      [upstream.oid, config.stagingDir],
      config.projectDir
    );
  } else {
    console.log("Existing snapshot found. Checking metadata...");
  }

    const snapshotMetadata = validateSnapshotMetadata(
      snapshotPath,
      metadataPath,
      upstream
    );

    console.log("Snapshot metadata validation: PASS");
    console.log("Snapshot SHA256:", snapshotMetadata.snapshotSha256);
    console.log("Snapshot lines:", snapshotMetadata.totalLines);

    const indexPath = path.join(
      config.stagingDir,
      `index-${upstream.oid}-${crypto.randomUUID()}.json`
    );

    try {
      console.log("Building sparse index...");

      runNode(
        config.builderPath,
        [snapshotPath, indexPath],
        config.projectDir
      );

      const indexData = validateBuiltIndex(indexPath, snapshotMetadata);

      console.log("Snapshot and index consistency: PASS");

      const snapshotSize = fs.statSync(snapshotPath).size;
      const snapshotSha256 = hashFile(snapshotPath);
      const indexSize = fs.statSync(indexPath).size;
      const indexSha256 = hashFile(indexPath);

      console.log("Candidate snapshot SHA256:", snapshotSha256);
      console.log("Candidate index SHA256:", indexSha256);

      if (snapshotSha256 === active.snapshotSha256) {
        console.log(
          "Snapshot content unchanged. Updating source metadata only."
        );

        const updated = {
          ...active,
          source: "hydrate-id/nawala",
          sourceOid: upstream.oid,
          sourceSize: upstream.size,
          sourceUrl: config.pointerUrl,
          sourceCheckedAt: new Date().toISOString(),
        };

        const result = activateManifest(config.storeDir, updated);

        console.log("Source metadata activation: PASS");
        console.log("Active version:", result.version);
        console.log("Directory synced:", result.directorySynced);

        return {
          status: "metadata-updated",
          version: result.version,
        };
      }

      const nextVersion = getNextVersion(active.version);

      const versionFolder =
        `${nextVersion}-${upstream.oid.slice(0, 12)}-${crypto.randomUUID().slice(0, 8)}`;

      const versionDir = path.join(
      config.versionsDir,
      versionFolder
      );

      fs.mkdirSync(versionDir, { recursive: false });
      candidateVersionDir = versionDir;


      const finalSnapshot = path.join(versionDir, "snapshot.txt");
      const finalIndex = path.join(versionDir, "index.json");

      fs.copyFileSync(
        snapshotPath,
        finalSnapshot,
        fs.constants.COPYFILE_EXCL
      );

      fs.copyFileSync(
        indexPath,
        finalIndex,
        fs.constants.COPYFILE_EXCL
      );

      syncFile(finalSnapshot);
      syncFile(finalIndex);

      const candidate = {
        version: nextVersion,
        snapshot: `versions/${versionFolder}/snapshot.txt`,
        index: `versions/${versionFolder}/index.json`,
        snapshotSize,
        snapshotSha256,
        indexSize,
        indexSha256,
        totalLines: indexData.totalLines,
        stride: indexData.stride,
        indexEntries: indexData.indexEntries,
        source: "hydrate-id/nawala",
        createdAt: new Date().toISOString(),
        sourceOid: upstream.oid,
        sourceSize: upstream.size,
        sourceUrl: config.pointerUrl,
        sourceCheckedAt: new Date().toISOString(),
      };

      console.log("Validating candidate pair...");

      const validation = validateCandidate(
        config.storeDir,
        candidate
      );

      console.log("Candidate validation: PASS");
      console.log("Total lines:", validation.totalLines);
      console.log("Index entries:", validation.indexEntries);

      console.log("Activating new manifest...");

      const result = activateManifest(
        config.storeDir,
        candidate
      );

      candidateActivated = true;

      console.log("Activation: PASS");
      console.log("New active version:", result.version);
      console.log("Manifest file synced:", result.fileSynced);
      console.log("Atomic rename:", result.renamed);
      console.log("Directory synced:", result.directorySynced);
      console.log("Previous version retained:", active.version);

      return {
        status: "updated",
        previousVersion: active.version,
        version: result.version,
      };
    } finally {
      try {
        fs.rmSync(indexPath, { force: true });
      } catch {}

      if (candidateVersionDir && !candidateActivated) {
        try {
          fs.rmSync(candidateVersionDir, {
            recursive: true,
            force: true,
          });

          console.log(
            "Unactivated candidate version cleaned:",
            path.basename(candidateVersionDir)
          );
        } catch (error) {
          console.error(
            "WARNING: Could not clean candidate version:",
            error.message
          );
        }
      }
    }
  } finally {
    releaseLock(lock);
  }
}

if (require.main === module) {
  main().catch(error => {
    console.error("UPDATER FAILED:", error.message);
    process.exitCode = 1;
  });
}

module.exports = {
  main,
  createConfig,
  parsePointer,
  getNextVersion,
  validateSnapshotMetadata,
  validateBuiltIndex,
};
