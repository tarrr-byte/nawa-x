"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import "./LoginPanel.css";

type LoginPanelProps = {
  title: string;
  description: string;
  endpoint: string;
  redirectTo: string;
  usernamePlaceholder: string;
  loginFieldName?: "username" | "email";
};

export default function LoginPanel({
  title,
  description,
  endpoint,
  redirectTo,
  usernamePlaceholder,
  loginFieldName = "username",
}: LoginPanelProps) {
  const router = useRouter();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showForgotNotice, setShowForgotNotice] = useState(false);

  const isEmail = loginFieldName === "email";
  const fieldLabel = isEmail ? "Email address" : "Username";
  const fieldId = loginFieldName;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (loading) return;

    setError("");
    setLoading(true);

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          [loginFieldName]: identifier.trim(),
          password,
        }),
      });

      const data = await response.json();

      if (!response.ok || data.success === false) {
        setError(data.message || "Login failed.");
        return;
      }

      window.location.assign(redirectTo);
    } catch {
      setError("Unable to connect to the server.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      <div className="login-glow login-glow-one" aria-hidden="true" />
      <div className="login-glow login-glow-two" aria-hidden="true" />

      <div className="login-container">
        <section className="login-card">
          <div className="login-heading">
            <h1>{title}</h1>
            <p>{description}</p>
          </div>

          <div className="login-divider" />

          <form onSubmit={handleSubmit} className="login-form">
            <div className="field-group">
              <label htmlFor={fieldId}>{fieldLabel}</label>

              <div className="input-wrapper">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <circle cx="12" cy="10" r="2.5" />
                  <path d="M7.5 17c.8-2 2.3-3 4.5-3s3.7 1 4.5 3" />
                </svg>

                <input
                  id={fieldId}
                  type={isEmail ? "email" : "text"}
                  autoComplete={isEmail ? "email" : "username"}
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder={usernamePlaceholder}
                  required
                  disabled={loading}
                />
              </div>
            </div>

            <div className="field-group">
              <div className="password-label">
                <label htmlFor="password">Password</label>

                {loginFieldName === "email" && (
                  <button
                    type="button"
                    className="forgot-password"
                    onClick={() => setShowForgotNotice(true)}
                  >
                    Forgot password?
                  </button>
                )}
              </div>

              <div className="input-wrapper">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="5" y="10" width="14" height="11" rx="2" />
                  <path d="M8 10V7a4 4 0 0 1 8 0v3" />
                  <path d="M12 14v3" />
                </svg>

                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                  disabled={loading}
                />

                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((current) => !current)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  disabled={loading}
                >
                  {showPassword ? (
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8" />
                      <path d="M9.9 5.2A11 11 0 0 1 12 5c5 0 8.5 4.5 9 7-.2 1.1-1 2.3-2.2 3.5M6.2 6.2C3.8 7.8 2.2 10 2 12c.5 2.5 4 7 10 7 1.2 0 2.3-.2 3.3-.6" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div className="login-error" role="alert" aria-live="polite">
                <span className="error-icon">!</span>
                {error}
              </div>
            )}

            <button type="submit" disabled={loading} className="submit-button">
              <span>{loading ? "Signing in..." : "Sign in"}</span>
              {!loading && <span className="button-arrow">→</span>}
              {loading && <span className="login-spinner" />}
            </button>

            <div className="login-divider login-divider-bottom" />
          </form>
        </section>

        <footer className="login-footer">
          © 2026 <strong>NAWA-X</strong> · All rights reserved
        </footer>
      </div>

      {showForgotNotice && (
        <div
          className="forgot-modal-overlay"
          onClick={() => setShowForgotNotice(false)}
        >
          <div
            className="forgot-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="forgot-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="forgot-modal-icon">!</div>

            <h2 id="forgot-modal-title">Forgot Password?</h2>

            <p>
              This feature is currently under development. Please contact your
              administrator for assistance.
            </p>

            <button type="button" onClick={() => setShowForgotNotice(false)}>
              Got it
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
