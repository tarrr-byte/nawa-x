
import { prisma } from "./prisma";
import {
  trustPositifConfig,
  trustPositifUrl,
} from "./trustpositif-config";

function normalizeInteger(
  value: number,
  min: number,
  max: number,
  fallback: number
): number {
  if (!Number.isInteger(value)) {
    return fallback;
  }

  return Math.min(max, Math.max(min, value));
}

function validateSettings(data: {
  timeoutMs: number;
  maxRetries: number;
  batchSize: number;
}) {
  if (
    !Number.isInteger(data.timeoutMs) ||
    data.timeoutMs < 1000 ||
    data.timeoutMs > 120000
  ) {
    throw new Error("Timeout must be between 1000 and 120000 ms.");
  }

  if (
    !Number.isInteger(data.maxRetries) ||
    data.maxRetries < 1 ||
    data.maxRetries > 3
  ) {
    throw new Error("Max retries must be between 1 and 3.");
  }

  if (
    !Number.isInteger(data.batchSize) ||
    data.batchSize < 1 ||
    data.batchSize > 100
  ) {
    throw new Error("Batch size must be between 1 and 100.");
  }
}

export async function getTrustPositifSettings() {
  const defaultTimeout = normalizeInteger(
    trustPositifConfig.timeoutMs,
    1000,
    120000,
    10000
  );

  const defaultRetries = normalizeInteger(
    trustPositifConfig.maxRetries,
    1,
    3,
    3
  );

  const defaultBatchSize = normalizeInteger(
    trustPositifConfig.batchSize,
    1,
    100,
    5
  );

  const settings = await prisma.trustPositifSettings.upsert({
    where: {
      id: "default",
    },
    update: {},
    create: {
      id: "default",
      timeoutMs: defaultTimeout,
      maxRetries: defaultRetries,
      batchSize: defaultBatchSize,
    },
  });

  return {
    url: trustPositifUrl,
    timeoutMs: normalizeInteger(
      settings.timeoutMs,
      1000,
      120000,
      defaultTimeout
    ),
    maxRetries: normalizeInteger(
      settings.maxRetries,
      1,
      3,
      defaultRetries
    ),
    batchSize: normalizeInteger(
      settings.batchSize,
      1,
      100,
      defaultBatchSize
    ),
  };
}

export async function updateTrustPositifSettings(data: {
  timeoutMs: number;
  maxRetries: number;
  batchSize: number;
}) {
  validateSettings(data);

  return prisma.trustPositifSettings.upsert({
    where: {
      id: "default",
    },
    update: {
      timeoutMs: data.timeoutMs,
      maxRetries: data.maxRetries,
      batchSize: data.batchSize,
    },
    create: {
      id: "default",
      timeoutMs: data.timeoutMs,
      maxRetries: data.maxRetries,
      batchSize: data.batchSize,
    },
  });
}
