const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

class TrustPositifRuntime {
  constructor(storeDir) {
    this.storeDir = path.resolve(storeDir);
    this.manifest = null;
    this.index = null;
    this.snapshotFd = null;
    this.snapshotSize = 0;
  }

  load() {
    const manifestPath = path.join(this.storeDir, "manifests", "active.json");
    const rawManifest = fs.readFileSync(manifestPath, "utf8").replace(/^\uFEFF/, "");
    const manifest = JSON.parse(rawManifest);

    if (
      !manifest ||
      typeof manifest !== "object" ||
      Array.isArray(manifest)
    ) {
      throw new Error("Invalid active manifest");
    }

    if (
      typeof manifest.version !== "string" ||
      !/^[a-zA-Z0-9._-]{1,64}$/.test(manifest.version)
    ) {
      throw new Error("Invalid manifest version");
    }

    if (
      typeof manifest.snapshot !== "string" ||
      manifest.snapshot.length === 0 ||
      typeof manifest.index !== "string" ||
      manifest.index.length === 0
    ) {
      throw new Error("Invalid manifest file paths");
    }

    if (
      !Number.isSafeInteger(manifest.snapshotSize) ||
      manifest.snapshotSize <= 0 ||
      !Number.isSafeInteger(manifest.indexSize) ||
      manifest.indexSize <= 0
    ) {
      throw new Error("Invalid manifest file sizes");
    }

    const snapshotPath = path.resolve(this.storeDir, manifest.snapshot);
    const indexPath = path.resolve(this.storeDir, manifest.index);

    const snapshotRelative = path.relative(this.storeDir, snapshotPath);
    const indexRelative = path.relative(this.storeDir, indexPath);

    function isPathInsideStore(relativePath) {
      return (
        relativePath !== "" &&
        relativePath !== ".." &&
        !relativePath.startsWith(`..${path.sep}`) &&
        !path.isAbsolute(relativePath)
      );
    }

    if (
      !isPathInsideStore(snapshotRelative) ||
      !isPathInsideStore(indexRelative)
    ) {
      throw new Error("Manifest path escapes store directory");
    }

    const indexBuffer = fs.readFileSync(indexPath);
    const indexStat = fs.statSync(indexPath);

    if (
      !Number.isSafeInteger(manifest.indexSize) ||
      typeof manifest.indexSha256 !== "string" ||
      !/^[a-f0-9]{64}$/i.test(manifest.indexSha256)
    ) {
      throw new Error("Invalid index integrity metadata");
    }

    if (indexStat.size !== manifest.indexSize) {
      throw new Error("Index file size mismatch");
    }

    const actualIndexSha256 = crypto
      .createHash("sha256")
      .update(indexBuffer)
      .digest("hex");

    if (actualIndexSha256 !== manifest.indexSha256.toLowerCase()) {
      throw new Error("Index SHA256 integrity check failed");
    }

    const indexData = JSON.parse(indexBuffer.toString("utf8"));

    if (
      indexData.sourceSize !== manifest.snapshotSize ||
      indexData.sourceSha256 !== manifest.snapshotSha256 ||
      indexData.totalLines !== manifest.totalLines ||
      indexData.stride !== manifest.stride ||
      indexData.indexEntries !== manifest.indexEntries
    ) {
      throw new Error("Snapshot and index metadata mismatch");
    }

    if (
      !Number.isSafeInteger(manifest.totalLines) ||
      manifest.totalLines <= 0 ||
      !Number.isSafeInteger(manifest.stride) ||
      manifest.stride <= 0 ||
      !Number.isSafeInteger(manifest.indexEntries) ||
      manifest.indexEntries <= 0 ||
      manifest.indexEntries !== Math.ceil(manifest.totalLines / manifest.stride)
    ) {
      throw new Error("Invalid sparse index metadata");
    }

    if (
      !Array.isArray(indexData.index) ||
      indexData.index.length !== manifest.indexEntries ||
      indexData.index.length === 0
    ) {
      throw new Error("Invalid sparse index");
    }

    let previousDomain = null;
    let previousOffset = -1;

    for (const anchor of indexData.index) {
      if (
        typeof anchor.domain !== "string" ||
        !Number.isSafeInteger(anchor.offset) ||
        anchor.offset < 0 ||
        anchor.offset >= manifest.snapshotSize ||
        anchor.offset <= previousOffset ||
        (previousDomain !== null && anchor.domain <= previousDomain)
      ) {
        throw new Error("Invalid sparse index ordering");
      }

      previousDomain = anchor.domain;
      previousOffset = anchor.offset;
    }

    if (indexData.index[0].offset !== 0) {
      throw new Error("Invalid first anchor offset");
    }

    const snapshotFd = fs.openSync(snapshotPath, "r");

    try {
      const snapshotStat = fs.fstatSync(snapshotFd);

      if (snapshotStat.size !== manifest.snapshotSize) {
        throw new Error("Snapshot file size mismatch");
      }

      const previousByte = Buffer.allocUnsafe(1);
      const anchorBuffer = Buffer.allocUnsafe(254);

      const ordinalBuffer = Buffer.allocUnsafe(64 * 1024);
      let scanPosition = 0;
      let scannedLineBreaks = 0;

      for (let i = 0; i < indexData.index.length; i++) {
        const anchor = indexData.index[i];
        const offset = anchor.offset;

        while (scanPosition < offset) {
          const bytesToScan = Math.min(
            ordinalBuffer.length,
            offset - scanPosition
          );

          const bytesScanned = fs.readSync(
            snapshotFd,
            ordinalBuffer,
            0,
            bytesToScan,
            scanPosition
          );

          if (bytesScanned <= 0) {
            throw new Error("Unable to validate sparse index ordinal");
          }

          for (let j = 0; j < bytesScanned; j++) {
            if (ordinalBuffer[j] === 0x0a) {
              scannedLineBreaks++;
            }
          }

          scanPosition += bytesScanned;
        }

        if (scannedLineBreaks !== i * manifest.stride) {
          throw new Error("Sparse index anchor has invalid stride position");
        }

        if (!/^[a-zA-Z0-9.-]{1,253}$/.test(anchor.domain)) {
          throw new Error("Invalid sparse index anchor domain");
        }

        if (i > 0) {
          fs.readSync(snapshotFd, previousByte, 0, 1, offset - 1);

          if (previousByte[0] !== 0x0a) {
            throw new Error("Sparse index anchor is not at line boundary");
          }
        }

        const bytesToRead = Math.min(
          anchorBuffer.length,
          snapshotStat.size - offset
        );

        const bytesRead = fs.readSync(
          snapshotFd,
          anchorBuffer,
          0,
          bytesToRead,
          offset
        );

        const lineEnd = anchorBuffer
          .subarray(0, bytesRead)
          .indexOf(0x0a);

        if (lineEnd === -1) {
          throw new Error("Sparse index anchor line is invalid");
        }

        const actualDomain = anchorBuffer
          .subarray(0, lineEnd)
          .toString("ascii");

        if (actualDomain !== anchor.domain) {
          throw new Error("Sparse index anchor does not match snapshot");
        }
      }
      if (
        typeof manifest.snapshotSha256 !== "string" ||
        !/^[a-f0-9]{64}$/i.test(manifest.snapshotSha256)
      ) {
        throw new Error("Invalid snapshot SHA256 in manifest");
      }

      const hash = crypto.createHash("sha256");
      const hashBuffer = Buffer.allocUnsafe(1024 * 1024);
      let position = 0;

      while (position < snapshotStat.size) {
        const bytesToRead = Math.min(
          hashBuffer.length,
          snapshotStat.size - position
        );

        const bytesRead = fs.readSync(
          snapshotFd,
          hashBuffer,
          0,
          bytesToRead,
          position
        );

        if (bytesRead === 0) {
          throw new Error("Unexpected end of snapshot during integrity check");
        }

        hash.update(hashBuffer.subarray(0, bytesRead));
        position += bytesRead;
      }

      const actualSha256 = hash.digest("hex");

      if (actualSha256 !== manifest.snapshotSha256.toLowerCase()) {
        throw new Error("Snapshot SHA256 integrity check failed");
      }

      const previousSnapshotFd = this.snapshotFd;

      this.manifest = manifest;
      this.index = indexData.index;
      this.snapshotFd = snapshotFd;
      this.snapshotSize = snapshotStat.size;

      if (previousSnapshotFd !== null) {
        try {
          fs.closeSync(previousSnapshotFd);
        } catch (error) {
          process.emitWarning(
            `Failed to close previous snapshot descriptor: ${error.message}`
          );
        }
      }
    } catch (error) {
      fs.closeSync(snapshotFd);
      throw error;
    }

    return {
      version: manifest.version,
      totalLines: manifest.totalLines,
      indexEntries: this.index.length,
      snapshotSize: this.snapshotSize,
    };
  }

