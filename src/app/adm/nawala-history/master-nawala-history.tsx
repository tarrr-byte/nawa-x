
"use client";

import { useCallback, useEffect, useState } from "react";

type HistoryRecord = {
  id: string;
  tenantId: string | null;
  status: "ALLOWED" | "BLOCKED" | "PENDING" | "UNKNOWN";
  source: "MANUAL" | "AUTOMATIC";
  resolutionSource: "KOMDIGI" | "SNAPSHOT" | "UNRESOLVED";
  snapshotVersion: string | null;
  checkedAt: string;
  tenant: {
    id: string;
    name: string;
    email: string;
  } | null;
  domain: {
    id: string;
    domain: string;
    nawalaStatus: string;
  };
  _count: {
    attempts: number;
  };
};

type TenantOption = {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  createdAt: string;
};

type Attempt = {
  id: string;
  attempt: number;
  result: "ALLOWED" | "BLOCKED" | "TIMEOUT" | "ERROR";
  source: "MANUAL" | "AUTOMATIC";
  responseDetail: string | null;
  checkedAt: string;
};

type HistoryDetail = HistoryRecord & {
  attempts: Attempt[];
};

type Pagination = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

const controlStyle: React.CSSProperties = {
  height: 38,
  padding: "0 11px",
  border: "1px solid #dfe5ef",
  borderRadius: 8,
  background: "#fff",
  color: "#34435c",
  fontSize: 12,
  minWidth: 140,
};

const buttonStyle: React.CSSProperties = {
  border: "1px solid #dfe5ef",
  borderRadius: 8,
  background: "#fff",
  color: "#34435c",
  padding: "8px 12px",
  fontSize: 12,
  cursor: "pointer",
};

