"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import "./master.css";
import { useEffect, useState, useRef, type ReactNode } from "react";

const navigation = [
  {
    label: "Dashboard",
    href: "/adm/dashboard",
    icon: "grid",
  },
  {
    label: "Users",
    href: "/adm/tenants",
    icon: "users",
  },
  {
  label: "Nawala History",
  href: "/adm/nawala-history",
  icon: "history",
  },
  {
    label: "Platform Settings",
    href: "/adm/platform-settings",
    icon: "settings",
  },
  {
    label: "Monitoring Snapshot",
    href: "/adm/monitoring-snapshot",
    icon: "database",
  },
];

function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const paths: Record<string, ReactNode> = {
    grid: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
      </>
    ),
    users: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
      </>
    ),
    history: (
       <>
         <path d="M3 12a9 9 0 1 0 2.6-6.4L3 8" />
         <path d="M3 3v5h5" />
         <path d="M12 7v5l3 2" />
       </>
     ),
    settings: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.5.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.5-.9l-1.7.6-1.4-2.4 1.4-1.1a7 7 0 0 1 0-1.8l-1.4-1.1 1.4-2.4 1.7.6a8 8 0 0 1 1.5-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.5.9l1.7-.6 1.4 2.4-1.4 1.1a7 7 0 0 1 0 1.8Z" />
      </>
    ),
    database: (
      <>
        <ellipse cx="12" cy="5" rx="9" ry="3" />
        <path d="M3 5v14c0 1.66 4.03 3 9 3s9-1.34 9-3V5" />
        <path d="M3 12c0 1.66 4.03 3 9 3s9-1.34 9-3" />
      </>
    ),
    logout: (
      <>
        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
        <path d="M16 17l5-5-5-5M21 12H9" />
      </>
    ),
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name] || paths.grid}
    </svg>
  );
}

export default function MasterShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  const [mobileMenu, setMobileMenu] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [currentDate, setCurrentDate] = useState("");
  const sidebarRef = useRef<HTMLElement | null>(null);

  const [indicator, setIndicator] = useState({
    top: 0,
    height: 46,
    visible: false,
  });

  useEffect(() => {
    setCurrentDate(
      new Date().toLocaleDateString(undefined, {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }),
    );
  }, []);

  useEffect(() => {
    const updateIndicator = () => {
      const sidebar = sidebarRef.current;

      const activeLink = sidebar?.querySelector<HTMLElement>(
        '[data-master-nav][aria-current="page"]',
      );

      if (!sidebar || !activeLink) return;

      const sidebarRect = sidebar.getBoundingClientRect();
      const linkRect = activeLink.getBoundingClientRect();

      setIndicator({
        top: linkRect.top - sidebarRect.top + sidebar.scrollTop,
        height: linkRect.height,
        visible: true,
      });
    };

    const frame = window.requestAnimationFrame(updateIndicator);

    window.addEventListener("resize", updateIndicator);

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", updateIndicator);
    };
  }, [pathname]);

  const activePage =
    navigation.find(
      (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
    )?.label || "Master";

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

  return (
    <div className="app-shell">
      {mobileMenu && (
        <button
          type="button"
          className="mobile-overlay"
          onClick={() => setMobileMenu(false)}
          aria-label="Close navigation"
        />
      )}

      <aside
        ref={sidebarRef}
        className={`sidebar ${mobileMenu ? "sidebar-open" : ""}`}
      >
        <div
          className={`nav-active-indicator ${indicator.visible ? "is-visible" : ""}`}
          style={{
            transform: `translate3d(0, ${indicator.top}px, 0)`,
            height: indicator.height,
          }}
          aria-hidden="true"
        />
        <div className="brand">
          <div className="brand-mark">
            <img src="/nawax-sidebar-logo.png" alt="NawaX" />
          </div>

          <button
            type="button"
            className="mobile-close"
            onClick={() => setMobileMenu(false)}
            aria-label="Close menu"
          >
            ×
          </button>
        </div>

        <div className="sidebar-section-label">MASTER PANEL</div>

        <nav className="nav-list">
          {navigation.map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`nav-item ${active ? "nav-active" : ""}`}
                data-master-nav
                aria-current={active ? "page" : undefined}
                onClick={() => setMobileMenu(false)}
              >
                <Icon name={item.icon} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-brand-footer">
            <div className="sidebar-brand-version">NawaX v1.0</div>
            <div className="sidebar-brand-credit">Master Administration</div>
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
              aria-label="Open navigation"
            >
              ☰
            </button>

            <div className="breadcrumb">
              Master Panel <span>/</span>
              <strong>{activePage}</strong>
            </div>
          </div>

          <div className="topbar-right">
            <div className="topbar-date">{currentDate}</div>

            <button
              type="button"
              className="master-logout-button"
              onClick={handleLogout}
              disabled={loggingOut}
            >
              <Icon name="logout" size={17} />
              <span>{loggingOut ? "Logging out..." : "Logout"}</span>
            </button>
          </div>
        </header>

        <div className="page-content">
          {children}

          <footer className="page-footer">
            <span>
              © {currentDate ? new Date().getFullYear() : "2026"} NawaX
            </span>
            <span>Master Administration</span>
          </footer>
        </div>
      </main>
    </div>
  );
}
