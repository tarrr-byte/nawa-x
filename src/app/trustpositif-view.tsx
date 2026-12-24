
"use client";

import { useCallback, useEffect, useState } from "react";

type Domain = {
  id: string;
  domain: string;
  status: "ACTIVE" | "INACTIVE";
  trustStatus: "ALLOWED" | "BLOCKED" | "PENDING";
  lastTrustCheckedAt: string | null;
  updatedAt: string;
};

type Pagination = {
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
};

const styles = {
  page: {
    display: "flex",
    flexDirection: "column" as const,
    gap: 22,
    color: "#172033",
  },
  heading: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 16,
    flexWrap: "wrap" as const,
  },
  eyebrow: {
    color: "#8993a5",
    fontSize: 11,
    fontWeight: 750,
    letterSpacing: "0.11em",
    marginBottom: 8,
  },
  title: {
    fontSize: 26,
    lineHeight: 1.2,
    fontWeight: 750,
    letterSpacing: "-0.8px",
    color: "#172033",
    margin: 0,
  },
  subtitle: {
    fontSize: 13,
    color: "#8791a2",
    marginTop: 8,
  },
  button: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    padding: "10px 15px",
    borderRadius: 10,
    border: "1px solid #e5e9f0",
    background: "#ffffff",
    color: "#344054",
    fontSize: 12,
    fontWeight: 650,
    cursor: "pointer",
    transition: "all .2s ease",
    whiteSpace: "nowrap" as const,
  },
  panel: {
    background: "#ffffff",
    border: "1px solid #e9edf3",
    borderRadius: 15,
    boxShadow: "0 2px 8px rgba(16,24,40,.025)",
  },
  input: {
    width: "100%",
    minWidth: 0,
    height: 42,
    padding: "0 13px",
    border: "1px solid #e5e9f0",
    borderRadius: 10,
    background: "#fbfcfe",
    color: "#253047",
    fontSize: 12,
    outline: "none",
    transition: "all .2s ease",
  },
};

function Badge({ value }: { value: string }) {
  const colors: Record<
    string,
    { bg: string; color: string; dot: string }
  > = {
    ACTIVE: { bg: "#eaf8f0", color: "#16834a", dot: "#22a05a" },
    ALLOWED: { bg: "#eaf8f0", color: "#16834a", dot: "#22a05a" },
    BLOCKED: { bg: "#fff0f0", color: "#c63838", dot: "#e34d4d" },
    INACTIVE: { bg: "#f1f3f6", color: "#667085", dot: "#98a2b3" },
    PENDING: { bg: "#fff7e8", color: "#a66a00", dot: "#e6a23c" },
  };

  const color = colors[value] || colors.PENDING;

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 7,
        padding: "5px 10px",
        borderRadius: 20,
        background: color.bg,
        color: color.color,
        fontSize: 10,
        fontWeight: 750,
        letterSpacing: ".025em",
        whiteSpace: "nowrap",
      }}
    >
      <span
        style={{
          width: 6,
          height: 6,
          borderRadius: "50%",
          background: color.dot,
          boxShadow: `0 0 0 3px ${color.bg}`,
        }}
      />
      {value}
    </span>
  );
}

