"use client";

import { useEffect, useState, type FormEvent } from "react";
import MasterShell from "../master-shell";

type TrustPositifSettings = {
  url: string;
  timeoutMs: number;
  maxRetries: number;
  batchSize: number;
};

const DEFAULT_SETTINGS: TrustPositifSettings = {
  url: "",
  timeoutMs: 10000,
  maxRetries: 3,
  batchSize: 5,
};

export default function PlatformSettingsPage() {
  const [settings, setSettings] =
    useState<TrustPositifSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    async function loadSettings() {
      try {
        const response = await fetch("/api/trustpositif-config");
        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || "Unable to load platform settings."
          );
        }

        setSettings(result.data);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load platform settings."
        );
      } finally {
        setLoading(false);
      }
    }

    loadSettings();
  }, []);

  function updateField(
    field: "timeoutMs" | "maxRetries" | "batchSize",
    value: string
  ) {
    setSettings((current) => ({
      ...current,
      [field]: value === "" ? 0 : Number(value),
    }));
    setError("");
    setSuccess("");
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (saving) return;

    if (
      !Number.isInteger(settings.timeoutMs) ||
      settings.timeoutMs < 1000 ||
      settings.timeoutMs > 120000
    ) {
      setError("Timeout must be between 1000 and 120000 ms.");
      return;
    }

    if (
      !Number.isInteger(settings.maxRetries) ||
      settings.maxRetries < 1 ||
      settings.maxRetries > 3
    ) {
      setError("Max retries must be between 1 and 3.");
      return;
    }

    if (
      !Number.isInteger(settings.batchSize) ||
      settings.batchSize < 1 ||
      settings.batchSize > 100
    ) {
      setError("Batch size must be between 1 and 100.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch("/api/trustpositif-config", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          timeoutMs: settings.timeoutMs,
          maxRetries: settings.maxRetries,
          batchSize: settings.batchSize,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to save platform settings."
        );
      }

      setSettings(result.data);
      setSuccess("Platform settings saved successfully.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save platform settings."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <MasterShell>
      <div className="page-heading">
        <div>
          <div className="eyebrow">MASTER CONTROL PANEL</div>
          <h1>Platform Settings</h1>
          <p>
            Manage global TrustPositif connection and processing settings.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="panel platform-loading">
          <p>Loading platform settings...</p>
        </div>
      ) : (
        <form onSubmit={handleSave}>
          <section className="panel">
            <div className="panel-header">
              <div>
                <h2>TrustPositif Configuration</h2>
                <p>
                  These settings apply globally to all tenants.
                </p>
              </div>
              <span className="icon-blue stat-icon">⚙</span>
            </div>

            <div className="platform-settings-content">
              <div className="platform-url-field">
                <label
                  className="platform-field-label"
                  htmlFor="trustpositif-url"
                >
                  TrustPositif API URL
                </label>

                <input
                  id="trustpositif-url"
                  type="text"
                  value={settings.url}
                  readOnly
                  className="platform-input platform-input-readonly"
                />

                <p className="platform-field-help">
                  API URL is managed through server environment configuration.
                </p>
              </div>

              <div className="platform-settings-grid">
                <div>
                  <label
                    className="platform-field-label"
                    htmlFor="timeout-ms"
                  >
                    Request Timeout (ms)
                  </label>

                  <input
                    id="timeout-ms"
                    type="number"
                    min={1000}
                    max={120000}
                    step={1000}
                    value={settings.timeoutMs}
                    onChange={(event) =>
                      updateField("timeoutMs", event.target.value)
                    }
                    className="platform-input"
                  />

                  <p className="platform-field-help">
                    Minimum 1000 ms, maximum 120000 ms.
                  </p>
                </div>

                <div>
                  <label
                    className="platform-field-label"
                    htmlFor="max-retries"
                  >
                    Maximum Retries
                  </label>

                  <input
                    id="max-retries"
                    type="number"
                    min={1}
                    max={3}
                    step={1}
                    value={settings.maxRetries}
                    onChange={(event) =>
                      updateField("maxRetries", event.target.value)
                    }
                    className="platform-input"
                  />

                  <p className="platform-field-help">
                    Number of retry attempts, from 1 to 3.
                  </p>
                </div>

                <div>
                  <label
                    className="platform-field-label"
                    htmlFor="batch-size"
                  >
                    Batch Size
                  </label>

                  <input
                    id="batch-size"
                    type="number"
                    min={1}
                    max={100}
                    step={1}
                    value={settings.batchSize}
                    onChange={(event) =>
                      updateField("batchSize", event.target.value)
                    }
                    className="platform-input"
                  />

                  <p className="platform-field-help">
                    Allowed range: 1 to 100.
                  </p>
                </div>
              </div>

              {error && (
                <div className="platform-feedback platform-feedback-error">
                  {error}
                </div>
              )}

              {success && (
                <div className="platform-feedback platform-feedback-success">
                  {success}
                </div>
              )}

              <div className="platform-settings-actions">
                <button
                  type="submit"
                  className="button-primary"
                  disabled={saving}
                >
                  {saving ? "Saving..." : "Save Settings"}
                </button>
              </div>
            </div>
          </section>
        </form>
      )}
    </MasterShell>
  );
}