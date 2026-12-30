const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

function isInside(root, target) {
  const relative = path.relative(root, target);

  return (
    relative !== "" &&
    relative !== ".." &&
    !relative.startsWith(`..${path.sep}`) &&
    !path.isAbsolute(relative)
  );
}

function hashFileDescriptor(fd) {
  const hash = crypto.createHash("sha256");
  const buffer = Buffer.allocUnsafe(1024 * 1024);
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

  return hash.digest("hex");
}

function readFileDescriptor(fd, size) {
  const buffer = Buffer.alloc(size);
  let position = 0;

  while (position < size) {
    const bytesRead = fs.readSync(
      fd,
      buffer,
      position,
      size - position,
      position
    );

    if (bytesRead === 0) {
      throw new Error("Unexpected end of candidate file");
    }

    position += bytesRead;
  }

  return buffer;
}

function validateCandidate(root, manifest) {
  if (
    !manifest ||
    typeof manifest !== "object" ||
    Array.isArray(manifest)
  ) {
    throw new Error("Invalid manifest input");
  }

  if (
    typeof manifest.version !== "string" ||
    !/^[a-zA-Z0-9._-]{1,64}$/.test(manifest.version)
  ) {
    throw new Error("Invalid manifest version");
  }

  if (
    typeof manifest.snapshot !== "string" ||
    !manifest.snapshot ||
    typeof manifest.index !== "string" ||
    !manifest.index
  ) {
    throw new Error("Invalid manifest file paths");
  }

  const canonicalRoot = fs.realpathSync(root);
  const snapshotPath = path.resolve(canonicalRoot, manifest.snapshot);
  const indexPath = path.resolve(canonicalRoot, manifest.index);

  if (
    !isInside(canonicalRoot, snapshotPath) ||
    !isInside(canonicalRoot, indexPath)
  ) {
    throw new Error("Manifest path escapes store directory");
  }

  for (const candidatePath of [snapshotPath, indexPath]) {
    const lexicalStat = fs.lstatSync(candidatePath);

    if (lexicalStat.isSymbolicLink()) {
      throw new Error("Candidate files must not be symbolic links");
    }

    const canonicalPath = fs.realpathSync(candidatePath);

    if (!isInside(canonicalRoot, canonicalPath)) {
      throw new Error("Candidate real path escapes store directory");
    }
  }

  if (
    !Number.isSafeInteger(manifest.snapshotSize) ||
    manifest.snapshotSize <= 0 ||
    !Number.isSafeInteger(manifest.indexSize) ||
    manifest.indexSize <= 0
  ) {
    throw new Error("Invalid manifest file sizes");
  }

  if (
    typeof manifest.snapshotSha256 !== "string" ||
    !/^[a-f0-9]{64}$/i.test(manifest.snapshotSha256) ||
    typeof manifest.indexSha256 !== "string" ||
    !/^[a-f0-9]{64}$/i.test(manifest.indexSha256)
  ) {
    throw new Error("Invalid manifest integrity metadata");
  }

  if (
    !Number.isSafeInteger(manifest.totalLines) ||
    manifest.totalLines <= 0 ||
    !Number.isSafeInteger(manifest.stride) ||
    manifest.stride <= 0 ||
    !Number.isSafeInteger(manifest.indexEntries) ||
    manifest.indexEntries <= 0 ||
    manifest.indexEntries !== Math.ceil(
      manifest.totalLines / manifest.stride
    )
  ) {
    throw new Error("Invalid sparse index metadata");
  }

  const snapshotPathStat = fs.lstatSync(snapshotPath);
  const indexPathStat = fs.lstatSync(indexPath);

  if (
    snapshotPathStat.isSymbolicLink() ||
    indexPathStat.isSymbolicLink()
  ) {
    throw new Error("Candidate files must not be symbolic links");
  }

  if (!snapshotPathStat.isFile() || !indexPathStat.isFile()) {
    throw new Error("Candidate files must be regular files");
  }

  const flags = fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0);
  let snapshotFd = null;
  let indexFd = null;

  let snapshotStat;
  let indexStat;
  let indexBuffer;

  try {
    snapshotFd = fs.openSync(snapshotPath, flags);
    indexFd = fs.openSync(indexPath, flags);

    snapshotStat = fs.fstatSync(snapshotFd);
    indexStat = fs.fstatSync(indexFd);

    if (!snapshotStat.isFile() || !indexStat.isFile()) {
      throw new Error("Opened candidate files must be regular files");
    }

    if (
      snapshotStat.dev !== snapshotPathStat.dev ||
      snapshotStat.ino !== snapshotPathStat.ino ||
      indexStat.dev !== indexPathStat.dev ||
      indexStat.ino !== indexPathStat.ino
    ) {
      throw new Error("Candidate file changed during validation");
    }

    if (snapshotStat.size !== manifest.snapshotSize) {
      throw new Error("Snapshot file size mismatch");
    }

    if (indexStat.size !== manifest.indexSize) {
      throw new Error("Index file size mismatch");
    }

    const actualSnapshotHash = hashFileDescriptor(snapshotFd);

    if (actualSnapshotHash !== manifest.snapshotSha256.toLowerCase()) {
      throw new Error("Snapshot SHA256 integrity check failed");
    }

    indexBuffer = readFileDescriptor(indexFd, indexStat.size);

    const actualIndexHash = crypto
      .createHash("sha256")
      .update(indexBuffer)
      .digest("hex");

    if (actualIndexHash !== manifest.indexSha256.toLowerCase()) {
      throw new Error("Index SHA256 integrity check failed");
    }
  } finally {
    if (snapshotFd !== null) fs.closeSync(snapshotFd);
    if (indexFd !== null) fs.closeSync(indexFd);
  }

  let indexData;

  try {
    indexData = JSON.parse(indexBuffer.toString("utf8"));
  } catch {
    throw new Error("Invalid index JSON");
  }

  if (
    indexData.sourceSize !== manifest.snapshotSize ||
    typeof indexData.sourceSha256 !== "string" ||
    indexData.sourceSha256.toLowerCase() !==
      manifest.snapshotSha256.toLowerCase() ||
    indexData.totalLines !== manifest.totalLines ||
    indexData.stride !== manifest.stride ||
    indexData.indexEntries !== manifest.indexEntries
  ) {
    throw new Error("Snapshot and index metadata mismatch");
  }

  if (
    !Array.isArray(indexData.index) ||
    indexData.index.length !== manifest.indexEntries
  ) {
    throw new Error("Invalid sparse index");
  }

  return {
    snapshotPath,
    indexPath,
    snapshotSize: snapshotStat.size,
    indexSize: indexStat.size,
    totalLines: manifest.totalLines,
    indexEntries: indexData.index.length,
  };
}

