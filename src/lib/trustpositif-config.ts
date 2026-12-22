
const baseUrl = process.env.TRUSTPOSITIF_BASE_URL;
const checkPath = process.env.TRUSTPOSITIF_CHECK_PATH;

if (!baseUrl || !checkPath) {
  throw new Error("TrustPositif configuration is incomplete");
}

export const trustPositifConfig = {
  baseUrl: baseUrl.replace(/\/+$/, ""),
  checkPath: checkPath.startsWith("/") ? checkPath : `/${checkPath}`,
  timeoutMs: Number(process.env.TRUSTPOSITIF_TIMEOUT_MS || 15000),
  maxRetries: Number(process.env.TRUSTPOSITIF_MAX_RETRIES || 3),
  batchSize: Number(process.env.TRUSTPOSITIF_BATCH_SIZE || 5),
};

export const trustPositifUrl =
  `${trustPositifConfig.baseUrl}${trustPositifConfig.checkPath}`;
