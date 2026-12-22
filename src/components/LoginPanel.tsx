
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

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

  const isEmail = loginFieldName === "email";
  const fieldLabel = isEmail ? "Email" : "Username";
  const fieldId = loginFieldName;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;

    setError("");
    setLoading(true);

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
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

      router.push(redirectTo);
      router.refresh();
    } catch {
      setError("Unable to connect to the server.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      <div className="login-container">
        <form onSubmit={handleSubmit} className="login-form">
          <div className="login-heading">
            <h1>{title}</h1>
            <p>{description}</p>
          </div>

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
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? "Hide password" : "Show password"}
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
            <div className="login-error" role="alert">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="submit-button"
          >
            {loading ? "Signing in..." : "Sign in →"}
          </button>
        </form>

        <footer className="login-footer">
          © 2026 <strong>Nawa-X</strong> · Secure Access
        </footer>
      </div>

      <style jsx>{`
        .login-page {
          min-height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 32px 24px;
          box-sizing: border-box;
          background: #0b0d18;
          color: #f8fafc;
          font-family: Arial, Helvetica, sans-serif;
        }

        .login-container {
          width: 100%;
          max-width: 390px;
          animation: appear 0.55s ease-out both;
        }

        .login-heading {
          margin-bottom: 36px;
        }

        .login-heading h1 {
          margin: 0;
          font-size: 26px;
          font-weight: 700;
          letter-spacing: -0.7px;
        }

        .login-heading p {
          margin: 8px 0 0;
          color: #8994aa;
          font-size: 13px;
        }

        .field-group {
          margin-bottom: 20px;
        }

        .field-group label {
          display: block;
          margin-bottom: 9px;
          color: #a5aec2;
          font-size: 12px;
        }

        .input-wrapper {
          height: 46px;
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 0 14px;
          border: 1px solid #303647;
          border-radius: 11px;
          background: #080a12;
          transition: border-color 0.2s, box-shadow 0.2s;
        }

        .input-wrapper:focus-within {
          border-color: #60a5fa;
          box-shadow: 0 0 0 3px rgba(96, 165, 250, 0.13);
        }

        .input-wrapper > svg,
        .password-toggle svg {
          width: 17px;
          height: 17px;
          flex-shrink: 0;
          fill: none;
          stroke: #71809a;
          stroke-width: 1.6;
          stroke-linecap: round;
          stroke-linejoin: round;
        }

        .input-wrapper input {
          width: 100%;
          min-width: 0;
          border: none;
          outline: none;
          background: transparent;
          color: #f8fafc;
          font-size: 13px;
        }

        .input-wrapper input::placeholder {
          color: #586176;
        }

        .password-label {
          display: flex;
          align-items: center;
          justify-content: space-between;
        }

        .password-toggle {
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 3px;
          border: none;
          background: transparent;
          cursor: pointer;
        }

        .password-toggle:hover svg {
          stroke: #60a5fa;
        }

        .submit-button {
          width: 100%;
          height: 46px;
          margin-top: 4px;
          border: none;
          border-radius: 10px;
          background: #60a5fa;
          color: #071426;
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
          transition: background 0.2s, transform 0.2s;
        }

        .submit-button:hover:not(:disabled) {
          background: #7db5ff;
          transform: translateY(-1px);
        }

        .submit-button:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .login-error {
          margin: 0 0 16px;
          padding: 11px 13px;
          border: 1px solid rgba(248, 113, 113, 0.2);
          border-radius: 9px;
          background: rgba(127, 29, 29, 0.2);
          color: #fca5a5;
          font-size: 12px;
        }

        .login-footer {
          margin-top: 30px;
          padding-top: 22px;
          border-top: 1px solid #252a38;
          color: #626d83;
          text-align: center;
          font-size: 11px;
        }

        .login-footer strong {
          color: #9ba8c0;
          font-weight: 500;
        }

        @keyframes appear {
          from {
            opacity: 0;
            transform: translateY(12px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .login-container {
            animation: none;
          }
        }
      `}</style>
    </main>
  );
}
