
"use client";

import { useCallback, useEffect, useState } from "react";

type HistoryItem = {
  id: string;
  domainId: string;
  attempt: number;
  result: "ALLOWED" | "BLOCKED" | "TIMEOUT" | "ERROR";
  source: "AUTOMATIC" | "MANUAL";
  responseDetail: string | null;
  checkedAt: string;
  domain: {
    domain: string;
    nawalaStatus: "ALLOWED" | "BLOCKED" | "PENDING" | "UNKNOWN";
  };
};

const statusValues = [
  "ALLOWED",
  "BLOCKED",
  "TIMEOUT",
  "ERROR",
  "UNKNOWN",
  "PENDING",
  "AUTOMATIC",
  "MANUAL",
] as const;

function StatusBadge({ value }: { value: string }) {
  const safeValue = statusValues.includes(
    value as (typeof statusValues)[number]
  )
    ? value.toLowerCase()
    : "error";

  return (
    <span className={`nawala-status nawala-status--${safeValue}`}>
      {value}
    </span>
  );
}

function formatDate(value: string) {
  return new Date(value).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export default function NawalaHistoryView() {
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [resultFilter, setResultFilter] = useState("ALL");
  const [sourceFilter, setSourceFilter] = useState("ALL");

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/nawala-history-list", {
        cache: "no-store",
      });

      const json = await response.json();

      if (!response.ok || !json.success) {
        throw new Error(json.message || "Failed to retrieve Nawala history");
      }

      setHistory(json.data || []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to retrieve Nawala history"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const filteredHistory = history.filter((item) => {
    const matchesSearch = item.domain.domain
      .toLowerCase()
      .includes(search.toLowerCase());

    const matchesResult =
      resultFilter === "ALL" || item.result === resultFilter;

    const matchesSource =
      sourceFilter === "ALL" || item.source === sourceFilter;

    return matchesSearch && matchesResult && matchesSource;
  });

  const count = (value: string) =>
    history.filter((item) => item.result === value).length;

  const statistics = [
    {
      label: "TOTAL CHECKS",
      value: history.length,
      icon: "⌁",
      variant: "total",
    },
    {
      label: "ALLOWED",
      value: count("ALLOWED"),
      icon: "✓",
      variant: "allowed",
    },
    {
      label: "BLOCKED",
      value: count("BLOCKED"),
      icon: "⊘",
      variant: "blocked",
    },
    {
      label: "TIMEOUT / ERROR",
      value: count("TIMEOUT") + count("ERROR"),
      icon: "!",
      variant: "warning",
    },
  ];

  return (
    <div className="nawala-history">
      {/* HEADER */}
      <div className="nawala-history__header">
        <div>
          <h1 className="nawala-history__title">Nawala History</h1>

          <p className="nawala-history__description">
            Review domain checking activity and historical results.
          </p>
        </div>

        <button
          type="button"
          className="nawala-history__refresh"
          onClick={() => void loadHistory()}
          disabled={loading}
        >
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {/* ERROR */}
      {error && (
        <div className="nawala-history__error">
          <span className="nawala-history__error-icon">!</span>
          {error}
        </div>
      )}

      {/* STATISTICS */}
      <div className="nawala-history__statistics">
        {statistics.map((item) => (
          <div className="nawala-history__stat-card" key={item.label}>
            <div
              className={`nawala-history__stat-icon nawala-history__stat-icon--${item.variant}`}
            >
              {item.icon}
            </div>

            <div>
              <div className="nawala-history__stat-label">
                {item.label}
              </div>

              <div className="nawala-history__stat-value">
                {item.value.toLocaleString()}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* HISTORY TABLE */}
      <section className="nawala-history__panel">
        {/* TABLE HEADER */}
        <div className="nawala-history__panel-header">
          <div>
            <h2 className="nawala-history__panel-title">
              Check Records
            </h2>

            <p className="nawala-history__record-count">
              Showing {filteredHistory.length.toLocaleString()} of{" "}
              {history.length.toLocaleString()} records
            </p>
          </div>

          <div className="nawala-history__filters">
            {/* SEARCH */}
            <div className="nawala-history__search">
              <span className="nawala-history__search-icon">⌕</span>

              <input
                className="nawala-history__control nawala-history__search-input"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search domain..."
              />
            </div>

            {/* RESULT FILTER */}
            <select
              className="nawala-history__control"
              value={resultFilter}
              onChange={(e) => setResultFilter(e.target.value)}
            >
              <option value="ALL">All Results</option>
              <option value="ALLOWED">Allowed</option>
              <option value="BLOCKED">Blocked</option>
              <option value="TIMEOUT">Timeout</option>
              <option value="ERROR">Error</option>
            </select>

            {/* SOURCE FILTER */}
            <select
              className="nawala-history__control"
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
            >
              <option value="ALL">All Sources</option>
              <option value="AUTOMATIC">Automatic</option>
              <option value="MANUAL">Manual</option>
            </select>
          </div>
        </div>

        {/* TABLE */}
        <div className="nawala-history__table-wrap">
          <table className="nawala-history__table">
            <thead>
              <tr>
                {[
                  "DOMAIN",
                  "RESULT",
                  "SOURCE",
                  "ATTEMPT",
                  "CURRENT STATUS",
                  "RESPONSE DETAILS",
                  "CHECKED AT",
                ].map((heading) => (
                  <th key={heading}>{heading}</th>
                ))}
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="nawala-history__message">
                    <div className="nawala-history__loading-icon">◌</div>
                    Loading history...
                  </td>
                </tr>
              ) : filteredHistory.length === 0 ? (
                <tr>
                  <td colSpan={7} className="nawala-history__empty">
                    <div className="nawala-history__empty-icon">
                      ⌕
                    </div>

                    <div className="nawala-history__empty-title">
                      No history records found
                    </div>

                    <p className="nawala-history__empty-description">
                      Try changing your search or filters.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredHistory.map((item) => (
                  <tr key={item.id}>
                    <td className="nawala-history__domain">
                      {item.domain.domain}
                    </td>

                    <td>
                      <StatusBadge value={item.result} />
                    </td>

                    <td>
                      <StatusBadge value={item.source} />
                    </td>

                    <td className="nawala-history__attempt">
                      <span className="nawala-history__attempt-number">
                        #{item.attempt}
                      </span>
                    </td>

                    <td>
                      <StatusBadge value={item.domain.nawalaStatus} />
                    </td>

                    <td
                      className="nawala-history__details"
                      title={item.responseDetail || ""}
                    >
                      {item.responseDetail || "—"}
                    </td>

                    <td className="nawala-history__date">
                      {formatDate(item.checkedAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* TABLE FOOTER */}
        {!loading && filteredHistory.length > 0 && (
          <div className="nawala-history__footer">
            <span className="nawala-history__footer-label">
              Displaying all matching records
            </span>

            <span className="nawala-history__footer-count">
              {filteredHistory.length.toLocaleString()} RECORDS
            </span>
          </div>
        )}
      </section>
    </div>
  );
}
