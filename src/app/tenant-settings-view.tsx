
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
  const [messageType, setMessageType] = useState<"success" | "error">(
    "success",
  );

  useEffect(() => {
    async function loadSettings() {
      try {
        const response = await fetch("/api/nawala-settings", {
          cache: "no-store",
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || "Failed to load Nawala settings",
          );
        }

        setSettings(result.data);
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
        throw new Error(
          result.message || "Failed to save Nawala settings",
        );
      }

      setSettings(result.data);
      setMessage("Nawala settings saved successfully.");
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

  if (loading) {
    return (
      <div className="tenant-settings">
        <div className="tenant-settings__loading">
          <span className="tenant-settings__spinner" />
          Loading settings...
        </div>
      </div>
    );
  }

  return (
    <div className="tenant-settings">
      {/* Page Header */}
      <header className="tenant-settings__header">
        <div className="tenant-settings__heading-copy">
          <h1 className="tenant-settings__title">Settings</h1>

          <p className="tenant-settings__description">
            Manage your tenant automation preferences.
          </p>
        </div>
      </header>

      {/* Nawala Automation */}
      <section className="tenant-settings__card">
        <div className="tenant-settings__card-heading">
          <div className="tenant-settings__heading-icon">⚙</div>

          <div className="tenant-settings__heading-content">
            <h2 className="tenant-settings__card-title">
              Nawala Automation
            </h2>

            <p className="tenant-settings__card-subtitle">
              Configure automatic monitoring for your registered domains.
            </p>
          </div>
        </div>

        <div className="tenant-settings__card-body">
          {/* Automation Status */}
          <div className="tenant-settings__status-box">
            <div className="tenant-settings__status-content">
              <div className="tenant-settings__field-title">
                Automation Status
              </div>

              <p className="tenant-settings__field-description">
                {settings.enabled
                  ? "Automatic domain checking is currently enabled."
                  : "Automatic domain checking is currently disabled."}
              </p>
            </div>

            <label className="tenant-settings__toggle-control">
              <input
                type="checkbox"
                checked={settings.enabled}
                onChange={(event) =>
                  setSettings((current) => ({
                    ...current,
                    enabled: event.target.checked,
                  }))
                }
                className="tenant-settings__toggle-input"
                aria-label="Enable Nawala Automation"
              />

              <span
                className={`tenant-settings__toggle-track ${
                  settings.enabled ? "is-active" : ""
                }`}
              >
                <span className="tenant-settings__toggle-knob" />
              </span>

              <span className="tenant-settings__toggle-label">
                {settings.enabled ? "ON" : "OFF"}
              </span>
            </label>
          </div>

          {/* Checking Interval */}
          <div className="tenant-settings__interval-field">
            <label
              className="tenant-settings__field-title"
              htmlFor="checking-interval"
            >
              Checking Interval
            </label>

            <input
              id="checking-interval"
              className="tenant-settings__interval-input"
              type="number"
              min={5}
              max={1440}
              step={1}
              value={settings.intervalMinutes}
              onChange={(event) =>
                setSettings((current) => ({
                  ...current,
                  intervalMinutes:
                    event.target.value === ""
                      ? 0
                      : Number(event.target.value),
                }))
              }
            />

            <p className="tenant-settings__input-hint">
              Minimum 5 minutes · Maximum 1,440 minutes (24 hours).
            </p>
          </div>

          {/* Save Button */}
          <div className="tenant-settings__actions">
            <button
              type="button"
              className="tenant-settings__save-button"
              onClick={saveSettings}
              disabled={saving}
            >
              {saving ? "Saving..." : "Save Settings"}
            </button>
          </div>

          {/* Feedback */}
          {message && (
            <div
              role="status"
              className={`tenant-settings__message ${
                messageType === "success" ? "is-success" : "is-error"
              }`}
            >
              {message}
            </div>
          )}
        </div>
      </section>

      {/* Automation Information */}
      <section className="tenant-settings__card">
        <div className="tenant-settings__card-heading">
          <div className="tenant-settings__heading-icon">
            ⓘ
          </div>

          <div className="tenant-settings__heading-content">
            <h2 className="tenant-settings__card-title">
              Automation Information
            </h2>

            <p className="tenant-settings__card-subtitle">
              Important details about how Nawala automation works.
            </p>
          </div>
        </div>

        <div className="tenant-settings__card-body">
          <div className="tenant-settings__info-list">
            <div className="tenant-settings__info-item">
              <span className="tenant-settings__info-number">01</span>
              <p className="tenant-settings__info-text">
                Automation settings are independent for each tenant.
              </p>
            </div>

            <div className="tenant-settings__info-item">
              <span className="tenant-settings__info-number">02</span>
              <p className="tenant-settings__info-text">
                Enabling automation schedules an immediate check.
              </p>
            </div>

            <div className="tenant-settings__info-item">
              <span className="tenant-settings__info-number">03</span>
              <p className="tenant-settings__info-text">
                The worker processes eligible domains automatically.
              </p>
            </div>

            <div className="tenant-settings__info-item">
              <span className="tenant-settings__info-number">04</span>
              <p className="tenant-settings__info-text">
                Disabling automation prevents the next scheduled run.
              </p>
            </div>

            <div className="tenant-settings__info-item">
              <span className="tenant-settings__info-number">05</span>
              <p className="tenant-settings__info-text">
                Each tenant has its own checking interval.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
