"use client";

import { useEffect, useState } from "react";

type UpdaterRun = {
  id: string;
  status: "RUNNING" | "UPDATED" | "METADATA_UPDATED" | "UNCHANGED" | "FAILED";
  previousVersion: string | null;
  activeVersion: string | null;
  sourceOid: string | null;
  sourceSize: string | null;
  snapshotSize: string | null;
  totalLines: number | null;
  indexEntries: number | null;
  failureStage: string | null;
  errorMessage: string | null;
  startedAt: string;
  finishedAt: string | null;
  durationMs: number | null;
};

type WorkerHealth = {
  status: "RUNNING" | "STOPPED" | "ERROR" | "STALE" | "NOT_STARTED";
  startedAt: string | null;
  lastHeartbeatAt: string | null;
  lastCycleAt: string | null;
  snapshotVersion: string | null;
  lastError: string | null;
};

type MonitoringData = {
  snapshot: {
    status: "AVAILABLE" | "UNAVAILABLE";
    version: string | null;
    snapshotSize: number | null;
    totalLines: number | null;
    indexEntries: number | null;
    stride: number | null;
    source: string | null;
    sourceOid: string | null;
    sourceCheckedAt: string | null;
    createdAt: string | null;
    error: string | null;
  };
  updater: {
    latest: UpdaterRun | null;
    history: UpdaterRun[];
  };
  worker: WorkerHealth;
};

function formatDate(value: string | null) {
  if (!value) return "—";

  return new Date(value).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function formatBytes(value: number | string | null) {
  if (value === null) return "—";

  const bytes = Number(value);

  if (!Number.isFinite(bytes)) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDuration(value: number | null) {
  if (value === null) return "—";
  return value < 1000
    ? `${value} ms`
    : `${(value / 1000).toFixed(2)} s`;
}

function getStatusLabel(status: UpdaterRun["status"]) {
  switch (status) {
    case "RUNNING":
      return "Running";
    case "UPDATED":
      return "Updated";
    case "METADATA_UPDATED":
      return "Metadata Updated";
    case "UNCHANGED":
      return "Unchanged";
    case "FAILED":
      return "Failed";
  }
}

function getSafeErrorMessage(run: UpdaterRun) {
  if (run.status !== "FAILED") return "—";

  const message = run.errorMessage ?? "";

  if (message.includes("HTTP 404")) {
    return "Upstream pointer returned HTTP 404.";
  }

  if (message.includes("HTTP")) {
    return "Upstream request failed.";
  }

  return "Updater execution failed. Check server logs for details.";
}

export default function TrustPositifMonitoring() {
  const [data, setData] = useState<MonitoringData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadMonitoring() {
      try {
        const response = await fetch(
          "/api/master/monitoring/trustpositif",
          { cache: "no-store" }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || "Unable to load TrustPositif monitoring."
          );
        }

        setData(result.data);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load TrustPositif monitoring."
        );
      } finally {
        setLoading(false);
      }
    }

    loadMonitoring();
  }, []);

  if (loading) {
    return (
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>System Monitoring</h2>
            <p>TrustPositif snapshot and updater health.</p>
          </div>
        </div>
        <div className="dashboard-card-content">
          <p className="dashboard-description">
            Loading system monitoring...
          </p>
        </div>
      </section>
    );
  }

  if (error || !data) {
    return (
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>System Monitoring</h2>
            <p>TrustPositif snapshot and updater health.</p>
          </div>
        </div>
        <div className="dashboard-card-content">
          <p className="platform-feedback platform-feedback-error">
            {error || "Unable to load TrustPositif monitoring."}
          </p>
        </div>
      </section>
    );
  }

  const latest = data.updater.latest;

  return (
    <section className="panel dashboard-monitoring-panel">
      <div className="panel-header">
        <div>
          <h2>System Monitoring</h2>
          <p>TrustPositif snapshot and updater health.</p>
        </div>
        <span
          className={
            data.snapshot.status === "AVAILABLE"
              ? "icon-blue stat-icon"
              : "icon-purple stat-icon"
          }
        >
          &#9678;
        </span>
      </div>

      <div className="dashboard-monitoring-content">
        <div className="dashboard-monitoring-grid">
          <div className="dashboard-monitoring-card">
            <div className="dashboard-monitoring-label">
              SNAPSHOT STATUS
            </div>
            <div className="dashboard-monitoring-value">
              {data.snapshot.status}
            </div>
            <p className="dashboard-description">
              Active Version: {data.snapshot.version ?? "—"}
            </p>
            <p className="dashboard-description">
              Snapshot Size: {formatBytes(data.snapshot.snapshotSize)}
            </p>
            <p className="dashboard-description">
              Domain Records:{" "}
              {data.snapshot.totalLines?.toLocaleString("en-US") ?? "—"}
            </p>
            <p className="dashboard-description">
              Index Entries:{" "}
              {data.snapshot.indexEntries?.toLocaleString("en-US") ?? "—"}
            </p>
          </div>

          <div className="dashboard-monitoring-card">
            <div className="dashboard-monitoring-label">
              LAST UPDATER RESULT
            </div>
            <div className="dashboard-monitoring-value">
              {latest ? getStatusLabel(latest.status) : "No Runs"}
            </div>
            <p className="dashboard-description">
              Started: {formatDate(latest?.startedAt ?? null)}
            </p>
            <p className="dashboard-description">
              Duration: {formatDuration(latest?.durationMs ?? null)}
            </p>
            <p className="dashboard-description">
              Active Version: {latest?.activeVersion ?? "—"}
            </p>
            {latest?.status === "FAILED" && (
              <p className="dashboard-description">
                Failure: {getSafeErrorMessage(latest)}
              </p>
            )}
          </div>

          <div className="dashboard-monitoring-card">
            <div className="dashboard-monitoring-label">
              NAWALA WORKER
            </div>

            <div className="dashboard-monitoring-value">
              {data.worker.status.replace("_", " ")}
            </div>

            <p className="dashboard-description">
              Started: {formatDate(data.worker.startedAt)}
            </p>

            <p className="dashboard-description">
              Last Heartbeat: {formatDate(data.worker.lastHeartbeatAt)}
            </p>

            <p className="dashboard-description">
              Last Completed Cycle: {formatDate(data.worker.lastCycleAt)}
            </p>

            <p className="dashboard-description">
              Snapshot Version: {data.worker.snapshotVersion ?? "—"}
            </p>

            {data.worker.lastError && (
              <p className="dashboard-description">
                Last Error: {data.worker.lastError}
              </p>
            )}
          </div>
        </div>

        <div className="dashboard-monitoring-history">
          <div className="dashboard-monitoring-label">
            RECENT UPDATE HISTORY
          </div>

          {data.updater.history.length === 0 ? (
            <p className="dashboard-description">
              No updater history available.
            </p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Started At</th>
                    <th>Status</th>
                    <th>Version</th>
                    <th>Duration</th>
                    <th>Result</th>
                  </tr>
                </thead>
                <tbody>
                  {data.updater.history.map((run) => (
                    <tr key={run.id}>
                      <td>{formatDate(run.startedAt)}</td>
                      <td>{getStatusLabel(run.status)}</td>
                      <td>{run.activeVersion ?? "—"}</td>
                      <td>{formatDuration(run.durationMs)}</td>
                      <td>
                        {run.status === "FAILED"
                          ? getSafeErrorMessage(run)
                          : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
