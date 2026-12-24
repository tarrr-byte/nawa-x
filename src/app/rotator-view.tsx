"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";

type Domain = {
  id: string;
  domain: string;
  status: "ACTIVE" | "INACTIVE";
  nawalaStatus: "ALLOWED" | "BLOCKED" | "PENDING" | "UNKNOWN";
};

type RotatorDomain = {
  id: string;
  destinationUrl: string;
  isActive: boolean;
  domain: Domain;
  _count: { clickLogs: number };
};

type Rotator = {
  id: string;
  code: string;
  name: string | null;
  isActive: boolean;
  domains: RotatorDomain[];
  _count: { clickLogs: number };
  createdAt: string;
};

const redirectEligible = (domain: Domain) =>
  domain.status === "ACTIVE" && domain.nawalaStatus === "ALLOWED";

function StatusBadge({
  label,
  tone,
}: {
  label: string;
  tone: "green" | "red" | "amber" | "blue" | "gray";
}) {
  return (
    <span className={`rotator-badge is-${tone}`}>
      <span className="rotator-badge__dot" />
      {label}
    </span>
  );
}

function getDestinationStatus(item: RotatorDomain) {
  if (redirectEligible(item.domain))
    return { label: "READY", tone: "green" as const };
  if (item.domain.nawalaStatus === "BLOCKED")
    return { label: "BLOCKED", tone: "red" as const };
  return { label: "NOT READY", tone: "amber" as const };
}

function RotatorActionIcon({
  name,
}: {
  name: "visit" | "copy" | "edit" | "power" | "trash";
}) {
  const common = {
    width: 17,
    height: 17,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };

  const paths = {
    visit: (
      <>
        <path d="M14 3h7v7" />
        <path d="M10 14 21 3" />
        <path d="M19 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h6" />
      </>
    ),
    copy: (
      <>
        <rect x="8" y="8" width="12" height="12" rx="2" />
        <path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" />
      </>
    ),
    edit: (
      <>
        <path d="m14 5 5 5" />
        <path d="M4 20l4.5-1 10.7-10.7a2.1 2.1 0 0 0-3-3L5.5 16 4 20Z" />
      </>
    ),
    power: (
      <>
        <path d="M12 2v10" />
        <path d="M6.2 5.8a8 8 0 1 0 11.6 0" />
      </>
    ),
    trash: (
      <>
        <path d="M3 6h18" />
        <path d="M8 6V4h8v2" />
        <path d="m19 6-1 14H6L5 6" />
        <path d="M10 11v5M14 11v5" />
      </>
    ),
  };

  return <svg {...common}>{paths[name]}</svg>;
}