function formatDate(value: string | null) {
  if (!value) return "—";

  return new Date(value).toLocaleString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function StatCard({
  label,
  value,
  color,
  icon,
}: {
  label: string;
  value: number;
  color: string;
  icon: string;
}) {
  return (
    <section
      style={{
        ...styles.panel,
        padding: "19px 20px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
        minWidth: 0,
        transition: "transform .2s ease, box-shadow .2s ease",
      }}
    >
      <div>
        <div
          style={{
            color: "#8791a2",
            fontSize: 12,
            fontWeight: 600,
          }}
        >
          {label}
        </div>
        <div
          style={{
            color,
            fontSize: 29,
            fontWeight: 750,
            letterSpacing: "-1px",
            marginTop: 8,
            lineHeight: 1,
          }}
        >
          {value}
        </div>
      </div>

      <div
        style={{
          width: 43,
          height: 43,
          borderRadius: 12,
          background: `${color}12`,
          color,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 19,
          fontWeight: 700,
        }}
      >
        {icon}
      </div>
    </section>
  );
}

export default function TrustPositifView() {
  const [domains, setDomains] = useState<Domain[]>([]);
  const [total, setTotal] = useState(0);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [trustStatus, setTrustStatus] = useState("");
  const [page, setPage] = useState(1);

  const loadDomains = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "10",
        sortBy: "updatedAt",
        sortOrder: "desc",
      });

      if (search.trim()) params.set("search", search.trim());
      if (trustStatus) params.set("trustStatus", trustStatus);

      const response = await fetch(`/api/domains?${params.toString()}`, {
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to load domains");
      }

      setDomains(Array.isArray(result.data) ? result.data : []);
      setTotal(result.total ?? 0);
      setPagination(result.pagination ?? null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load domains"
      );
    } finally {
      setLoading(false);
    }
  }, [page, search, trustStatus]);

  useEffect(() => {
    loadDomains();
  }, [loadDomains]);

  const allowedCount = domains.filter(
    (domain) => domain.trustStatus === "ALLOWED"
  ).length;

  const blockedCount = domains.filter(
    (domain) => domain.trustStatus === "BLOCKED"
  ).length;

  const pendingCount = domains.filter(
    (domain) => domain.trustStatus === "PENDING"
  ).length;

  return (
    <div style={styles.page}>
      {/* Page heading */}
      <div style={styles.heading}>
        <div>
          <h1 style={styles.title}>TrustPositif</h1>
          <p style={styles.subtitle}>
            Monitor TrustPositif status for your registered domains.
          </p>
        </div>

       
      </div>

      {/* Error */}
      {error && (
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            padding: "13px 16px",
            borderRadius: 11,
            border: "1px solid #fecaca",
            background: "#fff5f5",
            color: "#c63838",
            fontSize: 12,
          }}
        >
          <span>{error}</span>
          <button
            onClick={() => setError("")}
            style={{
              border: 0,
              background: "transparent",
              color: "#c63838",
              cursor: "pointer",
              fontWeight: 700,
            }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Statistics */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
          gap: 14,
        }}
      >
        <StatCard
          label="Allowed Domains"
          value={allowedCount}
          color="#16834a"
          icon="✓"
        />
        <StatCard
          label="Blocked Domains"
          value={blockedCount}
          color="#d04444"
          icon="!"
        />
        <StatCard
          label="Pending Checks"
          value={pendingCount}
          color="#c58a22"
          icon="◷"
        />
      </div>

      {/* Search and filters */}
      <section
        style={{
          ...styles.panel,
          padding: 16,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 11,
            flexWrap: "wrap",
          }}
        >
          <div
            style={{
              flex: "1 1 240px",
              position: "relative",
            }}
          >
            <span
              style={{
                position: "absolute",
                left: 13,
                top: "50%",
                transform: "translateY(-50%)",
                color: "#98a2b3",
                fontSize: 15,
                pointerEvents: "none",
              }}
            >
              ⌕
            </span>

            <input
              style={{
                ...styles.input,
                paddingLeft: 37,
              }}
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search domains..."
            />
          </div>

          <select
            style={{
              ...styles.input,
              width: "auto",
              minWidth: 190,
              cursor: "pointer",
            }}
            value={trustStatus}
            onChange={(event) => {
              setTrustStatus(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All TrustPositif statuses</option>
            <option value="ALLOWED">Allowed</option>
            <option value="BLOCKED">Blocked</option>
            <option value="PENDING">Pending</option>
          </select>

          <button
            style={{
              ...styles.button,
              height: 42,
              opacity: loading ? 0.6 : 1,
            }}
            onClick={loadDomains}
            disabled={loading}
          >
            Refresh
          </button>
        </div>
      </section>

      {/* Domain table */}
      <section
        style={{
          ...styles.panel,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 12,
            padding: "20px 21px",
            borderBottom: "1px solid #edf0f4",
          }}
        >
          <div>
            <h2
              style={{
                fontSize: 14,
                fontWeight: 750,
                color: "#253047",
                margin: 0,
              }}
            >
              TrustPositif Domain List
            </h2>
            <p
              style={{
                fontSize: 11,
                color: "#98a2b3",
                marginTop: 6,
              }}
            >
              {total} registered domain{total === 1 ? "" : "s"}
            </p>
          </div>

          <div
            style={{
              padding: "6px 10px",
              borderRadius: 8,
              background: "#f5f7fa",
              color: "#778195",
              fontSize: 11,
              fontWeight: 650,
            }}
          >
            Page {pagination?.page ?? page} of {pagination?.totalPages ?? 1}
          </div>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table
            style={{
              width: "100%",
              minWidth: 650,
              borderCollapse: "collapse",
              textAlign: "left",
            }}
          >
            <thead>
              <tr style={{ background: "#fafbfd" }}>
                {[
                  "DOMAIN",
                  "DOMAIN STATUS",
                  "TRUSTPOSITIF",
                  "LAST CHECKED",
                ].map((heading) => (
                  <th
                    key={heading}
                    style={{
                      padding: "13px 20px",
                      color: "#929bad",
                      fontSize: 10,
                      fontWeight: 750,
                      letterSpacing: ".07em",
                      borderBottom: "1px solid #edf0f4",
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
                    colSpan={4}
                    style={{
                      padding: 48,
                      textAlign: "center",
                      color: "#98a2b3",
                      fontSize: 12,
                    }}
                  >
                    <div style={{ fontSize: 22, marginBottom: 10 }}>◌</div>
                    Loading domains...
                  </td>
                </tr>
              ) : domains.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    style={{
                      padding: 48,
                      textAlign: "center",
                      color: "#98a2b3",
                      fontSize: 12,
                    }}
                  >
                    <div style={{ fontSize: 24, marginBottom: 10 }}>⌕</div>
                    No domains found. Add a domain or adjust your filters.
                  </td>
                </tr>
              ) : (
                domains.map((domain) => (
                  <tr
                    key={domain.id}
                    style={{
                      borderBottom: "1px solid #f0f2f5",
                      transition: "background .15s ease",
                    }}
                    onMouseEnter={(event) => {
                      event.currentTarget.style.background = "#fafbfd";
                    }}
                    onMouseLeave={(event) => {
                      event.currentTarget.style.background = "#ffffff";
                    }}
                  >
                    <td
                      style={{
                        padding: "16px 20px",
                        color: "#253047",
                        fontSize: 12,
                        fontWeight: 650,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {domain.domain}
                    </td>

                    <td style={{ padding: "16px 20px" }}>
                      <Badge value={domain.status} />
                    </td>

                    <td style={{ padding: "16px 20px" }}>
                      <Badge value={domain.trustStatus} />
                    </td>

                    <td
                      style={{
                        padding: "16px 20px",
                        color: "#8993a5",
                        fontSize: 11,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {formatDate(domain.lastTrustCheckedAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 12,
            padding: "15px 20px",
            borderTop: "1px solid #edf0f4",
          }}
        >
          <span
            style={{
              color: "#8993a5",
              fontSize: 11,
            }}
          >
            Showing {domains.length ? (page - 1) * 10 + 1 : 0}–
            {(page - 1) * 10 + domains.length} of {total}
          </span>

          <div style={{ display: "flex", gap: 8 }}>
            <button
              style={{
                ...styles.button,
                padding: "8px 13px",
                opacity:
                  !pagination?.hasPreviousPage || loading ? 0.45 : 1,
                cursor:
                  !pagination?.hasPreviousPage || loading
                    ? "not-allowed"
                    : "pointer",
              }}
              disabled={!pagination?.hasPreviousPage || loading}
              onClick={() =>
                setPage((current) => Math.max(1, current - 1))
              }
            >
              ← Previous
            </button>

            <button
              style={{
                ...styles.button,
                padding: "8px 13px",
                opacity: !pagination?.hasNextPage || loading ? 0.45 : 1,
                cursor:
                  !pagination?.hasNextPage || loading
                    ? "not-allowed"
                    : "pointer",
              }}
              disabled={!pagination?.hasNextPage || loading}
              onClick={() => setPage((current) => current + 1)}
            >
              Next →
            </button>
          </div>
        </div>
      </section>

      <style jsx>{`
        @keyframes spin {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }

        input:focus,
        select:focus {
          border-color: #91a8f5 !important;
          box-shadow: 0 0 0 3px rgba(83, 112, 230, 0.09);
          background: #ffffff !important;
        }

        button:focus-visible {
          outline: 3px solid rgba(83, 112, 230, 0.18);
          outline-offset: 2px;
        }
      `}</style>
    </div>
  );
}
