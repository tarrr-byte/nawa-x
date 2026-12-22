
import { trustPositifUrl } from "./trustpositif-config";
import { getTrustPositifSettings } from "./trustpositif-settings";
import { parseTrustPositifHtml } from "./trustpositif-parser";

export type CheckAttempt = {
  attempt: number;
  result: "ALLOWED" | "BLOCKED" | "TIMEOUT" | "ERROR";
  detail: string;
};

export type TrustPositifCheckResponse = {
  domain: string;
  status: "ALLOWED" | "BLOCKED" | "UNKNOWN";
  attempts: number;
  detail: string;
  history: CheckAttempt[];
};

function throwIfLockLost(signal?: AbortSignal) {
  if (signal?.aborted) {
    throw new Error("Nawala lock lost; check cancelled");
  }
}

export async function checkTrustPositif(
  domain: string,
  fetchImpl: typeof fetch = fetch,
  signal?: AbortSignal
): Promise<TrustPositifCheckResponse> {
  throwIfLockLost(signal);

  const settings = await getTrustPositifSettings();

  throwIfLockLost(signal);

  const history: CheckAttempt[] = [];
  const maxRetries = settings.maxRetries;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    throwIfLockLost(signal);

    const controller = new AbortController();

    const abortFromExternalSignal = () => {
      controller.abort();
    };

    signal?.addEventListener(
      "abort",
      abortFromExternalSignal,
      { once: true }
    );

    const timeout = setTimeout(() => {
      controller.abort();
    }, settings.timeoutMs);

    try {
      throwIfLockLost(signal);

      if (controller.signal.aborted) {
        throw new DOMException(
          "Request timed out",
          "AbortError"
        );
      }

      const requestUrl = new URL(trustPositifUrl);
      requestUrl.searchParams.set("domains", domain);

      const response = await fetchImpl(requestUrl.toString(), {
        method: "GET",
        headers: {
          Accept: "text/html",
        },
        signal: controller.signal,
        cache: "no-store",
      });

      throwIfLockLost(signal);

      if (controller.signal.aborted) {
        throw new DOMException(
          "Request timed out",
          "AbortError"
        );
      }

      if (!response.ok) {
        history.push({
          attempt,
          result: "ERROR",
          detail: `HTTP ${response.status}`,
        });

        continue;
      }

      const html = await response.text();

      throwIfLockLost(signal);

      if (controller.signal.aborted) {
        throw new DOMException(
          "Request timed out",
          "AbortError"
        );
      }

      const result = parseTrustPositifHtml(html, domain);

      if (result === "ALLOWED" || result === "BLOCKED") {
        history.push({
          attempt,
          result,
          detail: "Status received successfully",
        });

        return {
          domain,
          status: result,
          attempts: attempt,
          detail: "Status received successfully",
          history,
        };
      }

      history.push({
        attempt,
        result: "ERROR",
        detail: "Unexpected response format or missing domain result",
      });
    } catch (error) {
      throwIfLockLost(signal);

      const isTimeout =
        controller.signal.aborted ||
        (error instanceof Error && error.name === "AbortError");

      const detail = isTimeout
        ? "Request timed out"
        : "Request failed";

      console.error(
        `TrustPositif attempt ${attempt} failed for ${domain}:`,
        error
      );

      history.push({
        attempt,
        result: isTimeout ? "TIMEOUT" : "ERROR",
        detail,
      });
    } finally {
      clearTimeout(timeout);

      signal?.removeEventListener(
        "abort",
        abortFromExternalSignal
      );
    }
  }

  throwIfLockLost(signal);

  return {
    domain,
    status: "UNKNOWN",
    attempts: history.length,
    detail: `Check failed after ${history.length} attempts`,
    history,
  };
}
