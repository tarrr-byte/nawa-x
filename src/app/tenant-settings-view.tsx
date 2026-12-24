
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

  if (loading) {
    return (
      <div className="settings-loading">
        <span className="settings-spinner" />
        Loading settings...
      </div>
    );
  }

  return (
    <div className="settings-page">
      <style jsx>{`
        .settings-page {
          display: flex;
          flex-direction: column;
          gap: 26px;
          max-width: 1100px;
          animation: settingsEnter 0.35s ease both;
        }

        @keyframes settingsEnter {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .settings-loading {
          min-height: 220px;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
          color: #64748b;
          font-size: 13px;
        }

        .settings-spinner {
          width: 17px;
          height: 17px;
          border: 2px solid #dbeafe;
          border-top-color: #2563eb;
          border-radius: 50%;
          animation: spin 0.7s linear infinite;
        }

        @keyframes spin {
          to { transform: rotate(360deg); }
        }

        .settings-header {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
        }

        .settings-title {
          margin: 7px 0 0;
          color: #17243b;
          font-size: 27px;
          font-weight: 750;
          letter-spacing: -0.8px;
        }

        .settings-description {
          margin-top: 7px;
          color: #8490a3;
          font-size: 13px;
        }

        .settings-card {
          overflow: hidden;
          background: #fff;
          border: 1px solid #e8edf5;
          border-radius: 15px;
          box-shadow: 0 5px 20px rgba(25, 42, 70, 0.035);
        }

        .card-heading {
          display: flex;
          align-items: center;
          gap: 13px;
          padding: 21px 23px;
          border-bottom: 1px solid #edf1f6;
        }

        .heading-icon {
          width: 40px;
          height: 40px;
          display: grid;
          place-items: center;
          flex-shrink: 0;
          border-radius: 11px;
          background: #eff5ff;
          color: #3975df;
          font-size: 19px;
        }

        .card-title {
          margin: 0;
          color: #202d42;
          font-size: 14px;
          font-weight: 750;
        }

        .card-subtitle {
          margin-top: 5px;
          color: #8994a6;
          font-size: 11px;
        }

        .card-body {
          padding: 23px;
        }

        .status-box {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          padding: 17px 18px;
          border: 1px solid #e9eef5;
          border-radius: 11px;
          background: #fafbfd;
        }

        .field-title {
          color: #344258;
          font-size: 12px;
          font-weight: 700;
        }

        .field-description {
          margin-top: 5px;
          color: #8b96a8;
          font-size: 11px;
          line-height: 1.6;
        }

        .toggle-control {
          display: flex;
          align-items: center;
          gap: 10px;
          cursor: pointer;
          flex-shrink: 0;
        }

        .toggle-track {
          position: relative;
          width: 42px;
          height: 23px;
          border-radius: 20px;
          background: #cbd5e1;
          transition: background 0.2s ease;
        }

        .toggle-track.active {
          background: #3478ed;
        }

        .toggle-knob {
          position: absolute;
          top: 3px;
          left: 3px;
          width: 17px;
          height: 17px;
          border-radius: 50%;
          background: white;
          box-shadow: 0 1px 3px #0002;
          transition: transform 0.2s ease;
        }

        .toggle-track.active .toggle-knob {
          transform: translateX(19px);
        }

        .toggle-label {
          color: #526176;
          font-size: 11px;
          font-weight: 750;
          min-width: 23px;
        }

        .interval-field {
          margin-top: 25px;
          max-width: 430px;
        }

        .interval-input {
          width: 100%;
          height: 43px;
          margin-top: 9px;
          padding: 0 13px;
          border: 1px solid #e1e7f0;
          border-radius: 9px;
          outline: none;
          background: #fff;
          color: #243249;
          font-size: 13px;
          transition: border-color 0.2s, box-shadow 0.2s;
        }

        .interval-input:focus {
          border-color: #6b9cf0;
          box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
        }

        .input-hint {
          margin-top: 8px;
          color: #929daf;
          font-size: 10px;
        }

        .settings-actions {
          display: flex;
          align-items: center;
          gap: 12px;
          margin-top: 24px;
        }

        .save-button {
          height: 40px;
          padding: 0 19px;
          border: 0;
          border-radius: 9px;
          background: linear-gradient(135deg, #3478ed, #2563d9);
          color: white;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
          box-shadow: 0 4px 10px rgba(37, 99, 217, 0.17);
          transition: transform 0.2s, box-shadow 0.2s;
        }

        .save-button:hover:not(:disabled) {
          transform: translateY(-1px);
          box-shadow: 0 6px 14px rgba(37, 99, 217, 0.24);
        }

        .save-button:disabled {
          cursor: not-allowed;
          opacity: 0.65;
        }

        .message {
          margin-top: 17px;
          padding: 12px 14px;
          border-radius: 9px;
          font-size: 11px;
          line-height: 1.6;
        }

        .message.success {
          color: #16764b;
          background: #edfaf3;
          border: 1px solid #d4f2e1;
        }

        .message.error {
          color: #b42332;
          background: #fff1f1;
          border: 1px solid #f8dada;
        }

        .info-list {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 12px;
        }

        .info-item {
          display: flex;
          align-items: flex-start;
          gap: 11px;
          padding: 15px;
          border: 1px solid #edf1f6;
          border-radius: 10px;
          background: #fcfdff;
        }

        .info-number {
          width: 25px;
          height: 25px;
          display: grid;
          place-items: center;
          flex-shrink: 0;
          border-radius: 8px;
          background: #eff5ff;
          color: #3975df;
          font-size: 10px;
          font-weight: 800;
        }

        .info-text {
          color: #66748a;
          font-size: 11px;
          line-height: 1.65;
        }

        @media (max-width: 700px) {
          .info-list { grid-template-columns: 1fr; }
          .card-body { padding: 17px; }
          .card-heading { padding: 17px; }
          .settings-title { font-size: 23px; }
        }
      `}</style>

      <header className="settings-header">
        <div>
          
          <h1 className="settings-title">Settings</h1>
          <p className="settings-description">
            Manage your tenant automation preferences.
          </p>
        </div>
      </header>

      <section className="settings-card">
        <div className="card-heading">
          <div className="heading-icon">⚙</div>
          <div>
            <h2 className="card-title">Nawala Automation</h2>
            <p className="card-subtitle">
              Configure automatic monitoring for your registered domains.
            </p>
          </div>
        </div>

        <div className="card-body">
          <div className="status-box">
            <div>
              <div className="field-title">Automation Status</div>
              <p className="field-description">
                {settings.enabled
                  ? "Automatic domain checking is currently enabled."
                  : "Automatic domain checking is currently disabled."}
              </p>
            </div>

            <label className="toggle-control">
              <input
                type="checkbox"
                checked={settings.enabled}
                onChange={(event) =>
                  setSettings((current) => ({
                    ...current,
                    enabled: event.target.checked,
                  }))
                }
                style={{
                  position: "absolute",
                  opacity: 0,
                  width: 1,
                  height: 1,
                }}
              />
              <span className={`toggle-track ${settings.enabled ? "active" : ""}`}>
                <span className="toggle-knob" />
              </span>
              <span className="toggle-label">
                {settings.enabled ? "ON" : "OFF"}
              </span>
            </label>
          </div>

          <div className="interval-field">
            <label className="field-title" htmlFor="checking-interval">
              Checking Interval
            </label>
            <input
              id="checking-interval"
              className="interval-input"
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
            />
            <p className="input-hint">
              Minimum 5 minutes · Maximum 1,440 minutes (24 hours).
            </p>
          </div>

          <div className="settings-actions">
            <button
              className="save-button"
              onClick={saveSettings}
              disabled={saving}
            >
              {saving ? "Saving..." : "Save Settings"}
            </button>
          </div>

          {message && (
            <div className={`message ${messageType}`}>
              {message}
            </div>
          )}
        </div>
      </section>

      <section className="settings-card">
        <div className="card-heading">
          <div className="heading-icon">ⓘ</div>
          <div>
            <h2 className="card-title">Automation Information</h2>
            <p className="card-subtitle">
              Important details about how Nawala automation works.
            </p>
          </div>
        </div>

        <div className="card-body">
          <div className="info-list">
            <div className="info-item">
              <span className="info-number">01</span>
              <p className="info-text">
                Automation settings are independent for each tenant.
              </p>
            </div>
            <div className="info-item">
              <span className="info-number">02</span>
              <p className="info-text">
                Enabling automation schedules an immediate check.
              </p>
            </div>
            <div className="info-item">
              <span className="info-number">03</span>
              <p className="info-text">
                The worker processes eligible domains automatically.
              </p>
            </div>
            <div className="info-item">
              <span className="info-number">04</span>
              <p className="info-text">
                Disabling automation prevents the next scheduled run.
              </p>
            </div>
            <div className="info-item">
              <span className="info-number">05</span>
              <p className="info-text">
                Each tenant has its own checking interval.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