function formatDate(value: string | null | undefined) {
  if (!value) return "—";

  return new Date(value).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function statusStyle(status: string): React.CSSProperties {
  const styles: Record<string, React.CSSProperties> = {
    ALLOWED: {
      background: "#e8f7ef",
      color: "#16834b",
    },
    BLOCKED: {
      background: "#fff0f0",
      color: "#c43c3c",
    },
    UNKNOWN: {
      background: "#f1f3f7",
      color: "#64748b",
    },
    PENDING: {
      background: "#fff7e6",
      color: "#a56a13",
    },
    TIMEOUT: {
      background: "#fff4e8",
      color: "#b66b20",
    },
    ERROR: {
      background: "#fff0f0",
      color: "#c43c3c",
    },
    KOMDIGI: {
      background: "#eaf1ff",
      color: "#3565b5",
    },
    SNAPSHOT: {
      background: "#f0ebff",
      color: "#7350b5",
    },
    UNRESOLVED: {
      background: "#f1f3f7",
      color: "#64748b",
    },
  };

  return {
    display: "inline-block",
    padding: "4px 8px",
    borderRadius: 6,
    fontSize: 10,
    fontWeight: 700,
    letterSpacing: ".2px",
    whiteSpace: "nowrap",
    ...styles[status],
  };
}

function Status({ value }: { value: string }) {
  return <span style={statusStyle(value)}>{value}</span>;
}

export default function MasterNawalaHistory() {
  const [records, setRecords] = useState<HistoryRecord[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    page: 1,
    pageSize: 30,
    total: 0,
    totalPages: 0,
  });

  const [domainInput, setDomainInput] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sourceFilter, setSourceFilter] = useState("");
  const [resolutionFilter, setResolutionFilter] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<HistoryDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");

  const [tenantInput, setTenantInput] = useState("");
  const [selectedTenant, setSelectedTenant] =
    useState<TenantOption | null>(null);

  const [tenantOptions, setTenantOptions] =
    useState<TenantOption[]>([]);

  const [tenantSearchLoading, setTenantSearchLoading] =
    useState(false);

  const [showTenantOptions, setShowTenantOptions] =
    useState(false);

  // Tenant search
  useEffect(() => {
    const query = tenantInput.trim();

    if (selectedTenant || query.length < 2) {
      setTenantOptions([]);
      setShowTenantOptions(false);
      setTenantSearchLoading(false);
      return;
    }

    const controller = new AbortController();

    const timer = setTimeout(async () => {
      setTenantSearchLoading(true);

      try {
        const response = await fetch(
          `/api/master/nawala-history/tenants?q=${encodeURIComponent(query)}`,
          {
            cache: "no-store",
            signal: controller.signal,
          }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error("Unable to search tenants.");
        }

        setTenantOptions(result.data);
        setShowTenantOptions(true);
      } catch (error) {
        if (
          error instanceof Error &&
          error.name !== "AbortError"
        ) {
          console.error("Tenant search error:", error);
        }
      } finally {
        if (!controller.signal.aborted) {
          setTenantSearchLoading(false);
        }
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [tenantInput, selectedTenant]);

  // Load records
  const loadRecords = useCallback(
    async (
      page = 1,
      tenantId = selectedTenant?.id
    ) => {
      if (!tenantId) {
        setRecords([]);
        return;
      }

      setLoading(true);
      setError("");

      try {
        const params = new URLSearchParams({
          page: String(page),
          pageSize: "30",
          tenantId,
        });

        if (domainInput.trim()) {
          params.set("domain", domainInput.trim());
        }

        if (statusFilter) params.set("status", statusFilter);
        if (sourceFilter) params.set("source", sourceFilter);

        if (resolutionFilter) {
          params.set("resolutionSource", resolutionFilter);
        }

        const response = await fetch(
          `/api/master/nawala-history?${params.toString()}`,
          { cache: "no-store" }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || "Unable to load Nawala history."
          );
        }

        setRecords(result.data);
        setPagination(result.pagination);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Unable to load Nawala history."
        );
      } finally {
        setLoading(false);
      }
    },
    [
      selectedTenant?.id,
      domainInput,
      statusFilter,
      sourceFilter,
      resolutionFilter,
    ]
  );

  function selectTenant(tenant: TenantOption) {
    setSelectedTenant(tenant);
    setTenantInput(`${tenant.name} (${tenant.email})`);
    setTenantOptions([]);
    setShowTenantOptions(false);

    setRecords([]);
    setError("");

    setPagination({
      page: 1,
      pageSize: 30,
      total: 0,
      totalPages: 0,
    });

    // Immediately load the selected tenant's history
    void loadRecords(1, tenant.id);
  }

  function clearTenant() {
    setSelectedTenant(null);
    setTenantInput("");
    setTenantOptions([]);
    setShowTenantOptions(false);
    setRecords([]);
    setError("");
    setLoading(false);

    setPagination({
      page: 1,
      pageSize: 30,
      total: 0,
      totalPages: 0,
    });
  }

  async function openDetail(id: string) {
    setSelectedId(id);
    setDetail(null);
    setDetailError("");
    setDetailLoading(true);

    try {
      const response = await fetch(
        `/api/master/nawala-history/${id}`,
        { cache: "no-store" }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Unable to load check details."
        );
      }

      setDetail(result.data);
    } catch (err) {
      setDetailError(
        err instanceof Error
          ? err.message
          : "Unable to load check details."
      );
    } finally {
      setDetailLoading(false);
    }
  }

  function closeDetail() {
    setSelectedId(null);
    setDetail(null);
    setDetailError("");
  }

  return (
    <>
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>Nawala Check Records</h2>
            <p>
              All tenant check runs, including manual and automatic checks.
            </p>
          </div>

          <button
            type="button"
            style={buttonStyle}
            onClick={() => void loadRecords(pagination.page)}
            disabled={!selectedTenant || loading}
          >
            {loading ? "Loading..." : "Refresh"}
          </button>
        </div>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 10,
            padding: "0 20px 18px",
            alignItems: "center",
          }}
        >
          <div
            style={{
              position: "relative",
              flex: "1 1 180px",
            }}
          >
            <input
              value={tenantInput}
              onChange={(event) => {
                setTenantInput(event.target.value);
                setSelectedTenant(null);
                setRecords([]);
                setError("");
                setPagination({
                  page: 1,
                  pageSize: 30,
                  total: 0,
                  totalPages: 0,
                });
              }}
              onFocus={() => {
                if (tenantOptions.length > 0 && !selectedTenant) {
                  setShowTenantOptions(true);
                }
              }}
              placeholder="Search user name / email..."
              style={{
                ...controlStyle,
                width: "100%",
                boxSizing: "border-box",
              }}
            />

            {showTenantOptions && !selectedTenant && (
              <div
                style={{
                  position: "absolute",
                  top: "calc(100% + 5px)",
                  left: 0,
                  right: 0,
                  zIndex: 20,
                  background: "#fff",
                  border: "1px solid #dfe5ef",
                  borderRadius: 8,
                  boxShadow: "0 8px 24px rgba(15,23,42,0.10)",
                  overflow: "hidden",
                }}
              >
                {tenantSearchLoading ? (
                  <div style={{ padding: 12, fontSize: 12 }}>
                    Searching tenants...
                  </div>
                ) : tenantOptions.length === 0 ? (
                  <div
                    style={{
                      padding: 12,
                      fontSize: 12,
                      color: "#8995a8",
                    }}
                  >
                    No tenants found.
                  </div>
                ) : (
                  tenantOptions.map((tenant) => (
                    <button
                      key={tenant.id}
                      type="button"
                      onClick={() => selectTenant(tenant)}
                      style={{
                        display: "block",
                        width: "100%",
                        padding: "10px 12px",
                        border: 0,
                        borderBottom: "1px solid #edf1f6",
                        background: "#fff",
                        textAlign: "left",
                        cursor: "pointer",
                      }}
                    >
                      <div
                        style={{
                          fontSize: 12,
                          fontWeight: 650,
                          color: "#34435c",
                        }}
                      >
                        {tenant.name}
                      </div>
                      <div
                        style={{
                          fontSize: 11,
                          color: "#8995a8",
                          marginTop: 3,
                        }}
                      >
                        {tenant.email}
                      </div>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          <input
            value={domainInput}
            onChange={(event) => setDomainInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && selectedTenant) {
                void loadRecords(1);
              }
            }}
            placeholder="Search domain..."
            style={{ ...controlStyle, flex: "1 1 180px" }}
            disabled={!selectedTenant}
          />

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            style={controlStyle}
            disabled={!selectedTenant}
          >
            <option value="">All Results</option>
            <option value="ALLOWED">Allowed</option>
            <option value="BLOCKED">Blocked</option>
            <option value="UNKNOWN">Unknown</option>
            <option value="PENDING">Pending</option>
          </select>

          <select
            value={sourceFilter}
            onChange={(event) => setSourceFilter(event.target.value)}
            style={controlStyle}
            disabled={!selectedTenant}
          >
            <option value="">All Sources</option>
            <option value="MANUAL">Manual</option>
            <option value="AUTOMATIC">Automatic</option>
          </select>

          <select
            value={resolutionFilter}
            onChange={(event) => setResolutionFilter(event.target.value)}
            style={controlStyle}
            disabled={!selectedTenant}
          >
            <option value="">All Resolutions</option>
            <option value="KOMDIGI">Komdigi</option>
            <option value="SNAPSHOT">Snapshot</option>
            <option value="UNRESOLVED">Unresolved</option>
          </select>

          {selectedTenant && (
            <button
              type="button"
              style={buttonStyle}
              onClick={clearTenant}
            >
              Clear User
            </button>
          )}

          <button
            type="button"
            style={{
              ...buttonStyle,
              background: "#263b60",
              color: "#fff",
              borderColor: "#263b60",
            }}
            disabled={!selectedTenant || loading}
            onClick={() => void loadRecords(1)}
          >
            Search
          </button>
        </div>

        <div className="dashboard-monitoring-history">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th align="left">Tenant</th>
                  <th align="left">Domain</th>
                  <th align="left">Result</th>
                  <th align="left">Source</th>
                  <th align="left">Resolution</th>
                  <th align="left">Attempts</th>
                  <th align="left">Checked At</th>
                  <th align="right">Details</th>
                </tr>
              </thead>

              <tbody>
                {!selectedTenant ? (
                  <tr>
                    <td colSpan={8}>
                      Select a tenant to view Nawala check records.
                    </td>
                  </tr>
                ) : loading ? (
                  <tr>
                    <td colSpan={8}>
                      Loading Nawala history...
                    </td>
                  </tr>
                ) : error ? (
                  <tr>
                    <td colSpan={8}>
                      <p className="platform-feedback platform-feedback-error">
                        {error}
                      </p>
                    </td>
                  </tr>
                ) : records.length === 0 ? (
                  <tr>
                    <td colSpan={8}>
                      No Nawala check records found.
                    </td>
                  </tr>
                ) : (
                  records.map((record) => (
                    <tr key={record.id}>
                      <td>
                        <div style={{ fontWeight: 650, color: "#34435c" }}>
                          {record.tenant?.name || "Legacy / Unknown"}
                        </div>
                        <div style={{ color: "#8995a8", marginTop: 3 }}>
                          {record.tenant?.email || "No tenant attribution"}
                        </div>
                      </td>

                      <td style={{ fontWeight: 650, color: "#34435c" }}>
                        {record.domain.domain}
                      </td>

                      <td><Status value={record.status} /></td>

                      <td>{record.source}</td>

                      <td>
                        <Status value={record.resolutionSource} />
                        {record.snapshotVersion && (
                          <div style={{ marginTop: 4, color: "#8995a8" }}>
                            {record.snapshotVersion}
                          </div>
                        )}
                      </td>

                      <td>{record._count.attempts}</td>

                      <td>{formatDate(record.checkedAt)}</td>

                      <td align="right">
                        <button
                          type="button"
                          style={buttonStyle}
                          onClick={() => void openDetail(record.id)}
                        >
                          Details
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 12,
            padding: "16px 20px",
            borderTop: "1px solid #edf1f6",
          }}
        >
          <span style={{ fontSize: 11, color: "#718096" }}>
            {pagination.total} records · Page {pagination.page} of{" "}
            {Math.max(1, pagination.totalPages)}
          </span>

          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              style={buttonStyle}
              disabled={
                !selectedTenant || loading || pagination.page <= 1
              }
              onClick={() => void loadRecords(pagination.page - 1)}
            >
              Previous
            </button>

            <button
              type="button"
              style={buttonStyle}
              disabled={
                !selectedTenant ||
                loading ||
                pagination.page >= pagination.totalPages
              }
              onClick={() => void loadRecords(pagination.page + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </section>

      {selectedId && (
        <div
          onClick={closeDetail}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            background: "rgba(15, 23, 42, 0.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 20,
            overflowY: "auto",
          }}
        >
          <section
            className="panel"
            role="dialog"
            aria-modal="true"
            aria-label="Nawala check details"
            onClick={(event) => event.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 850,
              maxHeight: "90vh",
              overflowY: "auto",
            }}
          >
            <div className="panel-header">
              <div>
                <h2>Check Run Details</h2>
                <p>Final result and underlying check attempts.</p>
              </div>

              <button
                type="button"
                style={buttonStyle}
                onClick={closeDetail}
              >
                Close
              </button>
            </div>

            {detailLoading ? (
              <div style={{ padding: 20, fontSize: 12 }}>
                Loading check details...
              </div>
            ) : detailError ? (
              <div style={{ padding: 20 }}>
                <p className="platform-feedback platform-feedback-error">
                  {detailError}
                </p>
              </div>
            ) : detail ? (
              <div style={{ padding: "0 20px 22px" }}>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                    gap: 12,
                    marginBottom: 22,
                  }}
                >
                  <DetailField
                    label="Tenant"
                    value={detail.tenant?.name || "Legacy / Unknown"}
                  />
                  <DetailField
                    label="Tenant Email"
                    value={detail.tenant?.email || "—"}
                  />
                  <DetailField
                    label="Domain"
                    value={detail.domain.domain}
                  />
                  <DetailField
                    label="Final Result"
                    value={detail.status}
                    status
                  />
                  <DetailField
                    label="Check Source"
                    value={detail.source}
                  />
                  <DetailField
                    label="Resolution Source"
                    value={detail.resolutionSource}
                    status
                  />
                  <DetailField
                    label="Snapshot Version"
                    value={detail.snapshotVersion || "—"}
                  />
                  <DetailField
                    label="Checked At"
                    value={formatDate(detail.checkedAt)}
                  />
                </div>

                <div className="dashboard-monitoring-label">
                  <h3 style={{ fontSize: 13, color: "#34435c" }}>
                    Check Attempts ({detail.attempts.length})
                  </h3>
                </div>

                {detail.attempts.length === 0 ? (
                  <p style={{ fontSize: 12, color: "#718096" }}>
                    No attempt records available.
                  </p>
                ) : (
                  <div
                    className="table-wrap"
                    style={{ border: "1px solid #edf1f6" }}
                  >
                    <table style={{ minWidth: 600 }}>
                      <thead>
                        <tr>
                          <th align="left">Attempt</th>
                          <th align="left">Result</th>
                          <th align="left">Source</th>
                          <th align="left">Response Detail</th>
                          <th align="left">Time</th>
                        </tr>
                      </thead>

                      <tbody>
                        {detail.attempts.map((attempt) => (
                          <tr key={attempt.id}>
                            <td>#{attempt.attempt}</td>
                            <td><Status value={attempt.result} /></td>
                            <td>{attempt.source}</td>
                            <td style={{ minWidth: 180, whiteSpace: "normal" }}>
                              {attempt.responseDetail || "—"}
                            </td>
                            <td>{formatDate(attempt.checkedAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ) : null}
          </section>
        </div>
      )}
    </>
  );
}

function DetailField({
  label,
  value,
  status = false,
}: {
  label: string;
  value: string;
  status?: boolean;
}) {
  return (
    <div
      style={{
        padding: 12,
        border: "1px solid #edf1f6",
        borderRadius: 9,
        minWidth: 0,
      }}
    >
      <div
        style={{
          fontSize: 10,
          color: "#8995a8",
          marginBottom: 7,
        }}
      >
        {label}
      </div>

      {status ? (
        <Status value={value} />
      ) : (
        <div
          style={{
            fontSize: 12,
            color: "#34435c",
            fontWeight: 600,
            overflowWrap: "anywhere",
          }}
        >
          {value}
        </div>
      )}
    </div>
  );
}
