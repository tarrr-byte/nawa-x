
"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";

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

function Badge({ value }: { value: string }) {
  const badgeClass: Record<string, string> = {
    ACTIVE: "is-active",
    ALLOWED: "is-allowed",
    BLOCKED: "is-blocked",
    INACTIVE: "is-inactive",
    PENDING: "is-pending",
    UNKNOWN: "is-unknown",
  };

  return (
    <span className={`tenant-domains__badge ${badgeClass[value] || "is-unknown"}`}>
      <span className="tenant-domains__badge-dot" />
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

function ActionIcon({ name }: { name: "edit" | "power" | "trash" }) {
  const common = {
    width: 16,
    height: 16,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };

  if (name === "edit") {
    return <svg {...common}><path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4Z" /></svg>;
  }
  if (name === "power") {
    return <svg {...common}><path d="M12 2v10" /><path d="M5.2 5.2a9 9 0 1 0 13.6 0" /></svg>;
  }
  return <svg {...common}><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="m19 6-1 14H6L5 6" /><path d="M10 11v5M14 11v5" /></svg>;
}

function ActionButton({
  children,
  onClick,
  disabled,
  danger = false,
  accent = false,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  accent?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`tenant-domains__button${danger ? " is-danger" : ""}${accent ? " is-accent" : ""}`}
    >
      {children}
    </button>
  );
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
  const [statusInput, setStatusInput] =
    useState<"ACTIVE" | "INACTIVE">("ACTIVE");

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
      setNotice(
        editing ? "Domain updated successfully." : "Domain added successfully."
      );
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

      if (domains.length === 1 && page > 1) {
        setPage((current) => current - 1);
      }

      setNotice(`${domain.domain} deleted successfully.`);
      await loadDomains();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete domain");
    }
  }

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
      setError(err instanceof Error ? err.message : "Unable to check Nawala");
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
      setError(err instanceof Error ? err.message : "Unable to run Check All");
    } finally {
      setCheckingAll(false);
    }
  }

  return (
    <div className="tenant-domains">


      <div
        className="page-heading domain-heading"
      >
        <div className="tenant-domains__heading-copy">
          <h1 className="tenant-domains__title">
            Domains
          </h1>
          <p className="tenant-domains__subtitle">
            Manage your registered domains and monitoring status.
          </p>
        </div>

        <div className="tenant-domains__heading-actions">
          <button
            className="tenant-domains__button"
            onClick={checkAllNawala}
            disabled={checkingAll || checkingDomainId !== null}
          >
            {checkingAll ? "Checking All..." : "Check All"}
          </button>

          <button className="tenant-domains__button is-primary" onClick={openAddModal}>
            + Add Domain
          </button>
        </div>
      </div>

      {notice && (
        <div className="tenant-domains__notice is-success">
          {notice}
          <button className="tenant-domains__notice-close"
            onClick={() => setNotice("") }
          >
            ×
          </button>
        </div>
      )}

      {error && (
        <div className="tenant-domains__notice is-error">
          {error}
          <button className="tenant-domains__notice-close"
            onClick={() => setError("") }
          >
            Dismiss
          </button>
        </div>
      )}

      <section
        className="panel tenant-domains__panel"
      >
        <div
          className="domain-toolbar"
        >
          <div className="tenant-domains__search-wrap">
            <input
              className="domain-input"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="⌕  Search domains..."
            />
          </div>

          <button
            className="tenant-domains__button"
            onClick={loadDomains}
            disabled={loading}
          >
            Refresh
          </button>
        </div>

        <div
          className="domain-filters"
        >
          <select
            className="domain-input"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All domain statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>

          <select
            className="domain-input"
            value={trustStatus}
            onChange={(event) => {
              setTrustStatus(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All TrustPositif</option>
            <option value="ALLOWED">Allowed</option>
            <option value="BLOCKED">Blocked</option>
            <option value="PENDING">Pending</option>
          </select>

          <select
            className="domain-input"
            value={nawalaStatus}
            onChange={(event) => {
              setNawalaStatus(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All Nawala statuses</option>
            <option value="ALLOWED">Allowed</option>
            <option value="BLOCKED">Blocked</option>
            <option value="PENDING">Pending</option>
            <option value="UNKNOWN">Unknown</option>
          </select>

          <select
            className="domain-input"
            value={sortBy}
            onChange={(event) => setSortBy(event.target.value)}
          >
            <option value="updatedAt">Sort: Last updated</option>
            <option value="createdAt">Sort: Date added</option>
            <option value="domain">Sort: Domain name</option>
          </select>

          <select
            className="domain-input"
            value={sortOrder}
            onChange={(event) => setSortOrder(event.target.value)}
          >
            <option value="desc">Descending</option>
            <option value="asc">Ascending</option>
          </select>
        </div>
      </section>

      <section
        className="panel tenant-domains__panel"
      >
        <div
          className="panel-header"
        >
          <div>
            <h2 className="tenant-domains__section-title">
              Domain List
            </h2>
            <p className="tenant-domains__section-caption">
              {total} registered domain{total === 1 ? "" : "s"}
            </p>
          </div>

          <span className="tenant-domains__page-count">
            Page {pagination?.page ?? page} of {pagination?.totalPages ?? 1}
          </span>
        </div>

        <div className="tenant-domains__table-wrap" >
          <table
            className="domain-table"
          >
            <thead>
              <tr>
                <th>DOMAIN</th>
                <th>STATUS</th>
                <th>TRUSTPOSITIF</th>
                <th>NAWALA</th>
                <th>LAST UPDATED</th>
                <th className="is-actions">ACTIONS</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td className="tenant-domains__empty" colSpan={6}>
                    Loading domains...
                  </td>
                </tr>
              ) : domains.length === 0 ? (
                <tr>
                  <td className="tenant-domains__empty" colSpan={6}>
                    <div className="tenant-domains__empty-icon">⌕</div>
                    <div className="tenant-domains__empty-title">
                      No domains found
                    </div>
                    <div className="tenant-domains__empty-caption">
                      Add a domain or adjust your filters.
                    </div>
                  </td>
                </tr>
              ) : (
                domains.map((domain) => (
                  <tr key={domain.id} className="domain-row">
                    <td className="domain-name">{domain.domain}</td>
                    <td><Badge value={domain.status} /></td>
                    <td><Badge value={domain.trustStatus} /></td>
                    <td><Badge value={domain.nawalaStatus} /></td>
                    <td className="tenant-domains__date">
                      {formatDate(domain.updatedAt)}
                    </td>
                    <td>
                      <div className="tenant-domains__row-actions">
                        <ActionButton
                          accent
                          disabled={checkingAll || checkingDomainId !== null}
                          onClick={() => checkNawala(domain)}
                        >
                          {checkingAll
                            ? "Batch Running..."
                            : checkingDomainId === domain.id
                              ? "Checking..."
                              : "Check Nawala"}
                        </ActionButton>

                        <button
                          type="button"
                          className="tenant-domains__icon-action"
                          onClick={() => openEditModal(domain)}
                          title="Edit domain"
                          aria-label={`Edit ${domain.domain}`}
                        >
                          <ActionIcon name="edit" />
                        </button>

                        <button
                          type="button"
                          className={`tenant-domains__icon-action ${domain.status === "ACTIVE" ? "is-success" : "is-danger"}`}
                          onClick={() => toggleStatus(domain)}
                          title={domain.status === "ACTIVE" ? "Disable domain" : "Enable domain"}
                          aria-label={`${domain.status === "ACTIVE" ? "Disable" : "Enable"} ${domain.domain}`}
                        >
                          <ActionIcon name="power" />
                        </button>

                        <button
                          type="button"
                          className="tenant-domains__icon-action is-danger"
                          onClick={() => deleteDomain(domain)}
                          title="Delete domain"
                          aria-label={`Delete ${domain.domain}`}
                        >
                          <ActionIcon name="trash" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="tenant-domains__pagination">
          <span className="tenant-domains__pagination-label">
            Showing {domains.length ? (page - 1) * 10 + 1 : 0}–
            {(page - 1) * 10 + domains.length} of {total}
          </span>

          <div className="tenant-domains__pagination-actions">
            <button
              className="tenant-domains__button"
              disabled={!pagination?.hasPreviousPage || loading}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              ← Previous
            </button>

            <button
              className="tenant-domains__button"
              disabled={!pagination?.hasNextPage || loading}
              onClick={() => setPage((current) => current + 1)}
            >
              Next →
            </button>
          </div>
        </div>
      </section>

      {modalOpen && typeof document !== "undefined" && createPortal(
        <div
          className="tenant-domains__modal-overlay"
          onClick={() => !saving && setModalOpen(false)}
        >
          <div
            className="domain-modal tenant-domains__modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="tenant-domains__modal-header">
              <h2 className="tenant-domains__modal-title">
                {editing ? "Edit Domain" : "Add New Domain"}
              </h2>

              <button className="tenant-domains__modal-close"
                onClick={() => setModalOpen(false)}
                disabled={saving}
              >
                ×
              </button>
            </div>

            <p className="tenant-domains__modal-description">
              {editing
                ? "Update the domain details below."
                : "Enter a domain name to add it to your manager."}
            </p>

            <form onSubmit={saveDomain}>
              <label className="tenant-domains__field-label">
                DOMAIN NAME
              </label>

              <input
                autoFocus
                required
                className="domain-input"
                value={domainInput}
                onChange={(event) => setDomainInput(event.target.value)}
                placeholder="example.com"
              />

              {editing && (
                <>
                  <label className="tenant-domains__field-label is-spaced">
                    DOMAIN STATUS
                  </label>

                  <select
                    className="domain-input"
                    
                    value={statusInput}
                    onChange={(event) =>
                      setStatusInput(event.target.value as "ACTIVE" | "INACTIVE")
                    }
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                  </select>
                </>
              )}

              {error && (
                <p className="tenant-domains__modal-error">
                  {error}
                </p>
              )}

              <div className="tenant-domains__modal-actions">
                <button
                  type="button"
                  className="tenant-domains__button"
                  disabled={saving}
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="tenant-domains__button is-primary"
                  disabled={saving}
                >
                  {saving
                    ? "Saving..."
                    : editing
                      ? "Save Changes"
                      : "Add Domain"}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
