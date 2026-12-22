
"use client";

import { useEffect, useState } from "react";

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
      alert(
        err instanceof Error ? err.message : "Unable to log out."
      );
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
        err instanceof Error ? err.message : "Unable to change password."
      );
    } finally {
      setSaving(false);
    }
  }

  const initial = profile?.name?.trim().charAt(0).toUpperCase() || "U";

  return (
    <div style={{ position: "relative" }}>
      <button
        type="button"
        onClick={() => setMenuOpen((value) => !value)}
        aria-expanded={menuOpen}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          padding: "4px 8px",
          border: "1px solid transparent",
          borderRadius: 10,
          background: menuOpen ? "#f4f6fb" : "transparent",
          cursor: "pointer",
          color: "#27334a",
          textAlign: "left",
        }}
      >
        <span
          className="avatar"
          style={{ flexShrink: 0 }}
        >
          {initial}
        </span>
        <span style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
          <strong
            style={{
              fontSize: 12,
              maxWidth: 145,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {profile?.name || "Loading..."}
          </strong>
          <span style={{ color: "#8994a7", fontSize: 10 }}>
          </span>
        </span>
        <span style={{ color: "#8994a7", fontSize: 11 }}>⌄</span>
      </button>

      {menuOpen && (
        <>
          <button
            type="button"
            aria-label="Close account menu"
            onClick={() => setMenuOpen(false)}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 20,
              border: 0,
              background: "transparent",
              cursor: "default",
            }}
          />
          <div
            style={{
              position: "absolute",
              top: "calc(100% + 9px)",
              right: 0,
              zIndex: 21,
              width: 230,
              padding: 8,
              border: "1px solid #e5e9f0",
              borderRadius: 12,
              background: "#fff",
              boxShadow: "0 12px 35px rgba(25, 40, 70, .14)",
            }}
          >
            <div style={{ padding: "10px 11px", borderBottom: "1px solid #edf0f5" }}>
              <strong style={{ display: "block", fontSize: 12, color: "#27334a" }}>
                {profile?.name || "Tenant"}
              </strong>
            </div>

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setError("");
                setSuccess("");
                setModalOpen(true);
              }}
              style={menuItemStyle}
            >
              Change Password
            </button>

            <button
              type="button"
              onClick={handleLogout}
              style={{ ...menuItemStyle, color: "#d04444" }}
            >
             Log Out
            </button>
          </div>
        </>
      )}

      {modalOpen && (
        <div
          onClick={() => {
            if (!saving) setModalOpen(false);
          }}
          style={overlayStyle}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="change-password-title"
            onClick={(event) => event.stopPropagation()}
            style={modalStyle}
          >
            <div style={{ marginBottom: 22 }}>
              <h2 id="change-password-title" style={{ margin: 0, fontSize: 19, color: "#27334a" }}>
                Change Password
              </h2>
              <p style={{ margin: "7px 0 0", color: "#8994a7", fontSize: 12 }}>
                Update your account password.
              </p>
            </div>

            <div style={fieldGroupStyle}>
              <label style={labelStyle}>Current Password</label>
              <input
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                style={inputStyle}
                disabled={saving}
              />
            </div>

            <div style={fieldGroupStyle}>
              <label style={labelStyle}>New Password</label>
              <input
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                style={inputStyle}
                disabled={saving}
              />
            </div>

            <div style={fieldGroupStyle}>
              <label style={labelStyle}>Confirm New Password</label>
              <input
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                style={inputStyle}
                disabled={saving}
              />
            </div>

            {error && (
              <p style={{ color: "#d04444", fontSize: 12 }}>{error}</p>
            )}

            {success && (
              <p style={{ color: "#168653", fontSize: 12 }}>{success}</p>
            )}

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 9, marginTop: 22 }}>
              <button
                type="button"
                className="button-secondary"
                onClick={() => setModalOpen(false)}
                disabled={saving}
              >
                Cancel
              </button>
              <button
                type="button"
                className="button-primary"
                onClick={handleChangePassword}
                disabled={saving}
              >
                {saving ? "Saving..." : "Save Password"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const menuItemStyle: React.CSSProperties = {
  display: "block",
  width: "100%",
  padding: "11px",
  border: 0,
  borderRadius: 7,
  background: "transparent",
  color: "#39465c",
  textAlign: "left",
  fontSize: 12,
  cursor: "pointer",
};

const overlayStyle: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  zIndex: 100,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 18,
  background: "rgba(15, 23, 42, .45)",
};

const modalStyle: React.CSSProperties = {
  width: "100%",
  maxWidth: 420,
  padding: 26,
  borderRadius: 14,
  background: "#fff",
  boxShadow: "0 20px 60px rgba(0, 0, 0, .18)",
};

const fieldGroupStyle: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 7,
  marginBottom: 15,
};

const labelStyle: React.CSSProperties = {
  color: "#536078",
  fontSize: 12,
  fontWeight: 600,
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  height: 42,
  padding: "0 12px",
  border: "1px solid #dce2ec",
  borderRadius: 8,
  outline: "none",
  color: "#27334a",
  background: "#fff",
  fontSize: 13,
};
