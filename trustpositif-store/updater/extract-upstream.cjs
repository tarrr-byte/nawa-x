const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const zlib = require("node:zlib");
const { Transform } = require("node:stream");
const { pipeline } = require("node:stream/promises");

const STORE = path.resolve("trustpositif-store");
const STAGING = process.argv[3]
  ? path.resolve(process.argv[3])
  : path.join(STORE, "staging");

async function main() {
  const requestedOid = process.argv[2];

  if (requestedOid && !/^[a-f0-9]{64}$/.test(requestedOid)) {
    throw new Error("Invalid requested source OID");
  }

  const gzFiles = fs.readdirSync(STAGING)
    .filter(name => /^upstream-[a-f0-9]{64}\.gz$/.test(name))
    .filter(name => !requestedOid || name === `upstream-${requestedOid}.gz`);

  if (gzFiles.length !== 1) {
    throw new Error(`Expected exactly one matching verified GZIP file, found ${gzFiles.length}`);
  }

  const gzPath = path.join(STAGING, gzFiles[0]);
  const oid = gzFiles[0].match(/^upstream-([a-f0-9]{64})\.gz$/)[1];
  const tempPath = path.join(STAGING, `snapshot-${oid}.tmp`);
  const finalPath = path.join(STAGING, `snapshot-${oid}.txt`);

  if (fs.existsSync(finalPath) || fs.existsSync(tempPath)) {
    throw new Error("Snapshot destination already exists; refusing to overwrite");
  }

  const hash = crypto.createHash("sha256");
  let totalBytes = 0;
  let totalLines = 0;
  let previousDomain = "";
  let carry = Buffer.alloc(0);
  let maxDomainLength = 0;

  function validateLine(line) {
    if (line.length === 0) throw new Error("Empty domain line");
    if (line.length > 253) throw new Error("Domain exceeds 253 bytes");

    for (const byte of line) {
      if (byte > 0x7f || byte < 0x21 || byte === 0x7f) {
        throw new Error("Non-ASCII or whitespace byte detected");
      }
    }

    const domain = line.toString("ascii");

    if (!/^[a-z0-9.-]+$/.test(domain)) {
      throw new Error(`Invalid domain format at line ${totalLines + 1}`);
    }

    if (domain <= previousDomain) {
      throw new Error(
        domain === previousDomain
          ? `Duplicate domain at line ${totalLines + 1}`
          : `Snapshot is not strictly sorted at line ${totalLines + 1}`
      );
    }

    previousDomain = domain;
    totalLines++;
    maxDomainLength = Math.max(maxDomainLength, line.length);
  }

  const validator = new Transform({
    transform(chunk, encoding, callback) {
      try {
        hash.update(chunk);
        totalBytes += chunk.length;

        const data = carry.length
          ? Buffer.concat([carry, chunk])
          : chunk;

        let start = 0;

        for (let i = 0; i < data.length; i++) {
          if (data[i] === 0x0a) {
            validateLine(data.subarray(start, i));
            start = i + 1;
          }
        }

        carry = Buffer.from(data.subarray(start));
        callback(null, chunk);
      } catch (error) {
        callback(error);
      }
    },

    flush(callback) {
      try {
        if (carry.length) validateLine(carry);
        if (totalLines === 0) throw new Error("Snapshot is empty");
        callback();
      } catch (error) {
        callback(error);
      }
    }
  });

 try {
    console.log("Extracting and validating snapshot...");

    await pipeline(
      fs.createReadStream(gzPath),
      zlib.createGunzip(),
      validator,
      fs.createWriteStream(tempPath, { flags: "wx" })
    );

    const snapshotSha256 = hash.digest("hex");

    const fd = fs.openSync(tempPath, "r+");
    try {
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }

    fs.renameSync(tempPath, finalPath);

    const snapshotSize = fs.statSync(finalPath).size;

    const metadata = {
      source: "hydrate-id/nawala",
      sourceOid: oid,
      snapshot: path.basename(finalPath),
      snapshotSize,
      snapshotSha256,
      totalLines,
      maxDomainLength,
      sorted: true,
      unique: true,
      formatValidated: true,
      validatedAt: new Date().toISOString(),
    };

    const metadataPath = `${finalPath}.meta.json`;
    const metadataTempPath =
      `${metadataPath}.${crypto.randomUUID()}.tmp`;

    try {
      const metadataFd = fs.openSync(metadataTempPath, "wx");

      try {
        fs.writeFileSync(
          metadataFd,
          JSON.stringify(metadata, null, 2),
          "utf8"
        );
        fs.fsyncSync(metadataFd);
      } finally {
        fs.closeSync(metadataFd);
      }

      fs.renameSync(metadataTempPath, metadataPath);
    } catch (error) {
      try {
        fs.rmSync(metadataTempPath, { force: true });
      } catch {}

      throw error;
    }

    console.log("Extraction: PASS");
    console.log("Total bytes:", totalBytes);
    console.log("Total lines:", totalLines);
    console.log("Max domain length:", maxDomainLength);
    console.log("Snapshot SHA256:", snapshotSha256);
    console.log("Metadata:", metadataPath);
    console.log("Sorted and unique: PASS");
    console.log("Domain format: PASS");
    console.log("Snapshot:", finalPath);
  } catch (error) {
    if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
    throw error;
  }

}

main().catch(error => {
  console.error("Snapshot extraction failed:", error.message);
  process.exitCode = 1;
});
