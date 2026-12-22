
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

  const fieldStyle = {
    width: "100%",
    height: 42,
    padding: "0 12px",
    border: "1px solid #e2e8f0",
    borderRadius: 8,
    background: "#fff",
    color: "#172033",
    fontSize: 13,
    outline: "none",
  } as const;

  const labelStyle = {
    display: "block",
    marginBottom: 8,
    color: "#344054",
    fontSize: 13,
    fontWeight: 600,
  } as const;

  return (
    <MasterShell>
      <div className="page-content">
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
          <div className="panel" style={{ padding: 24 }}>
            <p style={{ color: "#8994a7", fontSize: 13 }}>
              Loading platform settings...
            </p>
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

              <div style={{ padding: "0 20px 24px" }}>
                <div style={{ marginBottom: 22 }}>
                  <label style={labelStyle} htmlFor="trustpositif-url">
                    TrustPositif API URL
                  </label>
                  <input
                    id="trustpositif-url"
                    type="text"
                    value={settings.url}
                    readOnly
                    style={{
                      ...fieldStyle,
                      background: "#f6f8fc",
                      color: "#8490a5",
                      cursor: "not-allowed",
                    }}
                  />
                  <p
                    style={{
                      margin: "7px 0 0",
                      color: "#8994a7",
                      fontSize: 11,
                    }}
                  >
                    API URL is managed through server environment configuration.
                  </p>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                    gap: 20,
                  }}
                >
                  <div>
                    <label style={labelStyle} htmlFor="timeout-ms">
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
                      style={fieldStyle}
                    />
                    <p style={{ margin: "7px 0 0", color: "#8994a7", fontSize: 11 }}>
                      Minimum 1000 ms, maximum 120000 ms.
                    </p>
                  </div>

                  <div>
                    <label style={labelStyle} htmlFor="max-retries">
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
                      style={fieldStyle}
                    />
                    <p style={{ margin: "7px 0 0", color: "#8994a7", fontSize: 11 }}>
                      Number of retry attempts, from 1 to 3.
                    </p>
                  </div>

                  <div>
                    <label style={labelStyle} htmlFor="batch-size">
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
                      style={fieldStyle}
                    />
                    <p style={{ margin: "7px 0 0", color: "#8994a7", fontSize: 11 }}>
                      Allowed range: 1 to 100.
                    </p>
                  </div>
                </div>

                {error && (
                  <div
                    style={{
                      marginTop: 20,
                      padding: 12,
                      borderRadius: 8,
                      background: "#fff1f0",
                      color: "#c0392b",
                      fontSize: 12,
                    }}
                  >
                    {error}
                  </div>
                )}

                {success && (
                  <div
                    style={{
                      marginTop: 20,
                      padding: 12,
                      borderRadius: 8,
                      background: "#ecfdf3",
                      color: "#16834a",
                      fontSize: 12,
                    }}
                  >
                    {success}
                  </div>
                )}

                <div
                  style={{
                    display: "flex",
                    justifyContent: "flex-end",
                    marginTop: 24,
                  }}
                >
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

        <footer className="page-footer">
          <span>NAWA-X PLATFORM</span>
          <span>Master Administration</span>
        </footer>
      </div>
    </MasterShell>
  );
}
