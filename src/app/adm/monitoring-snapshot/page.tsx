import MasterShell from "../master-shell";
import TrustPositifMonitoring from "../dashboard/trustpositif-monitoring";

export default function MonitoringSnapshotPage() {
  return (
    <MasterShell>
      <div className="page-heading">
        <div>
          <div className="eyebrow">MASTER CONTROL PANEL</div>
          <h1>Monitoring Snapshot</h1>
          <p>
            Monitor TrustPositif snapshot availability, updater execution,
            and update history.
          </p>
        </div>
      </div>

      <TrustPositifMonitoring />
    </MasterShell>
  );
}
