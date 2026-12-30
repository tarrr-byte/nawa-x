const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const SOURCE = process.argv[2];
const OUTPUT = process.argv[3];
const STRIDE = 1024;

if (!SOURCE || !OUTPUT) {
  console.error("Usage: node build-versioned-index.cjs <source-file> <output-file>");
  process.exit(1);
}

const index = [];
let lineCount = 0;
let lineStart = 0;
let carry = Buffer.alloc(0);
let previousDomain = null;

function processLine(line, offset) {
  if (line.length === 0 || line.length > 253) {
    throw new Error(`Invalid domain length at line ${lineCount + 1}`);
  }

  for (const byte of line) {
    if (byte > 0x7f || byte < 0x21 || byte === 0x7f) {
      throw new Error(`Invalid domain byte at line ${lineCount + 1}`);
    }
  }

  const domain = line.toString("ascii");

  if (!/^[a-z0-9.-]+$/.test(domain)) {
    throw new Error(`Invalid domain format at line ${lineCount + 1}`);
  }

  if (previousDomain !== null && previousDomain >= domain) {
    throw new Error(`Snapshot is not strictly sorted at line ${lineCount + 1}`);
  }

  if (lineCount % STRIDE === 0) {
    index.push({ domain, offset });
  }

  previousDomain = domain;
  lineCount++;
}
async function main() {
  const hash = crypto.createHash("sha256");
  const stream = fs.createReadStream(SOURCE);

  for await (const chunk of stream) {
    hash.update(chunk);

    const data = Buffer.concat([carry, chunk]);
    let cursor = 0;

    while (true) {
      const newline = data.indexOf(0x0A, cursor);
      if (newline === -1) break;

      processLine(data.subarray(cursor, newline), lineStart);

      lineStart += newline - cursor + 1;
      cursor = newline + 1;
    }

    carry = Buffer.from(data.subarray(cursor));
  }

  if (carry.length > 0) {
    processLine(carry, lineStart);
  }

  if (lineCount === 0) {
    throw new Error("Snapshot is empty");
  }

  const result = {
    source: path.basename(SOURCE),
    sourceSize: fs.statSync(SOURCE).size,
    sourceSha256: hash.digest("hex"),
    stride: STRIDE,
    totalLines: lineCount,
    indexEntries: index.length,
    index,
  };

  const temporaryOutput = `${OUTPUT}.tmp`;

  fs.writeFileSync(temporaryOutput, JSON.stringify(result), {
    flag: "wx",
  });

  fs.renameSync(temporaryOutput, OUTPUT);

  console.log("\n========== VERSIONED INDEX ==========");
  console.log("Source        :", SOURCE);
  console.log("Total lines   :", lineCount);
  console.log("Stride        :", STRIDE);
  console.log("Index entries :", index.length);
  console.log("SHA256        :", result.sourceSha256);
  console.log("Output        :", OUTPUT);
  console.log("=====================================");
}

main().catch((error) => {
  console.error("INDEX BUILD FAILED:", error.message);
  process.exitCode = 1;
});
