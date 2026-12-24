"use client";

import { useEffect, useState } from "react";

type TelegramSettings = {
  enabled: boolean;
  chatId: string;
  hasBotToken: boolean;
};

const styles = {
  page: {
    display: "flex",
    flexDirection: "column" as const,
    gap: 26,
    maxWidth: 1050,
    width: "100%",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 16,
    flexWrap: "wrap" as const,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: 750,
    letterSpacing: "1.5px",
    color: "#64748b",
    marginBottom: 9,
  },
  heading: {
    fontSize: 25,
    fontWeight: 750,
    letterSpacing: "-0.8px",
    color: "var(--foreground, #0f172a)",
    margin: 0,
  },
  description: {
    color: "#64748b",
    fontSize: 13,
    marginTop: 7,
    lineHeight: 1.6,
  },
  card: {
    background: "var(--card, #ffffff)",
    border: "1px solid var(--border, #e5e7eb)",
    borderRadius: 16,
    padding: 24,
    boxShadow: "0 2px 8px rgba(15, 23, 42, 0.025)",
  },
  cardHeader: {
    display: "flex",
    alignItems: "center",
    gap: 13,
  },
  icon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#eff6ff",
    color: "#2563eb",
    fontSize: 20,
    flexShrink: 0,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: 700,
    color: "var(--foreground, #0f172a)",
    margin: 0,
  },
  cardDescription: {
    color: "#64748b",
    fontSize: 12,
    marginTop: 5,
    lineHeight: 1.5,
  },
  divider: {
    height: 1,
    background: "var(--border, #e5e7eb)",
    margin: "21px 0",
  },
  label: {
    display: "block",
    fontSize: 12,
    fontWeight: 650,
    color: "var(--foreground, #334155)",
    marginBottom: 8,
  },
  input: {
    width: "100%",
    height: 44,
    padding: "0 13px",
    borderRadius: 9,
    border: "1px solid var(--border, #dbe2ea)",
    background: "var(--background, #ffffff)",
    color: "var(--foreground, #0f172a)",
    fontSize: 13,
    outline: "none",
    boxSizing: "border-box" as const,
    transition: "border-color .2s, box-shadow .2s",
  },
  helper: {
    fontSize: 11,
    color: "#94a3b8",
    marginTop: 7,
    lineHeight: 1.5,
  },
  button: {
    height: 41,
    padding: "0 17px",
    borderRadius: 9,
    border: "1px solid transparent",
    fontSize: 12,
    fontWeight: 650,
    cursor: "pointer",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    transition: "all .2s ease",
  },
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
  const [messageType, setMessageType] = useState<"success" | "error">(
    "success",
  );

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
          error instanceof Error ? error.message : "Failed to load settings",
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
        error instanceof Error ? error.message : "Failed to save settings",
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
        error instanceof Error ? error.message : "Telegram test failed",
      );
      setMessageType("error");
    } finally {
      setTesting(false);
    }
  }

  const statusColor = enabled ? "#16a34a" : "#64748b";
  const canTest = enabled && hasBotToken;

  if (loading) {
    return (
      <div className="panel" style={{ padding: 30 }}>
        <div style={{ color: "#64748b", fontSize: 13 }}>
          Loading Telegram settings...
        </div>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      {/* Page Header */}
      <header style={styles.header}>
        <div>
          <h1 style={styles.heading}>Telegram Settings</h1>
          <p style={styles.description}>
            Manage Telegram bot credentials and notification preferences.
          </p>
        </div>

        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            padding: "8px 12px",
            borderRadius: 30,
            background: enabled ? "#f0fdf4" : "#f1f5f9",
            color: statusColor,
            fontSize: 11,
            fontWeight: 750,
            border: `1px solid ${enabled ? "#bbf7d0" : "#e2e8f0"}`,
          }}
        >
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: "50%",
              background: statusColor,
            }}
          />
          {enabled ? "ACTIVE" : "INACTIVE"}
        </div>
      </header>

      {/* Integration Toggle */}
      <section style={styles.card}>
        <div style={styles.cardHeader}>
          <div style={styles.icon}>✈</div>
          <div style={{ flex: 1 }}>
            <h2 style={styles.cardTitle}>Telegram Integration</h2>
            <p style={styles.cardDescription}>
              Control whether Telegram notifications are active.
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            aria-label="Enable Telegram Notifications"
            onClick={() => setEnabled(!enabled)}
            style={{
              width: 45,
              height: 25,
              borderRadius: 20,
              border: "none",
              padding: 3,
              cursor: "pointer",
              background: enabled ? "#2563eb" : "#cbd5e1",
              transition: "background .2s ease",
              flexShrink: 0,
            }}
          >
            <span
              style={{
                display: "block",
                width: 19,
                height: 19,
                borderRadius: "50%",
                background: "#ffffff",
                transform: enabled ? "translateX(20px)" : "translateX(0)",
                transition: "transform .2s ease",
                boxShadow: "0 1px 3px rgba(0,0,0,.18)",
              }}
            />
          </button>
        </div>

        <div style={styles.divider} />

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <div>
            <div style={{ fontSize: 12, fontWeight: 650 }}>
              Notification delivery
            </div>
            <div style={{ fontSize: 11, color: "#94a3b8", marginTop: 4 }}>
              {enabled
                ? "Telegram notifications are enabled."
                : "Telegram notifications are currently disabled."}
            </div>
          </div>

          <span
            style={{
              fontSize: 11,
              fontWeight: 650,
              color: statusColor,
            }}
          >
            {enabled ? "Enabled" : "Disabled"}
          </span>
        </div>
      </section>

      {/* Bot Configuration */}
      <section style={styles.card}>
        <div style={styles.cardHeader}>
          <div style={styles.icon}>⚙</div>
          <div>
            <h2 style={styles.cardTitle}>Bot Configuration</h2>
            <p style={styles.cardDescription}>
              Configure your Telegram bot credentials.
            </p>
          </div>
        </div>

        <div style={styles.divider} />

        <div style={{ display: "flex", flexDirection: "column", gap: 21 }}>
          <div>
            <label htmlFor="telegram-bot-token" style={styles.label}>
              Bot Token
            </label>

            <input
              id="telegram-bot-token"
              type="password"
              value={botToken}
              onChange={(e) => setBotToken(e.target.value)}
              placeholder={
                hasBotToken
                  ? "Enter a new token to replace the saved token"
                  : "Enter Telegram Bot Token"
              }
              autoComplete="new-password"
              style={styles.input}
            />

            <p style={styles.helper}>
              {hasBotToken
                ? "A token is already configured securely. Leave this field empty to keep the existing token."
                : "Your bot token will be encrypted before being stored."}
            </p>
          </div>

          <div>
            <label htmlFor="telegram-chat-id" style={styles.label}>
              Chat ID
            </label>

            <input
              id="telegram-chat-id"
              type="text"
              value={chatId}
              onChange={(e) => setChatId(e.target.value)}
              placeholder="Enter Telegram Chat ID"
              style={styles.input}
            />

            <p style={styles.helper}>
              The Telegram chat or group that will receive notifications.
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div
          style={{
            display: "flex",
            gap: 10,
            flexWrap: "wrap",
            marginTop: 25,
          }}
        >
          <button
            type="button"
            onClick={saveSettings}
            disabled={saving}
            className="button-primary"
            style={{
              ...styles.button,
              minWidth: 135,
              opacity: saving ? 0.65 : 1,
            }}
          >
            {saving ? "Saving..." : "Save Settings"}
          </button>

          <button
            type="button"
            onClick={sendTestMessage}
            disabled={testing || saving || !canTest}
            style={{
              ...styles.button,
              color: canTest ? "#0f766e" : "#94a3b8",
              background: canTest ? "#f0fdfa" : "#f1f5f9",
              border: "1px solid",
              borderColor: canTest ? "#99f6e4" : "#e2e8f0",
              cursor: canTest ? "pointer" : "not-allowed",
              opacity: testing ? 0.65 : 1,
            }}
          >
            {testing ? "Sending..." : "Send Test Message"}
          </button>
        </div>

        {/* Feedback */}
        {message && (
          <div
            role="status"
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: 10,
              marginTop: 19,
              padding: "13px 15px",
              borderRadius: 10,
              background: messageType === "success" ? "#f0fdf4" : "#fef2f2",
              border: `1px solid ${
                messageType === "success" ? "#bbf7d0" : "#fecaca"
              }`,
              color: messageType === "success" ? "#15803d" : "#b91c1c",
              fontSize: 12,
              lineHeight: 1.5,
            }}
          >
            <span>{messageType === "success" ? "✓" : "!"}</span>
            <span>{message}</span>
          </div>
        )}
      </section>

      {/* Integration Status */}
      <section style={styles.card}>
        <div style={styles.cardHeader}>
          <div style={styles.icon}>◈</div>
          <div>
            <h2 style={styles.cardTitle}>Integration Status</h2>
            <p style={styles.cardDescription}>
              Overview of your current Telegram configuration.
            </p>
          </div>
        </div>

        <div style={styles.divider} />

        <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
          {[
            {
              label: "Bot Token",
              configured: hasBotToken,
            },
            {
              label: "Chat ID",
              configured: Boolean(chatId.trim()),
            },
            {
              label: "Notifications",
              configured: enabled,
            },
          ].map((item, index) => (
            <div
              key={item.label}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12,
                padding: "13px 0",
                borderBottom:
                  index !== 2 ? "1px solid var(--border, #f1f5f9)" : "none",
              }}
            >
              <span style={{ fontSize: 12, color: "#64748b" }}>
                {item.label}
              </span>

              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 7,
                  fontSize: 11,
                  fontWeight: 700,
                  color: item.configured ? "#16a34a" : "#94a3b8",
                }}
              >
                <span
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: "50%",
                    background: item.configured ? "#22c55e" : "#cbd5e1",
                  }}
                />
                {item.configured ? "Configured" : "Not configured"}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
