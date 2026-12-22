
import { prisma } from "./prisma";
import {
  encryptTelegramToken,
  decryptTelegramToken,
} from "./telegram-crypto";

export async function getTelegramSettings(tenantId: string) {
  const settings = await prisma.telegramSettings.findUnique({
    where: { tenantId },
  });

  if (!settings) {
    return {
      enabled: false,
      chatId: "",
      hasBotToken: false,
    };
  }

  return {
    enabled: settings.enabled,
    chatId: settings.chatId ?? "",
    hasBotToken: Boolean(settings.botToken),
  };
}

export async function saveTelegramSettings(
  tenantId: string,
  data: {
    enabled: boolean;
    chatId: string;
    botToken?: string;
  }
) {
  const existing = await prisma.telegramSettings.findUnique({
    where: { tenantId },
  });

  const botToken = data.botToken?.trim();

  const encryptedToken = botToken
    ? encryptTelegramToken(botToken)
    : existing?.botToken ?? null;

  return prisma.telegramSettings.upsert({
    where: { tenantId },
    update: {
      enabled: data.enabled,
      chatId: data.chatId.trim(),
      botToken: encryptedToken,
    },
    create: {
      tenantId,
      enabled: data.enabled,
      chatId: data.chatId.trim(),
      botToken: encryptedToken,
    },
  });
}

export async function getTelegramCredentials(tenantId: string) {
  const settings = await prisma.telegramSettings.findUnique({
    where: { tenantId },
  });

  if (!settings?.enabled || !settings.botToken || !settings.chatId) {
    return null;
  }

  return {
    botToken: decryptTelegramToken(settings.botToken),
    chatId: settings.chatId,
  };
}