export default function RotatorView() {
  const [rotators, setRotators] = useState<Rotator[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<Rotator | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [destinations, setDestinations] = useState<string[]>([""]);
  const [message, setMessage] = useState("");

  function resetForm() {
    setEditingId(null);
    setCode("");
    setName("");
    setDestinations([""]);
    setMessage("");
  }

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/rotator");
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to load rotators");
      }
      setRotators(result.data || []);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Failed to load rotators",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function startEdit(rotator: Rotator) {
    setEditingId(rotator.id);
    setCode(rotator.code);
    setName(rotator.name || "");
    const activeDestinations = rotator.domains
      .filter((item) => item.isActive)
      .map((item) => item.destinationUrl);
    setDestinations(activeDestinations.length > 0 ? activeDestinations : [""]);
    setMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function updateDestination(index: number, value: string) {
    setDestinations((current) =>
      current.map((item, i) => (i === index ? value : item)),
    );
  }

  function addDestination() {
    setDestinations((current) => [...current, ""]);
  }

  function removeDestination(index: number) {
    setDestinations((current) => current.filter((_, i) => i !== index));
  }

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");

    if (destinations.length === 0) {
      setMessage("Please add at least one destination URL.");
      return;
    }

    const cleanedDestinations: string[] = [];
    for (let i = 0; i < destinations.length; i++) {
      const value = destinations[i].trim();
      if (!value) {
        setMessage(`Please enter destination URL ${i + 1}.`);
        return;
      }
      try {
        const parsed = new URL(value);
        if (
          !["http:", "https:"].includes(parsed.protocol) ||
          parsed.username ||
          parsed.password
        ) {
          throw new Error();
        }
        cleanedDestinations.push(parsed.toString());
      } catch {
        setMessage(`Destination ${i + 1} must be a valid HTTP or HTTPS URL.`);
        return;
      }
    }

    if (new Set(cleanedDestinations).size !== cleanedDestinations.length) {
      setMessage("Duplicate destination URLs are not allowed.");
      return;
    }

    if (
      !editingId &&
      !/^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])?$/.test(code.trim().toLowerCase())
    ) {
      setMessage(
        "Code must be 3-40 characters, using letters, numbers, and hyphens.",
      );
      return;
    }

    setSaving(true);
    try {
      const response = await fetch(
        editingId ? `/api/rotator/${editingId}` : "/api/rotator",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            editingId
              ? { name, destinations: cleanedDestinations }
              : {
                  code: code.trim().toLowerCase(),
                  name,
                  destinations: cleanedDestinations,
                },
          ),
        },
      );
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to save rotator");
      }
      setMessage(result.message || "Rotator saved successfully.");
      resetForm();
      await loadData();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Failed to save rotator",
      );
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(rotator: Rotator) {
    try {
      const response = await fetch(`/api/rotator/${rotator.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !rotator.isActive }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to update status");
      }
      await loadData();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Failed to update status",
      );
    }
  }

  async function deleteRotator(rotator: Rotator) {
    try {
      const response = await fetch(`/api/rotator/${rotator.id}`, {
        method: "DELETE",
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to delete rotator");
      }
      setMessage("Rotator deleted successfully.");
      await loadData();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Failed to delete rotator",
      );
    }
  }

  async function copyLink(codeValue: string) {
    const url = `${window.location.origin}/r/${codeValue}`;
    try {
      await navigator.clipboard.writeText(url);
      setMessage("Rotator link copied.");
    } catch {
      setMessage(`Copy this link: ${url}`);
    }
  }

  function visitLink(codeValue: string) {
    window.open(
      `${window.location.origin}/r/${codeValue}`,
      "_blank",
      "noopener,noreferrer",
    );
  }

  return (
    <div className="tenant-rotator">
      <div className="rotator-page">
        <header className="rotator-header">
          <div>
            <h1 className="rotator-page__title">Rotator Management</h1>
            <p className="rotator-page__subtitle">
              Manage redirect links and destination URLs.
            </p>
          </div>
          <button
            type="button"
            className="rotator-button"
            onClick={() => void loadData()}
            disabled={loading}
          >
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </header>

        {message && (
          <div className="rotator-message" role="status">
            <span className="rotator-message__icon">ⓘ</span>
            <span className="rotator-message__text">{message}</span>
            <button
              type="button"
              className="rotator-message__close"
              onClick={() => setMessage("")}
              aria-label="Dismiss message"
            >
              ×
            </button>
          </div>
        )}

        <section className="rotator-form-card">
          <div className="rotator-form-card__heading">
            <div
              className={`rotator-form-card__icon ${editingId ? "is-editing" : ""}`}
            >
              {editingId ? "✎" : "+"}
            </div>
            <div>
              <h2>{editingId ? "Edit Rotator" : "Create New Rotator"}</h2>
              <p>
                {editingId
                  ? "Update your rotator configuration and destinations."
                  : "Create a short link and configure its destination URLs."}
              </p>
            </div>
            {editingId && <StatusBadge label="EDITING" tone="amber" />}
          </div>

          <form onSubmit={handleSave}>
            <div className="rotator-form-grid">
              {!editingId ? (
                <label className="rotator-field">
                  <span className="rotator-field__label">SHORT CODE</span>
                  <span className="rotator-code-input">
                    <span>/r/</span>
                    <input
                      className="rotator-input"
                      value={code}
                      onChange={(event) => setCode(event.target.value)}
                      placeholder="new-promo"
                      minLength={3}
                      maxLength={40}
                      required
                    />
                  </span>
                  <span className="rotator-field__hint">
                    3–40 characters. Letters, numbers, and hyphens.
                  </span>
                </label>
              ) : (
                <div className="rotator-field">
                  <span className="rotator-field__label">SHORT LINK</span>
                  <div className="rotator-input rotator-input--readonly">
                    /r/{code}
                  </div>
                </div>
              )}

              <label className="rotator-field">
                <span className="rotator-field__label">ROTATOR NAME</span>
                <input
                  className="rotator-input"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Example: Promo Register"
                  maxLength={100}
                />
                <span className="rotator-field__hint">
                  Optional. Maximum 100 characters.
                </span>
              </label>
            </div>

            <div className="rotator-destinations">
              <div className="rotator-destinations__heading">
                <div>
                  <h3>Destination URLs</h3>
                  <p>Add the URLs that this rotator can redirect to.</p>
                </div>
                <StatusBadge
                  label={`${destinations.length} URL${destinations.length === 1 ? "" : "S"}`}
                  tone="blue"
                />
              </div>

              <div className="rotator-destinations__list">
                {destinations.map((destination, index) => (
                  <div key={index} className="rotator-destination">
                    <span className="rotator-destination__number">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <input
                      type="url"
                      className="rotator-input rotator-destination__input"
                      value={destination}
                      onChange={(event) =>
                        updateDestination(index, event.target.value)
                      }
                      placeholder="https://example.com/register"
                      required
                    />
                    <button
                      type="button"
                      className="rotator-remove-destination"
                      onClick={() => removeDestination(index)}
                      disabled={destinations.length === 1}
                      title="Remove destination"
                      aria-label={`Remove destination ${index + 1}`}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>

              <div className="rotator-form-actions">
                <button
                  type="button"
                  className="rotator-button rotator-button--add"
                  onClick={addDestination}
                >
                  <span>+</span> Add Destination URL
                </button>

                <div className="rotator-form-submit">
                  {editingId && (
                    <button
                      type="button"
                      className="rotator-button"
                      onClick={resetForm}
                    >
                      Cancel
                    </button>
                  )}

                  <button
                    type="submit"
                    className="rotator-button rotator-button--primary"
                    disabled={saving}
                  >
                    {saving
                      ? "Saving..."
                      : editingId
                        ? "Save Changes"
                        : "+ Create Rotator"}
                  </button>
                </div>
              </div>
            </div>
          </form>
        </section>

        <section className="rotator-list-section">
          <div className="rotator-list-heading">
            <div>
              <h2>Rotator Links</h2>
              <p>Manage your redirect links and destination health.</p>
            </div>
            <span className="rotator-count">{rotators.length} ROTATORS</span>
          </div>

          {loading ? (
            <div className="rotator-empty rotator-empty--loading">
              <span className="rotator-empty__symbol">◌</span>
              Loading rotators...
            </div>
          ) : rotators.length === 0 ? (
            <div className="rotator-empty">
              <span className="rotator-empty__icon">↗</span>
              <strong>No rotator links yet</strong>
              <p>Create your first rotator using the form above.</p>
            </div>
          ) : (
            <div className="rotator-list">
              {rotators.map((rotator) => {
                const activeDestinations = rotator.domains.filter(
                  (item) => item.isActive,
                );
                const removedCount = rotator.domains.filter(
                  (item) => !item.isActive,
                ).length;
                const eligibleCount = activeDestinations.filter((item) =>
                  redirectEligible(item.domain),
                ).length;

                return (
                  <article key={rotator.id} className="rotator-item">
                    <div className="rotator-item__header">
                      <div className="rotator-item__identity">
                        <div className="rotator-item__name-row">
                          <strong>{rotator.name || rotator.code}</strong>
                          <StatusBadge
                            label={rotator.isActive ? "ACTIVE" : "INACTIVE"}
                            tone={rotator.isActive ? "green" : "gray"}
                          />
                        </div>
                        <div className="rotator-item__code">
                          <span>/r/</span>
                          <strong>{rotator.code}</strong>
                        </div>
                      </div>

                      <div className="rotator-item__stats">
                        <span>
                          <strong>{rotator._count.clickLogs}</strong> clicks
                        </span>
                        <span>
                          <strong className="is-eligible">
                            {eligibleCount}
                          </strong>{" "}
                          eligible
                        </span>
                        <span>
                          <strong>{activeDestinations.length}</strong> active
                          URLs
                        </span>
                      </div>
                    </div>

                    <div className="rotator-item__divider" />

                    <div className="rotator-destination-list">
                      {activeDestinations.length === 0 ? (
                        <p className="rotator-no-destinations">
                          No active destinations.
                        </p>
                      ) : (
                        activeDestinations.map((item, index) => {
                          const destinationStatus = getDestinationStatus(item);
                          return (
                            <div
                              key={item.id}
                              className="rotator-destination-row"
                            >
                              <div className="rotator-destination-info">
                                <div className="rotator-destination-info__url">
                                  {item.destinationUrl}
                                </div>
                                <div className="rotator-destination-info__meta">
                                  <span>{item.domain.domain}</span>
                                  <span>
                                    Nawala: {item.domain.nawalaStatus}
                                  </span>
                                  <span>{item._count.clickLogs} clicks</span>
                                </div>
                              </div>
                              <div className="rotator-destination-status">
                                <StatusBadge
                                  label={destinationStatus.label}
                                  tone={destinationStatus.tone}
                                />
                              </div>
                              {index === 0 && (
                                <div className="rotator-card-actions">
                                  <button
                                    type="button"
                                    className="rotator-icon-action"
                                    onClick={() => visitLink(rotator.code)}
                                    title="Visit rotator"
                                    aria-label={`Visit ${rotator.code}`}
                                  >
                                    <RotatorActionIcon name="visit" />
                                  </button>

                                  <button
                                    type="button"
                                    className="rotator-icon-action"
                                    onClick={() => void copyLink(rotator.code)}
                                    title="Copy link"
                                    aria-label={`Copy link ${rotator.code}`}
                                  >
                                    <RotatorActionIcon name="copy" />
                                  </button>

                                  <button
                                    type="button"
                                    className="rotator-icon-action"
                                    onClick={() => startEdit(rotator)}
                                    title="Edit rotator"
                                    aria-label={`Edit ${rotator.code}`}
                                  >
                                    <RotatorActionIcon name="edit" />
                                  </button>

                                  <button
                                    type="button"
                                    className={`rotator-icon-action ${rotator.isActive ? "is-danger" : "is-success"}`}
                                    onClick={() => void toggleStatus(rotator)}
                                    title={
                                      rotator.isActive
                                        ? "Deactivate rotator"
                                        : "Activate rotator"
                                    }
                                    aria-label={`${rotator.isActive ? "Deactivate" : "Activate"} ${rotator.code}`}
                                  >
                                    <RotatorActionIcon name="power" />
                                  </button>

                                  <button
                                    type="button"
                                    className="rotator-icon-action is-danger"
                                    onClick={() => setDeleteTarget(rotator)}
                                    title="Delete rotator"
                                    aria-label={`Delete ${rotator.code}`}
                                  >
                                    <RotatorActionIcon name="trash" />
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>

                    {removedCount > 0 && (
                      <div className="rotator-removed-note">
                        {removedCount} removed destination
                        {removedCount > 1 ? "s" : ""} hidden (click history
                        preserved).
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* DELETE CONFIRMATION MODAL */}
        {deleteTarget &&
          createPortal(
            <div
              className="rotator-delete-overlay"
              onClick={() => setDeleteTarget(null)}
            >
              <div
                className="rotator-delete-modal"
                onClick={(event) => event.stopPropagation()}
              >
                <h3 className="rotator-delete-title">Delete Rotator?</h3>

                <p className="rotator-delete-description">
                  Are you sure you want to delete this rotator? This action
                  cannot be undone.
                </p>

                <div className="rotator-delete-code">
                  /r/{deleteTarget.code}
                </div>

                <div className="rotator-delete-actions">
                  <button
                    type="button"
                    className="rotator-delete-cancel"
                    onClick={() => setDeleteTarget(null)}
                  >
                    Cancel
                  </button>

                  <button
                    type="button"
                    className="rotator-delete-confirm"
                    onClick={async () => {
                      await deleteRotator(deleteTarget);
                      setDeleteTarget(null);
                    }}
                  >
                    Delete Rotator
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )}
      </div>
    </div>
  );
}
