
"use client";

import { useEffect, useState } from "react";

type TelegramSettings = {
  enabled: boolean;
  chatId: string;
  hasBotToken: boolean;
};

type StatusItem = {
  label: string;
  configured: boolean;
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
          throw new Error(
            json.message || "Failed to load Telegram settings",
          );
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
        throw new Error(
          json.message || "Failed to save Telegram settings",
        );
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

  const canTest = enabled && hasBotToken;

  const statusItems: StatusItem[] = [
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
  ];

  if (loading) {
    return (
      <div className="tenant-telegram">
        <div className="tenant-telegram__loading">
          Loading Telegram settings...
        </div>
      </div>
    );
  }

  return (
    <div className="tenant-telegram">
      {/* Page Header */}
      <header className="tenant-telegram__header">
        <div className="tenant-telegram__heading-copy">
          <h1 className="tenant-telegram__title">
            Telegram Settings
          </h1>

          <p className="tenant-telegram__subtitle">
            Manage Telegram bot credentials and notification preferences.
          </p>
        </div>

        <div
          className={`tenant-telegram__status ${
            enabled ? "is-active" : "is-inactive"
          }`}
        >
          <span className="tenant-telegram__status-dot" />
          {enabled ? "ACTIVE" : "INACTIVE"}
        </div>
      </header>

      {/* Integration Toggle */}
      <section className="tenant-telegram__card">
        <div className="tenant-telegram__card-header">
          <div className="tenant-telegram__icon">✈</div>

          <div className="tenant-telegram__card-heading">
            <h2 className="tenant-telegram__card-title">
              Telegram Integration
            </h2>

            <p className="tenant-telegram__card-description">
              Control whether Telegram notifications are active.
            </p>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            aria-label="Enable Telegram Notifications"
            onClick={() => setEnabled(!enabled)}
            className={`tenant-telegram__switch ${
              enabled ? "is-enabled" : ""
            }`}
          >
            <span className="tenant-telegram__switch-thumb" />
          </button>
        </div>

        <div className="tenant-telegram__divider" />

        <div className="tenant-telegram__delivery">
          <div>
            <div className="tenant-telegram__delivery-title">
              Notification delivery
            </div>

            <div className="tenant-telegram__helper">
              {enabled
                ? "Telegram notifications are enabled."
                : "Telegram notifications are currently disabled."}
            </div>
          </div>

          <span
            className={`tenant-telegram__delivery-status ${
              enabled ? "is-active" : "is-inactive"
            }`}
          >
            {enabled ? "Enabled" : "Disabled"}
          </span>
        </div>
      </section>

      {/* Bot Configuration */}
      <section className="tenant-telegram__card">
        <div className="tenant-telegram__card-header">
          <div className="tenant-telegram__icon">⚙</div>

          <div>
            <h2 className="tenant-telegram__card-title">
              Bot Configuration
            </h2>

            <p className="tenant-telegram__card-description">
              Configure your Telegram bot credentials.
            </p>
          </div>
        </div>

        <div className="tenant-telegram__divider" />

        <div className="tenant-telegram__form">
          <div className="tenant-telegram__field">
            <label
              htmlFor="telegram-bot-token"
              className="tenant-telegram__label"
            >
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
              className="tenant-telegram__input"
            />

            <p className="tenant-telegram__helper">
              {hasBotToken
                ? "A token is already configured securely. Leave this field empty to keep the existing token."
                : "Your bot token will be encrypted before being stored."}
            </p>
          </div>

          <div className="tenant-telegram__field">
            <label
              htmlFor="telegram-chat-id"
              className="tenant-telegram__label"
            >
              Chat ID
            </label>

            <input
              id="telegram-chat-id"
              type="text"
              value={chatId}
              onChange={(e) => setChatId(e.target.value)}
              placeholder="Enter Telegram Chat ID"
              className="tenant-telegram__input"
            />

            <p className="tenant-telegram__helper">
              The Telegram chat or group that will receive notifications.
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="tenant-telegram__actions">
          <button
            type="button"
            onClick={saveSettings}
            disabled={saving}
            className="tenant-telegram__button tenant-telegram__button--primary"
          >
            {saving ? "Saving..." : "Save Settings"}
          </button>

          <button
            type="button"
            onClick={sendTestMessage}
            disabled={testing || saving || !canTest}
            className="tenant-telegram__button tenant-telegram__button--test"
          >
            {testing ? "Sending..." : "Send Test Message"}
          </button>
        </div>

        {/* Feedback */}
        {message && (
          <div
            role="status"
            className={`tenant-telegram__message ${
              messageType === "success" ? "is-success" : "is-error"
            }`}
          >
            <span className="tenant-telegram__message-icon">
              {messageType === "success" ? "✓" : "!"}
            </span>

            <span>{message}</span>
          </div>
        )}
      </section>

      {/* Integration Status */}
      <section className="tenant-telegram__card">
        <div className="tenant-telegram__card-header">
          <div className="tenant-telegram__icon">◈</div>

          <div>
            <h2 className="tenant-telegram__card-title">
              Integration Status
            </h2>

            <p className="tenant-telegram__card-description">
              Overview of your current Telegram configuration.
            </p>
          </div>
        </div>

        <div className="tenant-telegram__divider" />

        <div className="tenant-telegram__status-list">
          {statusItems.map((item, index) => (
            <div
              key={item.label}
              className={`tenant-telegram__status-row ${
                index !== statusItems.length - 1 ? "has-divider" : ""
              }`}
            >
              <span className="tenant-telegram__status-label">
                {item.label}
              </span>

              <span
                className={`tenant-telegram__configured ${
                  item.configured ? "is-configured" : "is-unconfigured"
                }`}
              >
                <span className="tenant-telegram__configured-dot" />

                {item.configured ? "Configured" : "Not configured"}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
