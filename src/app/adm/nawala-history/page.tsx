
import MasterShell from "../master-shell";
import MasterNawalaHistory from "./master-nawala-history";

export default function MasterNawalaHistoryPage() {
  return (
    <MasterShell>
      <div className="page-heading">
        <div>
          <div className="eyebrow">MASTER CONTROL PANEL</div>
          <h1>Nawala History</h1>
          <p>
            Review Nawala check records, tenant activity, and technical
            resolution details across the platform.
          </p>
        </div>
      </div>

      <MasterNawalaHistory />
    </MasterShell>
  );
}
