
"use client";

import { useEffect, useState } from "react";

type TelegramSettings = {
  enabled: boolean;
  chatId: string;
  hasBotToken: boolean;
};

export default function TelegramView() {
  const [enabled, setEnabled] = useState(false);
  const [chatId, setChatId] = useState("");
  const [botToken, setBotToken] = useState("");
  const [hasBotToken, setHasBotToken] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error">("success");

  useEffect(() => {
    async function loadSettings() {
      try {
        const response = await fetch("/api/telegram-settings", {
          cache: "no-store",
        });

        const json = await response.json();

        if (!response.ok || !json.success) {
          throw new Error(json.message || "Failed to load Telegram settings");
        }

        const data: TelegramSettings = json.data;

        setEnabled(data.enabled);
        setChatId(data.chatId || "");
        setHasBotToken(data.hasBotToken);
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
    setSaving(true);
    setMessage("");

    try {
      const response = await fetch("/api/telegram-settings", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          enabled,
          chatId,
          botToken,
        }),
      });

      const json = await response.json();

      if (!response.ok || !json.success) {
        throw new Error(json.message || "Failed to save Telegram settings");
      }

      setHasBotToken(json.data.hasBotToken);
      setBotToken("");
      setMessage("Telegram settings saved successfully.");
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

  async function sendTestMessage() {
    setTesting(true);
    setMessage("");

    try {
      const response = await fetch("/api/telegram-test", {
        method: "POST",
      });

      const json = await response.json();

      if (!response.ok || !json.success) {
        throw new Error(json.message || "Telegram test failed");
      }

      setMessage("Test message sent successfully! Check your Telegram.");
      setMessageType("success");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Telegram test failed"
      );
      setMessageType("error");
    } finally {
      setTesting(false);
    }
  }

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

  const cardStyle = {
    background: "var(--card, #ffffff)",
    border: "1px solid var(--border, #e5e7eb)",
    borderRadius: 12,
    padding: 22,
  } as const;

  if (loading) {
    return <div className="panel" style={{ padding: 30 }}>Loading Telegram settings...</div>;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      <div>
        <div className="eyebrow">INTEGRATIONS</div>
        <h1 className="page-heading">Telegram Settings</h1>
        <p style={{ color: "#64748b", fontSize: 13, marginTop: 6 }}>
          Configure Telegram notifications for Nawala monitoring.
        </p>
      </div>

      <section style={cardStyle}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 15, flexWrap: "wrap" }}>
          <div>
            <h2 style={{ fontSize: 16, fontWeight: 700 }}>Telegram Integration</h2>
            <p style={{ color: "#64748b", fontSize: 12, marginTop: 5 }}>
            </p>
          </div>

          <span
            style={{
              padding: "6px 11px",
              borderRadius: 20,
              background: enabled ? "#dcfce7" : "#f1f5f9",
              color: enabled ? "#15803d" : "#64748b",
              fontSize: 11,
              fontWeight: 700,
            }}
          >
            {enabled ? "ENABLED" : "DISABLED"}
          </span>
        </div>

        <div style={{ height: 1, background: "var(--border, #e5e7eb)", margin: "20px 0" }} />

        <label style={{ display: "flex", alignItems: "center", gap: 12, cursor: "pointer" }}>
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
            style={{ width: 18, height: 18, accentColor: "#2563eb" }}
          />
          <span>
            <strong style={{ display: "block", fontSize: 13 }}>Enable Telegram Notifications</strong>
            <span style={{ color: "#64748b", fontSize: 12 }}>
            </span>
          </span>
        </label>
      </section>

      <section style={cardStyle}>
        <h2 style={{ fontSize: 16, fontWeight: 700 }}>Bot Configuration</h2>
        <p style={{ color: "#64748b", fontSize: 12, marginTop: 5, marginBottom: 22 }}>
          Enter your Telegram bot credentials.
        </p>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div>
            <label style={{ display: "block", fontSize: 12, fontWeight: 650, marginBottom: 8 }}>
              Bot Token
            </label>
            <input
              type="password"
              value={botToken}
              onChange={(e) => setBotToken(e.target.value)}
              placeholder={hasBotToken ? "Token saved — enter a new token to replace it" : "Enter Telegram Bot Token"}
              autoComplete="new-password"
              style={inputStyle}
            />
            <p style={{ color: "#64748b", fontSize: 11, marginTop: 7 }}>
              {hasBotToken
                ? "A bot token is already saved securely. Leave this field empty to keep the existing token."
                : "Your bot token will be encrypted before being stored."}
            </p>
          </div>

          <div>
            <label style={{ display: "block", fontSize: 12, fontWeight: 650, marginBottom: 8 }}>
              Chat ID
            </label>
            <input
              type="text"
              value={chatId}
              onChange={(e) => setChatId(e.target.value)}
              placeholder="Enter Telegram Chat ID"
              style={inputStyle}
            />
          </div>
        </div>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 24 }}>
          <button
            className="button-primary"
            onClick={saveSettings}
            disabled={saving}
          >
            {saving ? "Saving..." : "Save Settings"}
          </button>

          <button
            className="button-primary"
            onClick={sendTestMessage}
            disabled={testing || saving || !enabled || !hasBotToken}
            style={{
              background: "#0f766e",
              opacity: !enabled || !hasBotToken ? 0.5 : 1,
              cursor: !enabled || !hasBotToken ? "not-allowed" : "pointer",
            }}
          >
            {testing ? "Sending..." : "Send Test Message"}
          </button>
        </div>

        {message && (
          <div
            style={{
              marginTop: 18,
              padding: 13,
              borderRadius: 8,
              background: messageType === "success" ? "#dcfce7" : "#fee2e2",
              color: messageType === "success" ? "#166534" : "#b91c1c",
              fontSize: 12,
            }}
          >
            {message}
          </div>
        )}
      </section>

      <section style={cardStyle}>
        <h2 style={{ fontSize: 14, fontWeight: 700 }}>Integration Status</h2>

        <div style={{ display: "flex", flexDirection: "column", gap: 13, marginTop: 18 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
            <span style={{ color: "#64748b", fontSize: 12 }}>Bot Token</span>
            <strong style={{ fontSize: 12, color: hasBotToken ? "#16a34a" : "#dc2626" }}>
              {hasBotToken ? "Configured" : "Not configured"}
            </strong>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
            <span style={{ color: "#64748b", fontSize: 12 }}>Chat ID</span>
            <strong style={{ fontSize: 12 }}>
              {chatId.trim() ? "Configured" : "Not configured"}
            </strong>
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
            <span style={{ color: "#64748b", fontSize: 12 }}>Notifications</span>
            <strong style={{ fontSize: 12, color: enabled ? "#16a34a" : "#64748b" }}>
              {enabled ? "Enabled" : "Disabled"}
            </strong>
          </div>
        </div>
      </section>
    </div>
  );
}
