
import MasterShell from "../master-shell";

export default function MasterDashboardPage() {
  return (
    <MasterShell>
      <div className="page-content">
        <div className="page-heading">
          <div>
            <div className="eyebrow">MASTER CONTROL PANEL</div>
            <h1>Welcome to Nawa-X</h1>
            <p>
              Manage your platform, user accounts, and global configuration.
            </p>
          </div>
        </div>

        <section className="dashboard-grid">
          <div className="panel">
            <div className="panel-header">
              <div>
                <h2>Users</h2>
                <p>Manage user accounts across the platform.</p>
              </div>
              <span className="icon-blue stat-icon">♙</span>
            </div>

            <div style={{ padding: "0 20px 20px" }}>
              <p style={{ color: "#8994a7", fontSize: 12, lineHeight: 1.8 }}>
                Create user accounts, manage credentials, and control
                account status from one central place.
              </p>
              <a
                href="/adm/tenants"
                className="button-primary"
                style={{ marginTop: 14, textDecoration: "none" }}
              >
                Manage Users →
              </a>
            </div>
          </div>

          <div className="panel">
            <div className="panel-header">
              <div>
                <h2>Platform Settings</h2>
                <p>Global platform configuration.</p>
              </div>
              <span className="icon-purple stat-icon">⚙</span>
            </div>

            <div style={{ padding: "0 20px 20px" }}>
              <p style={{ color: "#8994a7", fontSize: 12, lineHeight: 1.8 }}>
                Configure global TrustPositif connection settings,
                request timeout, retries, and batch processing.
              </p>
              <a
                href="/adm/platform-settings"
                className="button-primary"
                style={{ marginTop: 14, textDecoration: "none" }}
              >
                Configure Platform →
              </a>
            </div>
          </div>
        </section>

        <section className="panel" style={{ marginTop: 18, padding: 24 }}>
          <div className="eyebrow">PLATFORM ADMINISTRATION</div>
          <h2 style={{ margin: "10px 0 8px", fontSize: 20 }}>
            One platform. Multiple users.
          </h2>
          <p style={{ margin: 0, color: "#8994a7", fontSize: 12, lineHeight: 1.8 }}>
            Manage user access centrally while keeping each user's
            domains, rotators, automation, and Telegram configuration isolated.
          </p>
        </section>

        <footer className="page-footer">
          <span>NAWA-X PLATFORM</span>
          <span>Master Administration</span>
        </footer>
      </div>
    </MasterShell>
  );
}
