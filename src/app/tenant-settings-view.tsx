
"use client";

import { useEffect, useState } from "react";

type NawalaSettings = {
  enabled: boolean;
  intervalMinutes: number;
  nextRunAt: string | null;
};

export default function TenantSettingsView() {
  const [settings, setSettings] = useState<NawalaSettings>({
    enabled: false,
    intervalMinutes: 60,
    nextRunAt: null,
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error">("success");

  useEffect(() => {
    async function loadSettings() {
      try {
        const response = await fetch("/api/nawala-settings", {
          cache: "no-store",
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Failed to load Nawala settings");
        }

        setSettings(result.data);
      } catch (error) {
        setMessage(
          error instanceof Error ? error.message : "Failed to load settings"
        );
        setMessageType("error");
      } finally {
        setLoading(false);
      }
    }

    loadSettings();
  }, []);

  async function saveSettings() {
    if (
      !Number.isInteger(settings.intervalMinutes) ||
      settings.intervalMinutes < 5 ||
      settings.intervalMinutes > 1440
    ) {
      setMessage("Interval must be between 5 and 1440 minutes.");
      setMessageType("error");
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      const response = await fetch("/api/nawala-settings", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          enabled: settings.enabled,
          intervalMinutes: settings.intervalMinutes,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to save Nawala settings");
      }

      setSettings(result.data);
      setMessage("Nawala settings saved successfully.");
      setMessageType("success");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Failed to save settings"
      );
      setMessageType("error");
    } finally {
      setSaving(false);
    }
  }

  const cardStyle = {
    background: "var(--card, #ffffff)",
    border: "1px solid var(--border, #e5e7eb)",
    borderRadius: 12,
    padding: 22,
  } as const;

  const inputStyle = {
    width: "100%",
    padding: "12px 14px",
    borderRadius: 8,
    border: "1px solid var(--border, #d1d5db)",
    background: "var(--card, #ffffff)",
    color: "inherit",
    fontSize: 13,
    outline: "none",
  } as const;

  if (loading) {
    return (
      <div className="panel" style={{ padding: 30 }}>
        Loading settings...
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      <div>
        <div className="eyebrow">CONFIGURATION</div>
        <h1 className="page-heading">Settings</h1>
        <p style={{ color: "#64748b", fontSize: 13, marginTop: 6 }}>
          Manage your tenant automation preferences.
        </p>
      </div>

      <section style={cardStyle}>
        <div>
          <h2 style={{ fontSize: 16, fontWeight: 700 }}>
            Nawala Automation
          </h2>
          <p style={{ color: "#64748b", fontSize: 12, marginTop: 5 }}>
            Automatically monitor your registered domains.
          </p>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 16,
            marginTop: 24,
            padding: 16,
            borderRadius: 9,
            background: "var(--background, #f8fafc)",
            border: "1px solid var(--border, #e5e7eb)",
          }}
        >
          <div>
            <div style={{ fontSize: 13, fontWeight: 650 }}>
              Automation Status
            </div>
            <p style={{ color: "#64748b", fontSize: 11, marginTop: 5 }}>
              {settings.enabled
                ? "Automatic domain checking is enabled."
                : "Automatic domain checking is disabled."}
            </p>
          </div>

          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: 9,
              cursor: "pointer",
              fontSize: 12,
              fontWeight: 650,
              whiteSpace: "nowrap",
            }}
          >
            <input
              type="checkbox"
              checked={settings.enabled}
              onChange={(event) =>
                setSettings((current) => ({
                  ...current,
                  enabled: event.target.checked,
                }))
              }
              style={{ width: 17, height: 17, cursor: "pointer" }}
            />
            {settings.enabled ? "ON" : "OFF"}
          </label>
        </div>

        <div style={{ marginTop: 22 }}>
          <label
            style={{
              display: "block",
              fontSize: 12,
              fontWeight: 650,
              marginBottom: 8,
            }}
          >
            Checking Interval (minutes)
          </label>

          <input
            type="number"
            min={5}
            max={1440}
            step={1}
            value={settings.intervalMinutes}
            onChange={(event) =>
              setSettings((current) => ({
                ...current,
                intervalMinutes:
                  event.target.value === "" ? 0 : Number(event.target.value),
              }))
            }
            style={inputStyle}
          />

          <p style={{ color: "#64748b", fontSize: 11, marginTop: 7 }}>
            Minimum 5 minutes, maximum 1,440 minutes (24 hours).
          </p>
        </div>

        <button
          className="button-primary"
          onClick={saveSettings}
          disabled={saving}
          style={{ marginTop: 22 }}
        >
          {saving ? "Saving..." : "Save Settings"}
        </button>

        {message && (
          <div
            style={{
              marginTop: 18,
              padding: 13,
              borderRadius: 8,
              background:
                messageType === "success" ? "#dcfce7" : "#fee2e2",
              color: messageType === "success" ? "#166534" : "#b91c1c",
              fontSize: 12,
            }}
          >
            {message}
          </div>
        )}
      </section>

      <section style={cardStyle}>
        <h2 style={{ fontSize: 14, fontWeight: 700 }}>
          Automation Information
        </h2>

        <div
          style={{
            color: "#64748b",
            fontSize: 12,
            lineHeight: 1.9,
            marginTop: 12,
          }}
        >
          <p>• Automation settings are independent for each tenant.</p>
          <p>• Enabling automation schedules an immediate check.</p>
          <p>• The worker processes eligible domains automatically.</p>
          <p>• Disabling automation prevents the next scheduled run.</p>
          <p>• Each tenant has its own checking interval.</p>
        </div>
      </section>
    </div>
  );
}
