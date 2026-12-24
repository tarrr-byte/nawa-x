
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

const colors: Record<string, { bg: string; color: string; dot: string }> = {
  ALLOWED: { bg: "#ecfdf3", color: "#15803d", dot: "#22c55e" },
  BLOCKED: { bg: "#fef2f2", color: "#dc2626", dot: "#ef4444" },
  TIMEOUT: { bg: "#fffbeb", color: "#b45309", dot: "#f59e0b" },
  ERROR: { bg: "#f1f5f9", color: "#475569", dot: "#94a3b8" },
  UNKNOWN: { bg: "#f1f5f9", color: "#64748b", dot: "#94a3b8" },
  PENDING: { bg: "#eff6ff", color: "#2563eb", dot: "#3b82f6" },
  AUTOMATIC: { bg: "#eef2ff", color: "#4338ca", dot: "#6366f1" },
  MANUAL: { bg: "#faf5ff", color: "#7e22ce", dot: "#a855f7" },
};

function StatusBadge({ value }: { value: string }) {
  const style = colors[value] || colors.ERROR;

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        padding: "5px 9px",
        borderRadius: 7,
        background: style.bg,
        color: style.color,
        fontSize: 10,
        fontWeight: 750,
        letterSpacing: ".035em",
        whiteSpace: "nowrap",
      }}
    >
      <span
        style={{
          width: 6,
          height: 6,
          borderRadius: "50%",
          background: style.dot,
        }}
      />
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

const cardStyle: React.CSSProperties = {
  background: "#ffffff",
  border: "1px solid #e9edf3",
  borderRadius: 15,
  boxShadow: "0 2px 8px rgba(15,23,42,.025)",
};