function activateManifest(storeDir, manifest) {
  const root = path.resolve(storeDir);

  // Validate the candidate completely before touching active.json.
  const candidate = validateCandidate(root, manifest);

  const manifestDir = path.join(root, "manifests");
  const activePath = path.join(manifestDir, "active.json");

  fs.mkdirSync(manifestDir, { recursive: true });

  const tempPath = path.join(
    manifestDir,
    `active.${process.pid}.${crypto.randomUUID()}.tmp`
  );

  const content = Buffer.from(
    JSON.stringify(manifest, null, 2) + "\n",
    "utf8"
  );

  let fd = null;
  let renamed = false;

  try {
    fd = fs.openSync(tempPath, "wx");
    fs.writeFileSync(fd, content);
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = null;

    fs.renameSync(tempPath, activePath);
    renamed = true;

    let directorySynced = false;
    let directorySyncError = null;
    let dirFd = null;

    try {
      dirFd = fs.openSync(manifestDir, "r");
      fs.fsyncSync(dirFd);
      directorySynced = true;
    } catch (error) {
      directorySyncError = error.code || error.message;
    } finally {
      if (dirFd !== null) {
        try {
          fs.closeSync(dirFd);
        } catch {}
      }
    }

    return {
      version: manifest.version,
      manifestPath: activePath,
      manifestSha256: crypto
        .createHash("sha256")
        .update(content)
        .digest("hex"),
      fileSynced: true,
      renamed: true,
      directorySynced,
      directorySyncError,
      candidate,
    };
  } catch (error) {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {}
    }

    if (!renamed) {
      try {
        fs.rmSync(tempPath, { force: true });
      } catch {}
    }

    throw error;
  }
}

module.exports = {
  activateManifest,
  validateCandidate,
};
