
import { getTelegramCredentials } from "./telegram-settings";

const TELEGRAM_TIMEOUT_MS = 30000;
const MAX_ATTEMPTS = 3;
const RETRY_DELAY_MS = 2000;

function getErrorCode(error: unknown): string | undefined {
  if (!(error instanceof Error)) {
    return undefined;
  }

  const cause = (error as Error & { cause?: unknown }).cause;

  if (
    typeof cause === "object" &&
    cause !== null &&
    "code" in cause
  ) {
    const code = (cause as { code?: unknown }).code;

    return typeof code === "string" ? code : undefined;
  }

  return undefined;
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function sendTelegramMessage(
  message: string,
  tenantId: string
) {
  try {
    const credentials = await getTelegramCredentials(tenantId);

    if (!credentials) {
      return {
        success: false,
        message: "Telegram notifications are disabled or not configured",
      };
    }

    const url = `https://api.telegram.org/bot${credentials.botToken}/sendMessage`;

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      const controller = new AbortController();

      const timeout = setTimeout(() => {
        controller.abort();
      }, TELEGRAM_TIMEOUT_MS);

      try {
        const response = await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            chat_id: credentials.chatId,
            text: message,
            parse_mode: "Markdown",
          }),
          signal: controller.signal,
          cache: "no-store",
        });

        const result = await response.json() as {
          ok?: boolean;
          description?: string;
        };

        if (!response.ok || !result.ok) {
          console.error(
            "Telegram API rejected message:",
            result.description
          );

          return {
            success: false,
            message: "Telegram API rejected the message",
          };
        }

        console.log(
          `Telegram notification sent successfully on attempt ${attempt}`
        );

        return {
          success: true,
          message: "Telegram message sent successfully",
        };
      } catch (error) {
        const errorCode = getErrorCode(error);

        if (
          errorCode === "UND_ERR_CONNECT_TIMEOUT" &&
          attempt < MAX_ATTEMPTS
        ) {
          console.warn(
            `Telegram connection timed out on attempt ${attempt}. Retrying...`
          );

          await wait(RETRY_DELAY_MS);
          continue;
        }

        if (
          error instanceof Error &&
          error.name === "AbortError"
        ) {
          console.error("Telegram request timed out");

          return {
            success: false,
            message: "Telegram request timed out",
          };
        }

        console.error("Telegram send error:", error);

        return {
          success: false,
          message: "Failed to send Telegram message",
        };
      } finally {
        clearTimeout(timeout);
      }
    }

    return {
      success: false,
      message: "Telegram notification failed after retries",
    };
  } catch (error) {
    console.error("Telegram credentials error:", error);

    return {
      success: false,
      message: "Failed to retrieve Telegram credentials",
    };
  }
}
