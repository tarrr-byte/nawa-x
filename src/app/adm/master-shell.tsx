
"use client";

import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";

export default function MasterShell({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [mobileMenu, setMobileMenu] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    if (loggingOut) return;

    setLoggingOut(true);

    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
      });
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Logout failed.");
      }

      window.location.assign("/adm");
    } catch (error) {
      alert(error instanceof Error ? error.message : "Unable to logout.");
      setLoggingOut(false);
    }
  }

  const navigation = [
    { label: "Dashboard", href: "/adm/dashboard", icon: "▦" },
    { label: "Users", href: "/adm/tenants", icon: "♙" },
    {
      label: "Platform Settings",
      href: "/adm/platform-settings",
      icon: "⚙",
    },
  ];

  return (
    <div className="app-shell">
      {mobileMenu && (
        <button
          type="button"
          className="mobile-overlay"
          onClick={() => setMobileMenu(false)}
          aria-label="Close menu"
        />
      )}

      <aside className={`sidebar ${mobileMenu ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark">N</div>
          <div>
            <div className="brand-name">NAWA-X</div>
          </div>
          <button
            type="button"
            className="mobile-close"
            onClick={() => setMobileMenu(false)}
            aria-label="Close sidebar"
          >
            ×
          </button>
        </div>


        <nav className="nav-list">
          {navigation.map((item) => {
            const active = pathname === item.href;

            return (
              <a
                key={item.href}
                href={item.href}
                className={`nav-item ${active ? "nav-active" : ""}`}
                onClick={() => setMobileMenu(false)}
              >
                <span>{item.icon}</span>
                {item.label}
              </a>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-system">
            <span className="system-indicator" />
            <div>
              <div className="system-title">Master Administration</div>
              <div className="system-subtitle">Platform control access</div>
            </div>
          </div>

          <button
            type="button"
            className="nav-item"
            style={{ marginTop: 12, color: "#f28b86" }}
            onClick={handleLogout}
            disabled={loggingOut}
          >
            <span>↪</span>
            {loggingOut ? "Logging out..." : "Logout"}
          </button>

          <div className="sidebar-version">
            <span>NAWA-X PLATFORM</span>
            <span>MASTER</span>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-button"
              onClick={() => setMobileMenu(true)}
              aria-label="Open menu"
            >
              ☰
            </button>
            <div className="breadcrumb">
              Master Panel <span>/</span>
              <strong>
                {navigation.find((item) => item.href === pathname)?.label ??
                  "Master"}
              </strong>
            </div>
          </div>

          <div className="topbar-right">
            <div className="topbar-date">Platform Owner</div>
            <div className="avatar">M</div>
          </div>
        </header>

        {children}
      </main>
    </div>
  );
}
