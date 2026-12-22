
"use client";

import { useCallback, useEffect, useState } from "react";

type Domain = {
  id: string;
  domain: string;
  status: "ACTIVE" | "INACTIVE";
  trustStatus: "ALLOWED" | "BLOCKED" | "PENDING";
  nawalaStatus: "ALLOWED" | "BLOCKED" | "PENDING" | "UNKNOWN";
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
    UNKNOWN: { bg: "#f0f2f5", color: "#667085", dot: "#98a2b3" },
  };

  const color = colors[value] || colors.UNKNOWN;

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

function formatDate(value: string) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function DomainsView() {
  const [domains, setDomains] = useState<Domain[]>([]);
  const [total, setTotal] = useState(0);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [checkingDomainId, setCheckingDomainId] = useState<string | null>(null);
  const [checkingAll, setCheckingAll] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [trustStatus, setTrustStatus] = useState("");
  const [nawalaStatus, setNawalaStatus] = useState("");
  const [sortBy, setSortBy] = useState("updatedAt");
  const [sortOrder, setSortOrder] = useState("desc");
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Domain | null>(null);
  const [domainInput, setDomainInput] = useState("");
  const [statusInput, setStatusInput] = useState<"ACTIVE" | "INACTIVE">("ACTIVE");

  const loadDomains = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "10",
        sortBy,
        sortOrder,
      });

      if (search.trim()) params.set("search", search.trim());
      if (status) params.set("status", status);
      if (trustStatus) params.set("trustStatus", trustStatus);
      if (nawalaStatus) params.set("nawalaStatus", nawalaStatus);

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
  }, [page, search, status, trustStatus, nawalaStatus, sortBy, sortOrder]);

  useEffect(() => {
    loadDomains();
  }, [loadDomains]);

  function openAddModal() {
    setEditing(null);
    setDomainInput("");
    setStatusInput("ACTIVE");
    setError("");
    setModalOpen(true);
  }

  function openEditModal(domain: Domain) {
    setEditing(domain);
    setDomainInput(domain.domain);
    setStatusInput(domain.status);
    setError("");
    setModalOpen(true);
  }

  async function saveDomain(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch(
        editing ? `/api/domains/${editing.id}` : "/api/domains",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            editing
              ? { domain: domainInput, status: statusInput }
              : { domain: domainInput }
          ),
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to save domain");
      }

      setModalOpen(false);
      setNotice(editing ? "Domain updated successfully." : "Domain added successfully.");
      setPage(1);
      await loadDomains();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save domain");
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(domain: Domain) {
    const nextStatus = domain.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";

    setError("");
    setNotice("");

    try {
      const response = await fetch(`/api/domains/${domain.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to update domain status");
      }

      setNotice(`${domain.domain} is now ${nextStatus}.`);
      await loadDomains();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update status");
    }
  }

  async function deleteDomain(domain: Domain) {
   
    setError("");
    setNotice("");

    try {
      const response = await fetch(`/api/domains/${domain.id}`, {
        method: "DELETE",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to delete domain");
      }

      if (domains.length === 1 && page > 1) setPage((current) => current - 1);
      setNotice(`${domain.domain} deleted successfully.`);
      await loadDomains();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete domain");
    }
  }

  const selectStyle = { ...inputStyle, cursor: "pointer" };

  async function checkNawala(domain: Domain) {
  setCheckingDomainId(domain.id);
  setError("");
  setNotice("");

  try {
    const response = await fetch("/api/nawala-check", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        domain: domain.domain,
      }),
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Nawala check failed");
    }

    const data = result.data;

    setNotice(
      `Nawala check completed for ${domain.domain}. Result: ${data.savedStatus}. Attempts: ${data.attempts}.`
    );

    await loadDomains();
  } catch (err) {
    setError(
      err instanceof Error ? err.message : "Unable to check Nawala"
    );
  } finally {
    setCheckingDomainId(null);
  }
}


async function checkAllNawala() {
  if (checkingAll || checkingDomainId) return;

  setCheckingAll(true);
  setError("");
  setNotice("");

  try {
    const response = await fetch("/api/nawala-check-all", {
      method: "POST",
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Check All failed");
    }

    const data = result.data;

    setNotice(
      `Check All selesai. Diperiksa: ${data.checked}. Gagal diproses: ${data.failed}.`
    );

    await loadDomains();
  } catch (err) {
    setError(
      err instanceof Error ? err.message : "Unable to run Check All"
    );
  } finally {
    setCheckingAll(false);
  }
}


  return (
    <div>
      <div className="page-heading">
        <div>
          <div className="eyebrow">MANAGEMENT</div>
          <h1>Domains</h1>
          <p>Manage your registered domains and monitoring status.</p>
        </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <button
              style={{
                ...buttonStyle,
                height: 42,
                padding: "0 16px",
                fontSize: 13,
                fontWeight: 600,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                boxSizing: "border-box",
              }}
              onClick={checkAllNawala}
              disabled={checkingAll || checkingDomainId !== null}
            >
              {checkingAll ? "Checking All..." : "Check All"}
            </button>
          
            <button className="button-primary" onClick={openAddModal}>
              + Add Domain
            </button>
          </div>
      </div>

      {notice && (
        <div style={{ padding: 13, marginBottom: 16, borderRadius: 9, background: "#eaf8ef", color: "#187744", fontSize: 13 }}>
          {notice}
          <button onClick={() => setNotice("")} style={{ float: "right", border: 0, background: "transparent", cursor: "pointer", color: "inherit" }}>×</button>
        </div>
      )}

      {error && (
        <div className="error-banner" style={{ marginBottom: 16 }}>
          {error}
          <button onClick={() => setError("")}>Dismiss</button>
        </div>
      )}

      <section className="panel" style={{ padding: 20, marginBottom: 18 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
          <div style={{ flex: 1, position: "relative" }}>
            <input
              style={inputStyle}
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search domains..."
            />
          </div>
          <button style={buttonStyle} onClick={loadDomains} disabled={loading}>
            ↻ Refresh
          </button>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(155px, 1fr))", gap: 10 }}>
          <select style={selectStyle} value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
            <option value="">All domain statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>

          <select style={selectStyle} value={trustStatus} onChange={(event) => { setTrustStatus(event.target.value); setPage(1); }}>
            <option value="">All TrustPositif</option>
            <option value="ALLOWED">Allowed</option>
            <option value="BLOCKED">Blocked</option>
            <option value="PENDING">Pending</option>
          </select>

          <select style={selectStyle} value={nawalaStatus} onChange={(event) => { setNawalaStatus(event.target.value); setPage(1); }}>
            <option value="">All Nawala statuses</option>
            <option value="ALLOWED">Allowed</option>
            <option value="BLOCKED">Blocked</option>
            <option value="PENDING">Pending</option>
            <option value="UNKNOWN">Unknown</option>
          </select>

          <select style={selectStyle} value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
            <option value="updatedAt">Sort: Last updated</option>
            <option value="createdAt">Sort: Date added</option>
            <option value="domain">Sort: Domain name</option>
          </select>

          <select style={selectStyle} value={sortOrder} onChange={(event) => setSortOrder(event.target.value)}>
            <option value="desc">Descending</option>
            <option value="asc">Ascending</option>
          </select>
        </div>
      </section>

      <section className="panel" style={{ overflow: "hidden" }}>
        <div className="panel-header" style={{ padding: "20px 20px 14px" }}>
          <div>
            <h2>Domain List</h2>
            <p>{total} registered domain{total === 1 ? "" : "s"}</p>
          </div>
          <span style={{ color: "#667085", fontSize: 12 }}>Page {pagination?.page ?? page} of {pagination?.totalPages ?? 1}</span>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table className="domain-table" style={{ minWidth: 790, width: "100%" }}>
            <thead>
              <tr>
                <th>DOMAIN</th>
                <th>STATUS</th>
                <th>TRUSTPOSITIF</th>
                <th>NAWALA</th>
                <th>LAST UPDATED</th>
                <th style={{ textAlign: "right" }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="table-empty">Loading domains...</td></tr>
              ) : domains.length === 0 ? (
                <tr>
                  <td colSpan={6} className="table-empty">
                    No domains found. Add a domain or adjust your filters.
                  </td>
                </tr>
              ) : (
                domains.map((domain) => (
                  <tr key={domain.id}>
                    <td className="domain-name">{domain.domain}</td>
                    <td><Badge value={domain.status} /></td>
                    <td><Badge value={domain.trustStatus} /></td>
                    <td><Badge value={domain.nawalaStatus} /></td>
                    <td className="date-cell">{formatDate(domain.updatedAt)}</td>
                    <td>
                      <div style={{ display: "flex", justifyContent: "flex-end", gap: 6 }}>
                        <button
                           style={{
                             ...buttonStyle,
                             color: "#2563eb",
                             borderColor: "#bfdbfe",
                           }}
                           disabled={checkingAll || checkingDomainId !== null}
                           onClick={() => checkNawala(domain)}
                         >
                           {checkingAll
                             ? "Batch Running..."
                             : checkingDomainId === domain.id
                               ? "Checking..."
                               : "Check Nawala"}
                         </button>
                        <button style={buttonStyle} onClick={() => openEditModal(domain)}>Edit</button>
                        <button style={buttonStyle} onClick={() => toggleStatus(domain)}>
                          {domain.status === "ACTIVE" ? "Disable" : "Enable"}
                        </button>
                        <button
                          style={{ ...buttonStyle, color: "#c63838", borderColor: "#f1caca" }}
                          onClick={() => deleteDomain(domain)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, padding: 18, borderTop: "1px solid #edf0f4" }}>
          <span style={{ color: "#667085", fontSize: 12 }}>
            Showing {domains.length ? (page - 1) * 10 + 1 : 0}–{(page - 1) * 10 + domains.length} of {total}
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

      {modalOpen && (
        <div
          onClick={() => !saving && setModalOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 100,
            background: "rgba(15, 23, 42, .48)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 18,
          }}
        >
          <div
            onClick={(event) => event.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 460,
              background: "#fff",
              borderRadius: 16,
              padding: 25,
              boxShadow: "0 24px 70px rgba(0,0,0,.2)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 7 }}>
              <h2 style={{ margin: 0, fontSize: 19, color: "#172033" }}>
                {editing ? "Edit Domain" : "Add New Domain"}
              </h2>
              <button
                onClick={() => setModalOpen(false)}
                disabled={saving}
                style={{ border: 0, background: "transparent", fontSize: 23, color: "#667085", cursor: "pointer" }}
              >
                ×
              </button>
            </div>

            <p style={{ color: "#667085", fontSize: 13, margin: "0 0 22px" }}>
              {editing ? "Update the domain details below." : "Enter a domain name to add it to your manager."}
            </p>

            <form onSubmit={saveDomain}>
              <label style={{ display: "block", color: "#344054", fontSize: 12, fontWeight: 700, marginBottom: 7 }}>
                DOMAIN NAME
              </label>
              <input
                autoFocus
                required
                style={inputStyle}
                value={domainInput}
                onChange={(event) => setDomainInput(event.target.value)}
                placeholder="example.com"
              />

              {editing && (
                <>
                  <label style={{ display: "block", color: "#344054", fontSize: 12, fontWeight: 700, margin: "17px 0 7px" }}>
                    DOMAIN STATUS
                  </label>
                  <select
                    style={selectStyle}
                    value={statusInput}
                    onChange={(event) => setStatusInput(event.target.value as "ACTIVE" | "INACTIVE")}
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                  </select>
                </>
              )}

              {error && (
                <p style={{ color: "#c63838", fontSize: 12, marginTop: 12 }}>{error}</p>
              )}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 9, marginTop: 24 }}>
                <button
                  type="button"
                  style={buttonStyle}
                  disabled={saving}
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </button>
                <button className="button-primary" type="submit" disabled={saving}>
                  {saving ? "Saving..." : editing ? "Save Changes" : "Add Domain"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
