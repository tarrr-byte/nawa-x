"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import "./TenantAccountMenu.css";

type TenantProfile = {
  name: string;
  email: string;
};

export default function TenantAccountMenu() {
  const [profile, setProfile] = useState<TenantProfile | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  useEffect(() => {
    async function loadProfile() {
      try {
        const response = await fetch("/api/auth/me", {
          cache: "no-store",
        });

        const result = await response.json();

        if (response.ok && result.success) {
          setProfile(result.data);
        }
      } catch (err) {
        console.error("Unable to load tenant profile:", err);
      }
    }

    loadProfile();
  }, []);

  async function handleLogout() {
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Logout failed.");
      }

      window.location.assign("/login");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Unable to log out.");
    }
  }

  async function handleChangePassword() {
    setError("");
    setSuccess("");

    if (!currentPassword || !newPassword || !confirmPassword) {
      setError("Please complete all password fields.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("New password confirmation does not match.");
      return;
    }

    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }

    setSaving(true);

    try {
      const response = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to change password.");
      }

      setSuccess("Password changed successfully.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");

      window.setTimeout(() => {
        setModalOpen(false);
        setSuccess("");
      }, 1200);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to change password.",
      );
    } finally {
      setSaving(false);
    }
  }

  function openPasswordModal() {
    setMenuOpen(false);
    setError("");
    setSuccess("");
    setModalOpen(true);
  }

  return (
    <>
      <div className="tenant-account">
        <button
          type="button"
          className={`tenant-account-trigger ${menuOpen ? "is-open" : ""}`}
          onClick={() => setMenuOpen((value) => !value)}
          aria-expanded={menuOpen}
        >
          <span className="tenant-profile-icon">
            <svg viewBox="0 0 24 24" fill="none">
              <circle
                cx="12"
                cy="8"
                r="3.5"
                stroke="currentColor"
                strokeWidth="1.7"
              />
              <path
                d="M5 20c.7-3.5 3.3-5.5 7-5.5s6.3 2 7 5.5"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
              />
            </svg>
          </span>

          <span className="tenant-account-info">
            <strong>{profile?.name || "Loading..."}</strong>
            <span>Workspace account</span>
          </span>

          <svg
            className={`tenant-chevron ${menuOpen ? "rotated" : ""}`}
            viewBox="0 0 24 24"
            fill="none"
          >
            <path
              d="m7 10 5 5 5-5"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>

        {menuOpen && (
          <>
            <button
              type="button"
              className="tenant-menu-backdrop"
              onClick={() => setMenuOpen(false)}
              aria-label="Close account menu"
            />

            <div className="tenant-dropdown">
              <div className="tenant-dropdown-profile">
                <span className="tenant-dropdown-icon">
                  <svg viewBox="0 0 24 24" fill="none">
                    <circle
                      cx="12"
                      cy="8"
                      r="3.5"
                      stroke="currentColor"
                      strokeWidth="1.7"
                    />
                    <path
                      d="M5 20c.7-3.5 3.3-5.5 7-5.5s6.3 2 7 5.5"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>

                <div>
                  <strong>{profile?.name || "Tenant"}</strong>
                  <span>{profile?.email || "Workspace account"}</span>
                </div>
              </div>

              <div className="tenant-dropdown-divider" />

              <button
                type="button"
                className="tenant-dropdown-item"
                onClick={openPasswordModal}
              >
                <span className="tenant-item-icon">
                  <svg viewBox="0 0 24 24" fill="none">
                    <rect
                      x="4"
                      y="10"
                      width="16"
                      height="11"
                      rx="2.5"
                      stroke="currentColor"
                      strokeWidth="1.7"
                    />
                    <path
                      d="M8 10V7a4 4 0 0 1 8 0v3"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>

                <span className="tenant-item-content">
                  <strong>Change Password</strong>
                  <small>Update your account security</small>
                </span>

                <svg
                  className="tenant-item-arrow"
                  viewBox="0 0 24 24"
                  fill="none"
                >
                  <path
                    d="m9 18 6-6-6-6"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>

              <div className="tenant-dropdown-divider" />

              <button
                type="button"
                className="tenant-dropdown-item tenant-logout"
                onClick={handleLogout}
              >
                <span className="tenant-item-icon">
                  <svg viewBox="0 0 24 24" fill="none">
                    <path
                      d="M10 17l5-5-5-5M15 12H3"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M12 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>

                <span className="tenant-item-content">
                  <strong>Log Out</strong>
                  <small>Sign out of your account</small>
                </span>
              </button>
            </div>
          </>
        )}
      </div>

      {modalOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="password-modal-overlay"
            onClick={() => {
              if (!saving) setModalOpen(false);
            }}
          >
            <div
              className="password-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="change-password-title"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="password-modal-header">
                <button
                  type="button"
                  className="password-modal-close"
                  onClick={() => {
                    if (!saving) setModalOpen(false);
                  }}
                  disabled={saving}
                  aria-label="Close modal"
                >
                  ×
                </button>

                <h2 id="change-password-title">Change Password</h2>
                <p>
                  Keep your account secure by updating your password regularly.
                </p>
              </div>

              <div className="password-modal-body">
                <PasswordField
                  label="Current Password"
                  value={currentPassword}
                  onChange={setCurrentPassword}
                  visible={showCurrent}
                  onToggle={() => setShowCurrent((value) => !value)}
                  disabled={saving}
                  autoComplete="current-password"
                />

                <div className="password-field-separator" />

                <PasswordField
                  label="New Password"
                  value={newPassword}
                  onChange={setNewPassword}
                  visible={showNew}
                  onToggle={() => setShowNew((value) => !value)}
                  disabled={saving}
                  autoComplete="new-password"
                />

                <PasswordField
                  label="Confirm New Password"
                  value={confirmPassword}
                  onChange={setConfirmPassword}
                  visible={showConfirm}
                  onToggle={() => setShowConfirm((value) => !value)}
                  disabled={saving}
                  autoComplete="new-password"
                />

                <div className="password-requirement">
                  <span className="requirement-dot" />
                  Password must contain at least 8 characters.
                </div>

                {error && (
                  <div className="password-message password-error">
                    <span>!</span>
                    {error}
                  </div>
                )}

                {success && (
                  <div className="password-message password-success">
                    <span>✓</span>
                    {success}
                  </div>
                )}
              </div>

              <div className="password-modal-footer">
                <button
                  type="button"
                  className="password-cancel-button"
                  onClick={() => setModalOpen(false)}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  className="password-save-button"
                  onClick={handleChangePassword}
                  disabled={saving}
                >
                  {saving ? (
                    <>
                      <span className="password-spinner" />
                      Saving...
                    </>
                  ) : (
                    <>
                      Save Password
                      <svg viewBox="0 0 24 24" fill="none">
                        <path
                          d="M5 12h14m-6-6 6 6-6 6"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

function PasswordField({
  label,
  value,
  onChange,
  visible,
  onToggle,
  disabled,
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  visible: boolean;
  onToggle: () => void;
  disabled: boolean;
  autoComplete: string;
}) {
  return (
    <div className="password-field">
      <label>{label}</label>

      <div className="password-input-wrap">
        <input
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Enter password"
          disabled={disabled}
        />

        <button
          type="button"
          className="password-eye"
          onClick={onToggle}
          aria-label={visible ? "Hide password" : "Show password"}
        >
          {visible ? (
            <svg viewBox="0 0 24 24" fill="none">
              <path
                d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
              />
              <path
                d="M9.9 5.2A10.8 10.8 0 0 1 12 5c5.2 0 8.5 5.2 9 7-.2.7-.8 1.7-1.7 2.7M6.2 6.2C3.8 7.7 2.4 10.4 3 12c.5 1.8 3.8 7 9 7 1.4 0 2.7-.4 3.8-1"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
              />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" fill="none">
              <path
                d="M3 12s3.3-7 9-7 9 7 9 7-3.3 7-9 7-9-7-9-7Z"
                stroke="currentColor"
                strokeWidth="1.7"
              />
              <circle
                cx="12"
                cy="12"
                r="3"
                stroke="currentColor"
                strokeWidth="1.7"
              />
            </svg>
          )}
        </button>
      </div>
    </div>
  );
}
