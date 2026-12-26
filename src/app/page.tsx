"use client";

import { createPortal } from "react-dom";
import { useCallback, useEffect, useState } from "react";
import DomainsView from "./domains-view";
import NawalaHistoryView from "./nawala-history-view";
import TelegramView from "./telegram-view";
import TenantSettingsView from "./tenant-settings-view";
import RotatorView from "./rotator-view";
import TrustPositifView from "./trustpositif-view";
import TenantAccountMenu from "../components/TenantAccountMenu";

type Domain = {
  id: string;
  domain: string;
  status: "ACTIVE" | "INACTIVE";
  trustStatus: "ALLOWED" | "BLOCKED" | "PENDING";
  nawalaStatus: "ALLOWED" | "BLOCKED" | "PENDING" | "UNKNOWN";
  updatedAt: string;
};

type NawalaSettings = {
  enabled: boolean;
  intervalMinutes: number;
  nextRunAt: string | null;
};

const navigation = [
  { label: "Dashboard", icon: "grid" },
  { label: "Domains", icon: "globe" },
  { label: "TrustPositif", icon: "shield" },
  { label: "Nawala History", icon: "history" },
  { label: "Rotator", icon: "shuffle" },
];

const configuration = [
  { label: "Telegram", icon: "send" },
  { label: "Settings", icon: "settings" },
];