  findBlock(domain) {
    let low = 0;
    let high = this.index.length - 1;
    let result = -1;

    while (low <= high) {
      const mid = Math.floor((low + high) / 2);

      if (this.index[mid].domain <= domain) {
        result = mid;
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }

    return result;
  }

  readBlock(blockIndex) {
    const start = this.index[blockIndex].offset;

    const end =
      blockIndex + 1 < this.index.length
        ? this.index[blockIndex + 1].offset
        : this.snapshotSize;

    const length = end - start;

    if (length <= 0) {
      throw new Error("Invalid snapshot block range");
    }

    const buffer = Buffer.allocUnsafe(length);
    let bytesRead = 0;

    while (bytesRead < length) {
      const count = fs.readSync(
        this.snapshotFd,
        buffer,
        bytesRead,
        length - bytesRead,
        start + bytesRead
      );

      if (count === 0) {
        throw new Error("Unexpected end of snapshot");
      }

      bytesRead += count;
    }

    return buffer.toString("utf8").split("\n").filter(Boolean);
  }

  containsExact(domain) {
    if (this.snapshotFd === null || !this.index) {
      throw new Error("Runtime is not loaded");
    }

    if (
      typeof domain !== "string" ||
      domain.length === 0 ||
      domain !== domain.trim() ||
      !/^[a-zA-Z0-9.-]+$/.test(domain)
    ) {
      throw new Error("Invalid domain input");
    }

    const target = domain.toLowerCase();
    const blockIndex = this.findBlock(target);

    if (blockIndex === -1) {
      return false;
    }

    const rows = this.readBlock(blockIndex);

    let low = 0;
    let high = rows.length - 1;

    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      const current = rows[mid];

      if (current === target) {
        return true;
      }

      if (current < target) {
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }

    return false;
  }

  close() {
    if (this.snapshotFd !== null) {
      fs.closeSync(this.snapshotFd);
      this.snapshotFd = null;
    }
  }
}

module.exports = { TrustPositifRuntime };
