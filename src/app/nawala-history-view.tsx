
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

const colors: Record<string, { bg: string; color: string }> = {
  ALLOWED: { bg: "#dcfce7", color: "#15803d" },
  BLOCKED: { bg: "#fee2e2", color: "#b91c1c" },
  TIMEOUT: { bg: "#fef3c7", color: "#b45309" },
  ERROR: { bg: "#f1f5f9", color: "#475569" },
  UNKNOWN: { bg: "#f1f5f9", color: "#475569" },
  PENDING: { bg: "#e0f2fe", color: "#0369a1" },
  AUTOMATIC: { bg: "#e0e7ff", color: "#4338ca" },
  MANUAL: { bg: "#f3e8ff", color: "#7e22ce" },
};

function StatusBadge({ value }: { value: string }) {
  const style = colors[value] || colors.ERROR;

  return (
    <span
      style={{
        display: "inline-block",
        padding: "5px 9px",
        borderRadius: 6,
        background: style.bg,
        color: style.color,
        fontSize: 11,
        fontWeight: 700,
        letterSpacing: 0.3,
      }}
    >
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
        err instanceof Error ? err.message : "Failed to retrieve Nawala history"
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

  const cardStyle = {
    background: "var(--card, #ffffff)",
    border: "1px solid var(--border, #e5e7eb)",
    borderRadius: 12,
    padding: 20,
    minWidth: 0,
  } as const;

  const selectStyle = {
    padding: "10px 12px",
    borderRadius: 8,
    border: "1px solid var(--border, #d1d5db)",
    background: "var(--card, #ffffff)",
    color: "inherit",
    fontSize: 13,
  } as const;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <div>
          <div className="eyebrow">NAWALA MONITORING</div>
          <h1 className="page-heading">Nawala History</h1>
          <p style={{ color: "#64748b", fontSize: 13, marginTop: 6 }}>
            Review domain checking activity and historical results.
          </p>
        </div>

        <button className="button-primary" onClick={loadHistory} disabled={loading}>
          {loading ? "Refreshing..." : "↻ Refresh"}
        </button>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
          gap: 14,
        }}
      >
        {[
          { label: "Total Checks", value: history.length, color: "#2563eb" },
          { label: "Allowed", value: count("ALLOWED"), color: "#16a34a" },
          { label: "Blocked", value: count("BLOCKED"), color: "#dc2626" },
          { label: "Timeout / Error", value: count("TIMEOUT") + count("ERROR"), color: "#d97706" },
        ].map((item) => (
          <div key={item.label} style={cardStyle}>
            <div style={{ color: "#64748b", fontSize: 12, fontWeight: 600 }}>
              {item.label}
            </div>
            <div
              style={{
                fontSize: 28,
                fontWeight: 750,
                color: item.color,
                marginTop: 9,
              }}
            >
              {item.value}
            </div>
          </div>
        ))}
      </div>

      <section className="panel" style={{ padding: 20 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 12,
            marginBottom: 18,
          }}
        >
          <div>
            <h2 style={{ fontSize: 16, fontWeight: 700 }}>Check Records</h2>
            <p style={{ color: "#64748b", fontSize: 12, marginTop: 5 }}>
              Showing {filteredHistory.length} of {history.length} records
            </p>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search domain..."
              style={{ ...selectStyle, minWidth: 180 }}
            />

            <select
              value={resultFilter}
              onChange={(e) => setResultFilter(e.target.value)}
              style={selectStyle}
            >
              <option value="ALL">All Results</option>
              <option value="ALLOWED">Allowed</option>
              <option value="BLOCKED">Blocked</option>
              <option value="TIMEOUT">Timeout</option>
              <option value="ERROR">Error</option>
            </select>

            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              style={selectStyle}
            >
              <option value="ALL">All Sources</option>
              <option value="AUTOMATIC">Automatic</option>
              <option value="MANUAL">Manual</option>
            </select>
          </div>
        </div>

        {error && (
          <div className="error-banner" style={{ marginBottom: 15 }}>
            {error}
          </div>
        )}

        <div style={{ overflowX: "auto" }}>
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              minWidth: 850,
              fontSize: 13,
            }}
          >
            <thead>
              <tr style={{ textAlign: "left", background: "var(--table-head, #f8fafc)" }}>
                {["Domain", "Result", "Source", "Attempt", "Current Status", "Details", "Checked At"].map((heading) => (
                  <th
                    key={heading}
                    style={{
                      padding: "13px 12px",
                      color: "#64748b",
                      fontSize: 11,
                      fontWeight: 700,
                      borderBottom: "1px solid var(--border, #e5e7eb)",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} style={{ padding: 35, textAlign: "center", color: "#64748b" }}>
                    Loading history...
                  </td>
                </tr>
              ) : filteredHistory.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ padding: 35, textAlign: "center", color: "#64748b" }}>
                    No history records found.
                  </td>
                </tr>
              ) : (
                filteredHistory.map((item) => (
                  <tr key={item.id}>
                    <td style={{ padding: "14px 12px", fontWeight: 650, borderBottom: "1px solid var(--border, #e5e7eb)" }}>
                      {item.domain.domain}
                    </td>
                    <td style={{ padding: "14px 12px", borderBottom: "1px solid var(--border, #e5e7eb)" }}>
                      <StatusBadge value={item.result} />
                    </td>
                    <td style={{ padding: "14px 12px", borderBottom: "1px solid var(--border, #e5e7eb)" }}>
                      <StatusBadge value={item.source} />
                    </td>
                    <td style={{ padding: "14px 12px", borderBottom: "1px solid var(--border, #e5e7eb)" }}>
                      #{item.attempt}
                    </td>
                    <td style={{ padding: "14px 12px", borderBottom: "1px solid var(--border, #e5e7eb)" }}>
                      <StatusBadge value={item.domain.nawalaStatus} />
                    </td>
                    <td
                      title={item.responseDetail || ""}
                      style={{
                        padding: "14px 12px",
                        maxWidth: 220,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                        color: "#64748b",
                        borderBottom: "1px solid var(--border, #e5e7eb)",
                      }}
                    >
                      {item.responseDetail || "—"}
                    </td>
                    <td style={{ padding: "14px 12px", whiteSpace: "nowrap", color: "#64748b", borderBottom: "1px solid var(--border, #e5e7eb)" }}>
                      {formatDate(item.checkedAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
