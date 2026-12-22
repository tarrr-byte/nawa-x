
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

const inputStyle = {
  width: "100%",
  minWidth: 0,
  padding: "11px 13px",
  border: "1px solid #dce2ea",
  borderRadius: 9,
  background: "#fff",
  color: "#172033",
  fontSize: 13,
  outline: "none",
} as const;

const buttonStyle = {
  border: "1px solid #dce2ea",
  borderRadius: 9,
  padding: "10px 14px",
  background: "#fff",
  color: "#344054",
  fontSize: 13,
  fontWeight: 600,
  cursor: "pointer",
} as const;

function Badge({ value }: { value: string }) {
  const colors: Record<string, { bg: string; color: string; dot: string }> = {
    ACTIVE: { bg: "#e9f8ef", color: "#16834a", dot: "#22a05a" },
    ALLOWED: { bg: "#e9f8ef", color: "#16834a", dot: "#22a05a" },
    BLOCKED: { bg: "#fff0f0", color: "#c63838", dot: "#e34d4d" },
    INACTIVE: { bg: "#f0f2f5", color: "#667085", dot: "#98a2b3" },
    PENDING: { bg: "#fff7e6", color: "#a66a00", dot: "#e6a23c" },
  };

  const color = colors[value] || colors.PENDING;

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        padding: "5px 9px",
        borderRadius: 20,
        background: color.bg,
        color: color.color,
        fontSize: 10,
        fontWeight: 700,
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
      setError(err instanceof Error ? err.message : "Unable to load domains");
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
    <div>
      <div className="page-heading">
        <div>
          <div className="eyebrow">MONITORING</div>
          <h1>TrustPositif</h1>
          <p>Monitor TrustPositif status for your registered domains.</p>
        </div>
        <button
          style={buttonStyle}
          onClick={loadDomains}
          disabled={loading}
        >
          {loading ? "Loading..." : "↻ Refresh"}
        </button>
      </div>

      {error && (
        <div className="error-banner" style={{ marginBottom: 16 }}>
          {error}
          <button onClick={() => setError("")}>Dismiss</button>
        </div>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
          gap: 12,
          marginBottom: 18,
        }}
      >
        {[
          { label: "Allowed", value: allowedCount, color: "#16834a" },
          { label: "Blocked", value: blockedCount, color: "#c63838" },
          { label: "Pending", value: pendingCount, color: "#a66a00" },
        ].map((item) => (
          <section className="panel" key={item.label} style={{ padding: 18 }}>
            <div style={{ color: "#667085", fontSize: 12, fontWeight: 600 }}>
              {item.label}
            </div>
            <div
              style={{
                color: item.color,
                fontSize: 26,
                fontWeight: 750,
                marginTop: 7,
              }}
            >
              {item.value}
            </div>
          </section>
        ))}
      </div>

      <section className="panel" style={{ padding: 20, marginBottom: 18 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            flexWrap: "wrap",
          }}
        >
          <input
            style={{ ...inputStyle, flex: 1, minWidth: 180 }}
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Search domains..."
          />

          <select
            style={{ ...inputStyle, width: "auto", minWidth: 170, cursor: "pointer" }}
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
            style={buttonStyle}
            onClick={loadDomains}
            disabled={loading}
          >
            Refresh
          </button>
        </div>
      </section>

      <section className="panel" style={{ overflow: "hidden" }}>
        <div
          className="panel-header"
          style={{ padding: "20px 20px 14px" }}
        >
          <div>
            <h2>TrustPositif Domain List</h2>
            <p>{total} registered domain{total === 1 ? "" : "s"}</p>
          </div>
          <span style={{ color: "#667085", fontSize: 12 }}>
            Page {pagination?.page ?? page} of {pagination?.totalPages ?? 1}
          </span>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table
            className="domain-table"
            style={{ minWidth: 650, width: "100%" }}
          >
            <thead>
              <tr>
                <th>DOMAIN</th>
                <th>DOMAIN STATUS</th>
                <th>TRUSTPOSITIF</th>
                <th>LAST CHECKED</th>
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
                    No domains found. Add a domain or adjust your filters.
                  </td>
                </tr>
              ) : (
                domains.map((domain) => (
                  <tr key={domain.id}>
                    <td className="domain-name">{domain.domain}</td>
                    <td><Badge value={domain.status} /></td>
                    <td><Badge value={domain.trustStatus} /></td>
                    <td className="date-cell">
                      {formatDate(domain.lastTrustCheckedAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 12,
            padding: 18,
            borderTop: "1px solid #edf0f4",
          }}
        >
          <span style={{ color: "#667085", fontSize: 12 }}>
            Showing {domains.length ? (page - 1) * 10 + 1 : 0}–
            {(page - 1) * 10 + domains.length} of {total}
          </span>

          <div style={{ display: "flex", gap: 8 }}>
            <button
              style={buttonStyle}
              disabled={!pagination?.hasPreviousPage || loading}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              Previous
            </button>
            <button
              style={buttonStyle}
              disabled={!pagination?.hasNextPage || loading}
              onClick={() => setPage((current) => current + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