function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const paths: Record<string, React.ReactNode> = {
    grid: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
      </>
    ),
    globe: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" />
      </>
    ),
    shield: (
      <>
        <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
        <path d="m9 12 2 2 4-4" />
      </>
    ),
    history: (
      <>
        <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
        <path d="M3 3v5h5M12 7v5l3 2" />
      </>
    ),
    shuffle: (
      <>
        <path d="m18 14 4 4-4 4M18 2l4 4-4 4M2 18h2.5a5 5 0 0 0 4-2l7-10a5 5 0 0 1 4-2H22M2 6h2.5a5 5 0 0 1 4 2l1 1M14 15l1.5 2a5 5 0 0 0 4 2H22" />
      </>
    ),
    send: (
      <>
        <path d="m22 2-7 20-4-9-9-4Z" />
        <path d="M22 2 11 13" />
      </>
    ),
    settings: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path
          d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.5.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.5-.9l-1.7.6-1.4-2.4 1.4-1.1a7 7 0 0 1 0-1.8l-1.4-1.1 1.4-2.4 1.7.6a8 8 0 0 1 1.5-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.5.9l1.7-.6 1.4 2.4-1.4 1.1a7 7 0 0 1 0 1.8Z"
          transform="translate(-1 -1) scale(1.08)"
        />
      </>
    ),
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </>
    ),
    bell: (
      <>
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
      </>
    ),
    refresh: (
      <>
        <path d="M20 7v5h-5M4 17v-5h5" />
        <path d="M5.6 9A7 7 0 0 1 18 6l2 6M4 12l2 6a7 7 0 0 0 12.4-3" />
      </>
    ),
    arrow: (
      <>
        <path d="M5 12h14M13 6l6 6-6 6" />
      </>
    ),
    activity: (
      <>
        <path d="M3 12h4l3-8 4 16 3-8h4" />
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

function StatusBadge({ value }: { value: string }) {
  const styles: Record<string, string> = {
    ACTIVE: "status-green",
    ALLOWED: "status-green",
    BLOCKED: "status-red",
    INACTIVE: "status-gray",
    PENDING: "status-yellow",
    UNKNOWN: "status-gray",
  };

  return (
    <span className={`status-badge ${styles[value] || "status-gray"}`}>
      <span className="status-dot" />
      {value}
    </span>
  );
}

function formatDate(value: string) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function Home() {
  const [domains, setDomains] = useState<Domain[]>([]);
  const [total, setTotal] = useState(0);
  const [settings, setSettings] = useState<NawalaSettings | null>(null);
  const [automationSaving, setAutomationSaving] = useState(false);
  const [showAutomationModal, setShowAutomationModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activePage, setActivePage] = useState("Dashboard");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [activeIndicator, setActiveIndicator] = useState({ top: 0, height: 46, visible: false });
  const [currentDate, setCurrentDate] = useState("");
  const [currentYear, setCurrentYear] = useState("");

  useEffect(() => {
    const updateActiveIndicator = () => {
      const sidebar = document.querySelector(".app-shell .sidebar");
      const activeItem = sidebar?.querySelector<HTMLElement>("[data-nav-item][aria-current='page']");
      if (!sidebar || !activeItem) return;

      const sidebarRect = sidebar.getBoundingClientRect();
      const itemRect = activeItem.getBoundingClientRect();

      setActiveIndicator({
        top: itemRect.top - sidebarRect.top + sidebar.scrollTop,
        height: itemRect.height,
        visible: true,
      });
    };

    const frame = window.requestAnimationFrame(updateActiveIndicator);
    window.addEventListener("resize", updateActiveIndicator);

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", updateActiveIndicator);
    };
  }, [activePage]);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const sessionResponse = await fetch("/api/auth/me", {
        cache: "no-store",
      });

      if (sessionResponse.status === 401 || sessionResponse.status === 404) {
        await fetch("/api/auth/logout", { method: "POST" });
        window.location.replace("/login");
        return;
      }

      if (!sessionResponse.ok) {
        throw new Error("Unable to verify login session.");
      }

      const [domainResponse, settingsResponse] = await Promise.all([
        fetch("/api/domains?limit=100&sortBy=updatedAt&sortOrder=desc", {
          cache: "no-store",
        }),
        fetch("/api/nawala-settings", { cache: "no-store" }),
      ]);

      if (domainResponse.status === 401 || settingsResponse.status === 401) {
        await fetch("/api/auth/logout", { method: "POST" });
        window.location.replace("/login");
        return;
      }

      const domainResult = await domainResponse.json();
      const settingsResult = await settingsResponse.json();

      if (!domainResponse.ok || !domainResult.success) {
        throw new Error(domainResult.message || "Failed to load domains");
      }

      setDomains(Array.isArray(domainResult.data) ? domainResult.data : []);
      setTotal(domainResult.total ?? domainResult.data?.length ?? 0);

      if (settingsResult.success) {
        setSettings(settingsResult.data);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to connect to server",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  async function handleToggleAutomation() {
    if (!settings || automationSaving) return;

    const nextEnabled = !settings.enabled;

    setAutomationSaving(true);

    try {
      const response = await fetch("/api/nawala-settings", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          enabled: nextEnabled,
          intervalMinutes: settings.intervalMinutes,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Failed to update Nawala automation.",
        );
      }

      setSettings(result.data);
      setShowAutomationModal(false);
    } catch (err) {
      alert(
        err instanceof Error
          ? err.message
          : "Unable to update Nawala automation.",
      );
    } finally {
      setAutomationSaving(false);
    }
  }

  useEffect(() => {
    const now = new Date();

    setCurrentDate(
      now.toLocaleDateString(undefined, {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }),
    );

    setCurrentYear(String(now.getFullYear()));

    loadDashboard();
  }, [loadDashboard]);

  const activeDomains = domains.filter((d) => d.status === "ACTIVE").length;
  const allowedDomains = domains.filter(
    (d) => d.nawalaStatus === "ALLOWED",
  ).length;
  const blockedDomains = domains.filter(
    (d) => d.nawalaStatus === "BLOCKED",
  ).length;
  const unknownDomains = domains.filter(
    (d) => d.nawalaStatus === "UNKNOWN" || d.nawalaStatus === "PENDING",
  ).length;

  const menuItems = [...navigation, ...configuration];

  return (
    <div className="app-shell">
      {mobileMenu && (
        <button
          className="mobile-overlay"
          onClick={() => setMobileMenu(false)}
          aria-label="Close navigation"
        />
      )}

      <aside className={`sidebar ${mobileMenu ? "sidebar-open" : ""}`}>
        <div
          className={`nav-active-indicator ${activeIndicator.visible ? "is-visible" : ""}`}
          style={{ transform: `translateY(${activeIndicator.top}px)`, height: activeIndicator.height }}
          aria-hidden="true"
        />
        <div className="brand">
          <div className="brand-mark">
            <img src="/nawax-sidebar-logo.png" alt="NawaX" />
          </div>

          <button
            className="mobile-close"
            onClick={() => setMobileMenu(false)}
            aria-label="Close menu"
          >
            ×
          </button>
        </div>
        <div className="sidebar-section-label">MAIN MENU</div>

        <nav className="nav-list">
          {navigation.map((item) => (
            <button
              key={item.label}
              onClick={() => {
                setActivePage(item.label);
                setMobileMenu(false);
              }}
              className={`nav-item ${activePage === item.label ? "nav-active" : ""}`}
              data-nav-item
              aria-current={activePage === item.label ? "page" : undefined}
            >
              <Icon name={item.icon} />
              <span>{item.label}</span>
              {item.label === "Domains" && total > 0 && (
                <span className="nav-count">{total}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-section-label config-label">CONFIGURATION</div>
        <nav className="nav-list">
          {configuration.map((item) => (
            <button
              key={item.label}
              onClick={() => {
                setActivePage(item.label);
                setMobileMenu(false);
              }}
              className={`nav-item ${activePage === item.label ? "nav-active" : ""}`}
              data-nav-item
              aria-current={activePage === item.label ? "page" : undefined}
            >
              <Icon name={item.icon} />
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-brand-footer">
            <div className="sidebar-brand-version">NawaX v1.0</div>
            <div className="sidebar-brand-credit">Development By NawaX</div>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="mobile-menu-button"
              onClick={() => setMobileMenu(true)}
              aria-label="Open navigation"
            >
              ☰
            </button>
            <div className="breadcrumb">
              Workspace <span>/</span> <strong>{activePage}</strong>
            </div>
          </div>

          <div className="topbar-right">
            <div className="topbar-date">{currentDate}</div>
            <button className="icon-button" aria-label="Notifications">
              <Icon name="bell" />
            </button>
            <TenantAccountMenu />
          </div>
        </header>
        <div className="page-content">
          {activePage === "Dashboard" ? (
            <>
              <div className="page-heading">
                <div>
                  <h1>Dashboard</h1>
                  <p>Monitor and manage your domain infrastructure.</p>
                </div>
                <button
                  className="button-secondary"
                  onClick={loadDashboard}
                  disabled={loading}
                >
                  <Icon name="refresh" size={16} />
                  {loading ? "Refreshing..." : "Refresh"}
                </button>
              </div>

              {error && (
                <div className="error-banner">
                  <strong>Unable to load dashboard.</strong> {error}
                  <button onClick={loadDashboard}>Try again</button>
                </div>
              )}

              <div className="stats-grid">
                <div className="stat-card">
                  <div className="stat-top">
                    <span className="stat-label">Total Domains</span>
                    <span className="stat-icon icon-blue">
                      <Icon name="globe" />
                    </span>
                  </div>
                  <div className="stat-value">{loading ? "—" : total}</div>
                  <div className="stat-foot">Registered domains</div>
                </div>
                <div className="stat-card">
                  <div className="stat-top">
                    <span className="stat-label">Active Domains</span>
                    <span className="stat-icon icon-purple">
                      <Icon name="activity" />
                    </span>
                  </div>
                  <div className="stat-value">
                    {loading ? "—" : activeDomains}
                  </div>
                  <div className="stat-foot">Currently active</div>
                </div>
                <div className="stat-card">
                  <div className="stat-top">
                    <span className="stat-label">Nawala Allowed</span>
                    <span className="stat-icon icon-green">
                      <Icon name="shield" />
                    </span>
                  </div>
                  <div className="stat-value">
                    {loading ? "—" : allowedDomains}
                  </div>
                  <div className="stat-foot">Domains marked allowed</div>
                </div>
                <div className="stat-card">
                  <div className="stat-top">
                    <span className="stat-label">Nawala Blocked</span>
                    <span className="stat-icon icon-red">
                      <Icon name="shield" />
                    </span>
                  </div>
                  <div className="stat-value">
                    {loading ? "—" : blockedDomains}
                  </div>
                  <div className="stat-foot">Domains marked blocked</div>
                </div>
              </div>

              <div className="dashboard-grid">
                <section className="panel domains-panel">
                  <div className="panel-header">
                    <div>
                      <h2>Recent Domains</h2>
                      <p>Your recently updated domains</p>
                    </div>
                    <button
                      className="text-link"
                      onClick={() => setActivePage("Domains")}
                    >
                      View all <Icon name="arrow" size={15} />
                    </button>
                  </div>

                  <div className="table-wrap">
                    <table className="domain-table">
                      <thead>
                        <tr>
                          <th>DOMAIN</th>
                          <th>STATUS</th>
                          <th>NAWALA</th>
                          <th>LAST UPDATED</th>
                        </tr>
                      </thead>
                      <tbody>
                        {loading ? (
                          <tr>
                            <td colSpan={4} className="table-empty">
                              Loading domains...
                            </td>
                          </tr>
                        ) : domains.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="table-empty">
                              No domains found. Add your first domain to get
                              started.
                            </td>
                          </tr>
                        ) : (
                          domains.slice(0, 7).map((domain) => (
                            <tr key={domain.id}>
                              <td className="domain-name">{domain.domain}</td>
                              <td>
                                <StatusBadge value={domain.status} />
                              </td>
                              <td>
                                <StatusBadge value={domain.nawalaStatus} />
                              </td>
                              <td className="date-cell">
                                {formatDate(domain.updatedAt)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>

                <div className="side-panels">
                  <section className="panel monitoring-panel">
                    <div className="panel-header">
                      <div>
                        <h2>Nawala Monitoring</h2>
                        <p>Automatic check scheduler</p>
                      </div>
                      <span
                        className={`monitor-icon ${settings?.enabled ? "monitor-on" : "monitor-off"}`}
                      >
                        <Icon name="shield" size={19} />
                      </span>
                    </div>
                    <div className="monitor-status-row">
                      <span>Scheduler status</span>
                      <span
                        className={`status-badge ${settings?.enabled ? "status-green" : "status-yellow"}`}
                      >
                        <span className="status-dot" />
                        {settings?.enabled ? "ENABLED" : "DISABLED"}
                      </span>
                    </div>
                    <div className="monitor-detail">
                      <span>Check interval</span>
                      <strong>
                        {settings ? `${settings.intervalMinutes} minutes` : "—"}
                      </strong>
                    </div>
                    <div className="monitor-detail">
                      <span>Next scheduled run</span>
                      <strong>
                        {settings?.nextRunAt
                          ? new Date(settings.nextRunAt).toLocaleString()
                          : "Not scheduled"}
                      </strong>
                    </div>
                    <div className="monitor-note">
                      Automatic checking is{" "}
                      {settings?.enabled ? "enabled" : "currently disabled"}.
                      Manage the schedule in Settings.
                    </div>
                    <button
                      className="panel-action"
                      onClick={() => setShowAutomationModal(true)}
                      disabled={automationSaving || !settings}
                    >
                      {automationSaving
                        ? "Saving..."
                        : settings?.enabled
                          ? "Stop Automation"
                          : "Start Automation"}
                      <Icon name="activity" size={15} />
                    </button>

                    <button
                      className="panel-action"
                      onClick={() => setActivePage("Settings")}
                    >
                      Manage settings <Icon name="arrow" size={15} />
                    </button>
                  </section>

                  <section className="panel health-panel">
                    <div className="panel-header">
                      <div>
                        <h2>Domain Health</h2>
                        <p>Nawala status distribution</p>
                      </div>
                    </div>
                    <div className="health-total">
                      <strong>{loading ? "—" : domains.length}</strong>
                      <span>Domains analyzed</span>
                    </div>
                    <div className="health-bar">
                      <span
                        className="bar-allowed"
                        style={{
                          width: `${domains.length ? (allowedDomains / domains.length) * 100 : 0}%`,
                        }}
                      />
                      <span
                        className="bar-blocked"
                        style={{
                          width: `${domains.length ? (blockedDomains / domains.length) * 100 : 0}%`,
                        }}
                      />
                      <span
                        className="bar-unknown"
                        style={{
                          width: `${domains.length ? (unknownDomains / domains.length) * 100 : 0}%`,
                        }}
                      />
                    </div>
                    <div className="health-legend">
                      <div>
                        <i className="legend-dot dot-allowed" />
                        Allowed <strong>{allowedDomains}</strong>
                      </div>
                      <div>
                        <i className="legend-dot dot-blocked" />
                        Blocked <strong>{blockedDomains}</strong>
                      </div>
                      <div>
                        <i className="legend-dot dot-unknown" />
                        Pending / Unknown <strong>{unknownDomains}</strong>
                      </div>
                    </div>
                  </section>
                </div>
              </div>
            </>
          ) : activePage === "Domains" ? (
            <DomainsView />
          ) : activePage === "TrustPositif" ? (
            <TrustPositifView />
          ) : activePage === "Nawala History" ? (
            <NawalaHistoryView />
          ) : activePage === "Telegram" ? (
            <TelegramView />
          ) : activePage === "Settings" ? (
            <TenantSettingsView />
          ) : activePage === "Rotator" ? (
            <RotatorView />
          ) : (
            <section className="coming-soon panel">
              <div className="coming-icon">
                <Icon
                  name={
                    menuItems.find((item) => item.label === activePage)?.icon ||
                    "grid"
                  }
                  size={30}
                />
              </div>
              <div className="eyebrow">WORKSPACE</div>
              <h1>{activePage}</h1>
              <p>This section is ready for the next implementation step.</p>
              <button
                className="button-primary"
                onClick={() => setActivePage("Dashboard")}
              >
                Back to Dashboard
              </button>
            </section>
          )}

          <footer className="page-footer">
            <span>© {currentYear || "2026"} NawaX</span>
            <span>Built for domain operations</span>
          </footer>
        </div>
      </main>

      {showAutomationModal &&
        createPortal(
          <div
            className="modal-overlay"
            onClick={() => setShowAutomationModal(false)}
          >
            <div
              className="confirm-modal"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="confirm-modal-icon">
                <Icon name="activity" size={24} />
              </div>

              <h2>
                {settings?.enabled ? "Stop Automation?" : "Start Automation?"}
              </h2>

              <p>
                {settings?.enabled
                  ? "Are you sure you want to stop automatic Nawala checking?"
                  : "Are you sure you want to start automatic Nawala checking?"}
              </p>

              <div className="confirm-modal-actions">
                <button
                  type="button"
                  className="button-secondary"
                  onClick={() => setShowAutomationModal(false)}
                  disabled={automationSaving}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  className="button-primary"
                  onClick={handleToggleAutomation}
                  disabled={automationSaving}
                >
                  {automationSaving
                    ? "Processing..."
                    : settings?.enabled
                      ? "Yes, Stop"
                      : "Yes, Start"}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