const controlStyle: React.CSSProperties = {
  height: 40,
  padding: "0 12px",
  borderRadius: 9,
  border: "1px solid #e2e8f0",
  background: "#ffffff",
  color: "#334155",
  fontSize: 12,
  outline: "none",
  boxSizing: "border-box",
};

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
      color: "#2563eb",
      bg: "#eff6ff",
    },
    {
      label: "ALLOWED",
      value: count("ALLOWED"),
      icon: "✓",
      color: "#16a34a",
      bg: "#ecfdf3",
    },
    {
      label: "BLOCKED",
      value: count("BLOCKED"),
      icon: "⊘",
      color: "#dc2626",
      bg: "#fef2f2",
    },
    {
      label: "TIMEOUT / ERROR",
      value: count("TIMEOUT") + count("ERROR"),
      icon: "!",
      color: "#d97706",
      bg: "#fffbeb",
    },
  ];

  return (
    <div
      style={{
        width: "100%",
        maxWidth: 1250,
        margin: "0 auto",
        paddingBottom: 40,
        display: "flex",
        flexDirection: "column",
        gap: 21,
        color: "#0f172a",
      }}
    >
      {/* HEADER */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 14,
        }}
      >
        <div>
        

          <h1
            style={{
              margin: 0,
              fontSize: 27,
              fontWeight: 760,
              letterSpacing: "-.8px",
              color: "#0f172a",
            }}
          >
            Nawala History
          </h1>

          <p
            style={{
              color: "#94a3b8",
              fontSize: 13,
              margin: "7px 0 0",
            }}
          >
            Review domain checking activity and historical results.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadHistory()}
          disabled={loading}
          style={{
            height: 40,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            padding: "0 15px",
            border: "1px solid #e2e8f0",
            borderRadius: 9,
            background: "#ffffff",
            color: "#475569",
            fontSize: 12,
            fontWeight: 650,
            cursor: loading ? "not-allowed" : "pointer",
            opacity: loading ? 0.65 : 1,
          }}
        >
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {/* ERROR */}
      {error && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "13px 15px",
            borderRadius: 11,
            border: "1px solid #fecaca",
            background: "#fef2f2",
            color: "#dc2626",
            fontSize: 12,
          }}
        >
          <span style={{ fontSize: 16 }}>!</span>
          {error}
        </div>
      )}

      {/* STATISTICS */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
          gap: 13,
        }}
      >
        {statistics.map((item) => (
          <div
            key={item.label}
            style={{
              ...cardStyle,
              padding: 17,
              display: "flex",
              alignItems: "center",
              gap: 13,
            }}
          >
            <div
              style={{
                width: 43,
                height: 43,
                flexShrink: 0,
                borderRadius: 12,
                background: item.bg,
                color: item.color,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 21,
                fontWeight: 750,
              }}
            >
              {item.icon}
            </div>

            <div>
              <div
                style={{
                  fontSize: 10,
                  fontWeight: 750,
                  color: "#94a3b8",
                  letterSpacing: ".055em",
                }}
              >
                {item.label}
              </div>

              <div
                style={{
                  fontSize: 24,
                  lineHeight: 1.2,
                  fontWeight: 760,
                  letterSpacing: "-.6px",
                  color: "#0f172a",
                  marginTop: 4,
                }}
              >
                {item.value.toLocaleString()}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* HISTORY TABLE */}
      <section
        style={{
          ...cardStyle,
          overflow: "hidden",
        }}
      >
        {/* TABLE HEADER */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 15,
            padding: "19px 20px",
            borderBottom: "1px solid #edf0f5",
          }}
        >
          <div>
            <h2
              style={{
                fontSize: 15,
                fontWeight: 750,
                margin: 0,
                letterSpacing: "-.2px",
              }}
            >
              Check Records
            </h2>

            <p
              style={{
                color: "#94a3b8",
                fontSize: 11,
                margin: "5px 0 0",
              }}
            >
              Showing {filteredHistory.length.toLocaleString()} of{" "}
              {history.length.toLocaleString()} records
            </p>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 8,
            }}
          >
            {/* SEARCH */}
            <div style={{ position: "relative" }}>
              <span
                style={{
                  position: "absolute",
                  left: 11,
                  top: 11,
                  color: "#94a3b8",
                  fontSize: 14,
                  pointerEvents: "none",
                }}
              >
                ⌕
              </span>

              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search domain..."
                style={{
                  ...controlStyle,
                  width: 190,
                  paddingLeft: 32,
                }}
              />
            </div>

            {/* RESULT FILTER */}
            <select
              value={resultFilter}
              onChange={(e) => setResultFilter(e.target.value)}
              style={controlStyle}
            >
              <option value="ALL">All Results</option>
              <option value="ALLOWED">Allowed</option>
              <option value="BLOCKED">Blocked</option>
              <option value="TIMEOUT">Timeout</option>
              <option value="ERROR">Error</option>
            </select>

            {/* SOURCE FILTER */}
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              style={controlStyle}
            >
              <option value="ALL">All Sources</option>
              <option value="AUTOMATIC">Automatic</option>
              <option value="MANUAL">Manual</option>
            </select>
          </div>
        </div>

        {/* TABLE */}
        <div style={{ overflowX: "auto" }}>
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              minWidth: 1000,
              fontSize: 12,
              textAlign: "left",
            }}
          >
            <thead>
              <tr style={{ background: "#f8fafc" }}>
                {[
                  "DOMAIN",
                  "RESULT",
                  "SOURCE",
                  "ATTEMPT",
                  "CURRENT STATUS",
                  "RESPONSE DETAILS",
                  "CHECKED AT",
                ].map((heading) => (
                  <th
                    key={heading}
                    style={{
                      padding: "13px 15px",
                      color: "#94a3b8",
                      fontSize: 9,
                      fontWeight: 800,
                      letterSpacing: ".07em",
                      borderBottom: "1px solid #edf0f5",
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
                  <td
                    colSpan={7}
                    style={{
                      padding: 45,
                      textAlign: "center",
                      color: "#94a3b8",
                    }}
                  >
                    <div style={{ fontSize: 23, marginBottom: 9 }}>◌</div>
                    Loading history...
                  </td>
                </tr>
              ) : filteredHistory.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    style={{
                      padding: 48,
                      textAlign: "center",
                    }}
                  >
                    <div
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 13,
                        margin: "0 auto 12px",
                        background: "#f1f5f9",
                        color: "#94a3b8",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 21,
                      }}
                    >
                      ⌕
                    </div>

                    <div
                      style={{
                        color: "#475569",
                        fontSize: 13,
                        fontWeight: 700,
                      }}
                    >
                      No history records found
                    </div>

                    <p
                      style={{
                        color: "#94a3b8",
                        fontSize: 11,
                        margin: "5px 0 0",
                      }}
                    >
                      Try changing your search or filters.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredHistory.map((item) => (
                  <tr
                    key={item.id}
                    style={{
                      transition: "background .15s ease",
                    }}
                  >
                    <td
                      style={{
                        padding: "14px 15px",
                        fontWeight: 700,
                        color: "#334155",
                        borderBottom: "1px solid #f1f5f9",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {item.domain.domain}
                    </td>

                    <td
                      style={{
                        padding: "14px 15px",
                        borderBottom: "1px solid #f1f5f9",
                      }}
                    >
                      <StatusBadge value={item.result} />
                    </td>

                    <td
                      style={{
                        padding: "14px 15px",
                        borderBottom: "1px solid #f1f5f9",
                      }}
                    >
                      <StatusBadge value={item.source} />
                    </td>

                    <td
                      style={{
                        padding: "14px 15px",
                        color: "#64748b",
                        fontWeight: 650,
                        borderBottom: "1px solid #f1f5f9",
                      }}
                    >
                      <span
                        style={{
                          padding: "5px 8px",
                          borderRadius: 6,
                          background: "#f1f5f9",
                          color: "#475569",
                          fontSize: 10,
                          fontWeight: 750,
                        }}
                      >
                        #{item.attempt}
                      </span>
                    </td>

                    <td
                      style={{
                        padding: "14px 15px",
                        borderBottom: "1px solid #f1f5f9",
                      }}
                    >
                      <StatusBadge value={item.domain.nawalaStatus} />
                    </td>

                    <td
                      title={item.responseDetail || ""}
                      style={{
                        padding: "14px 15px",
                        maxWidth: 240,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                        color: "#64748b",
                        borderBottom: "1px solid #f1f5f9",
                      }}
                    >
                      {item.responseDetail || "—"}
                    </td>

                    <td
                      style={{
                        padding: "14px 15px",
                        whiteSpace: "nowrap",
                        color: "#64748b",
                        fontSize: 11,
                        borderBottom: "1px solid #f1f5f9",
                      }}
                    >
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
          <div
            style={{
              padding: "12px 18px",
              borderTop: "1px solid #edf0f5",
              background: "#fcfdff",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 8,
            }}
          >
            <span style={{ fontSize: 10, color: "#94a3b8" }}>
              Displaying all matching records
            </span>

            <span
              style={{
                fontSize: 10,
                fontWeight: 700,
                color: "#64748b",
              }}
            >
              {filteredHistory.length.toLocaleString()} RECORDS
            </span>
          </div>
        )}
      </section>
    </div>
  );
}
