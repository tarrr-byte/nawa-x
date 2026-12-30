import MasterShell from "../master-shell";

export default function MasterDashboardPage() {
  return (
    <MasterShell>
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
            <span className="icon-blue stat-icon">&#9817;</span>
          </div>

          <div className="dashboard-card-content">
            <p className="dashboard-description">
              Create user accounts, manage credentials, and control
              account status from one central place.
            </p>
            <a href="/adm/tenants" className="button-primary dashboard-action">
              Manage Users &#8594;
            </a>
          </div>
        </div>

        <div className="panel">
          <div className="panel-header">
            <div>
              <h2>Platform Settings</h2>
              <p>Global platform configuration.</p>
            </div>
            <span className="icon-purple stat-icon">&#9881;</span>
          </div>

          <div className="dashboard-card-content">
            <p className="dashboard-description">
              Configure global TrustPositif connection settings,
              request timeout, retries, and batch processing.
            </p>
            <a
              href="/adm/platform-settings"
              className="button-primary dashboard-action"
            >
              Configure Platform &#8594;
            </a>
          </div>
        </div>
      </section>

      <section className="panel dashboard-intro-panel">
        <div className="eyebrow">PLATFORM ADMINISTRATION</div>
        <h2 className="dashboard-intro-title">
          One platform. Multiple users.
        </h2>
        <p className="dashboard-intro-description">
          Manage user access centrally while keeping each user's
          domains, rotators, automation, and Telegram configuration isolated.
        </p>
      </section>

    </MasterShell>
  );
}
