
"use client";

import { useCallback, useEffect, useState } from "react";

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
  _count: {
    clickLogs: number;
  };
};

type Rotator = {
  id: string;
  code: string;
  name: string | null;
  isActive: boolean;
  domains: RotatorDomain[];
  _count: {
    clickLogs: number;
  };
  createdAt: string;
};

const buttonStyle: React.CSSProperties = {
  border: "1px solid #dce2ea",
  borderRadius: 9,
  padding: "10px 14px",
  background: "#fff",
  color: "#344054",
  fontSize: 13,
  fontWeight: 600,
  cursor: "pointer",
};

const redirectEligible = (domain: Domain) =>
  domain.status === "ACTIVE" && domain.nawalaStatus === "ALLOWED";

export default function RotatorView() {
  const [rotators, setRotators] = useState<Rotator[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [destinations, setDestinations] = useState<string[]>([""]);
  const [message, setMessage] = useState("");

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
        error instanceof Error ? error.message : "Failed to load rotators"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  function resetForm() {
    setEditingId(null);
    setCode("");
    setName("");
    setDestinations([""]);
  }

  function startEdit(rotator: Rotator) {
    setEditingId(rotator.id);
    setCode(rotator.code);
    setName(rotator.name || "");

    const activeDestinations = rotator.domains
      .filter((item) => item.isActive)
      .map((item) => item.destinationUrl);

    setDestinations(
      activeDestinations.length > 0 ? activeDestinations : [""]
    );

    setMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function updateDestination(index: number, value: string) {
    setDestinations((current) =>
      current.map((item, i) => (i === index ? value : item))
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
        setMessage(
          `Destination ${i + 1} must be a valid HTTP or HTTPS URL.`
        );
        return;
      }
    }

    if (new Set(cleanedDestinations).size !== cleanedDestinations.length) {
      setMessage("Duplicate destination URLs are not allowed.");
      return;
    }

    if (
      !editingId &&
      !/^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])?$/.test(
        code.trim().toLowerCase()
      )
    ) {
      setMessage(
        "Code must be 3-40 characters, using letters, numbers, and hyphens."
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
                }
          ),
        }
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
        error instanceof Error ? error.message : "Failed to save rotator"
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
        error instanceof Error ? error.message : "Failed to update status"
      );
    }
  }

  async function deleteRotator(rotator: Rotator) {
    if (!window.confirm(`Delete rotator /r/${rotator.code}?`)) return;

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
        error instanceof Error ? error.message : "Failed to delete rotator"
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
      "noopener,noreferrer"
    );
  }

  const styles = {
    panel: {
      background: "var(--panel, #ffffff)",
      border: "1px solid var(--border, #e5e7eb)",
      borderRadius: 12,
      padding: 20,
      marginBottom: 20,
    } as React.CSSProperties,
    input: {
      width: "100%",
      padding: "11px 12px",
      border: "1px solid var(--border, #d1d5db)",
      borderRadius: 8,
      background: "var(--background, #ffffff)",
      color: "var(--foreground, #111827)",
      marginTop: 6,
      boxSizing: "border-box",
    } as React.CSSProperties,
  };

  return (
    <div style={{ width: "100%", maxWidth: 1100 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          flexWrap: "wrap",
          marginBottom: 20,
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: 24 }}>Rotator Management</h2>
          <p style={{ opacity: 0.65, margin: "6px 0 0" }}>
            Manage redirect links and destination URLs.
          </p>
        </div>

        <button
          style={buttonStyle}
          onClick={() => void loadData()}
          disabled={loading}
        >
          ↻ Refresh
        </button>
      </div>

      {message && (
        <div style={{ ...styles.panel, padding: 12, fontSize: 13 }}>
          {message}
        </div>
      )}

      <section style={styles.panel}>
        <h3 style={{ marginTop: 0, marginBottom: 2 }}>
          {editingId ? "Edit Rotator" : "Create New Rotator / Short Code"}
        </h3>

        <form onSubmit={handleSave}>
          {!editingId && (
            <label style={{ display: "block", marginBottom: 10 }}>
              <input
                style={styles.input}
                value={code}
                onChange={(event) => setCode(event.target.value)}
                placeholder="Example: new-promo"
                minLength={3}
                maxLength={40}
                required
              />
            </label>
          )}

          {editingId && (
            <p style={{ opacity: 0.7, fontSize: 13 }}>
              Short link: <strong>/r/{code}</strong>
            </p>
          )}

          <label style={{ display: "block", marginBottom: 16 }}>
            Rotator Name
            <input
              style={styles.input}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Example: Promo Register"
              maxLength={100}
            />
          </label>

          <div style={{ marginBottom: 7 }}>
            <strong>Destination URLs</strong>
            <p style={{ opacity: 0.65, fontSize: 13, marginTop: 5 }}>
            </p>
          </div>

          <div style={{ display: "grid", gap: 10, marginBottom: 14 }}>
            {destinations.map((destination, index) => (
              <div
                key={index}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  border: "1px solid var(--border, #e5e7eb)",
                  borderRadius: 9,
                  padding: 10,
                }}
              >
                <span
                  style={{
                    minWidth: 15,
                    fontSize: 13,
                    fontWeight: 600,
                    color: "#667085",
                  }}
                >
                  {index + 1}.
                </span>

                <input
                  type="url"
                  style={{
                    ...styles.input,
                    marginTop: 0,
                    flex: 1,
                    minWidth: 0,
                  }}
                  value={destination}
                  onChange={(event) =>
                    updateDestination(index, event.target.value)
                  }
                  placeholder="https://example.com/register"
                  required
                />

                <button
                  type="button"
                  style={{
                    ...buttonStyle,
                    color: "#dc2626",
                    padding: "9px 11px",
                  }}
                  onClick={() => removeDestination(index)}
                  disabled={destinations.length === 1}
                  title="Remove destination"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>

          <div
            style={{
              display: "flex",
              gap: 10,
              flexWrap: "wrap",
              marginBottom: 18,
            }}
          >
            <button
              type="button"
              style={buttonStyle}
              onClick={addDestination}
            >
              + Add Destination URL
            </button>
          </div>

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button
              type="submit"
              disabled={saving}
              style={{
                ...buttonStyle,
                background: "#2563eb",
                borderColor: "#2563eb",
                color: "#ffffff",
                opacity: saving ? 0.6 : 1,
              }}
            >
              {saving
                ? "Saving..."
                : editingId
                  ? "Save Changes"
                  : "Create Rotator"}
            </button>

            {editingId && (
              <button
                type="button"
                style={buttonStyle}
                onClick={resetForm}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>

      <section style={styles.panel}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
            marginBottom: 16,
          }}
        >
          <h3 style={{ margin: 0 }}>Rotator Links</h3>
          <span style={{ fontSize: 12, color: "#667085" }}>
            {rotators.length} rotators
          </span>
        </div>

        {loading ? (
          <p>Loading rotators...</p>
        ) : rotators.length === 0 ? (
          <p style={{ opacity: 0.65 }}>No rotator links created yet.</p>
        ) : (
          <div style={{ display: "grid", gap: 12 }}>
            {rotators.map((rotator) => {
              const activeDestinations = rotator.domains.filter(
                (item) => item.isActive
              );

              const removedCount = rotator.domains.filter(
                (item) => !item.isActive
              ).length;

              const eligibleCount = activeDestinations.filter((item) =>
                redirectEligible(item.domain)
              ).length;

              return (
                <article
                  key={rotator.id}
                  style={{
                    border: "1px solid var(--border, #e5e7eb)",
                    borderRadius: 10,
                    padding: 15,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      gap: 12,
                      flexWrap: "wrap",
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <strong style={{ fontSize: 15 }}>
                        {rotator.name || rotator.code}
                      </strong>
                      <div
                        style={{
                          marginTop: 4,
                          fontSize: 12,
                          color: "#667085",
                        }}
                      >
                        /r/{rotator.code}
                      </div>
                    </div>

                    <span
                      style={{
                        padding: "5px 10px",
                        borderRadius: 20,
                        fontSize: 11,
                        fontWeight: 600,
                        background: rotator.isActive ? "#dcfce7" : "#fee2e2",
                        color: rotator.isActive ? "#166534" : "#991b1b",
                      }}
                    >
                      {rotator.isActive ? "ACTIVE" : "INACTIVE"}
                    </span>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      gap: 16,
                      flexWrap: "wrap",
                      margin: "12px 0",
                      fontSize: 12,
                      color: "#475467",
                    }}
                  >
                    <span>
                      <strong>{rotator._count.clickLogs}</strong> clicks
                    </span>
                    <span>
                      <strong>{eligibleCount}</strong> eligible destinations
                    </span>
                    <span>
                      <strong>{activeDestinations.length}</strong> active URLs
                    </span>
                  </div>

                  <div style={{ display: "grid", gap: 6, marginBottom: 12 }}>
                    {activeDestinations.length === 0 ? (
                      <p style={{ fontSize: 12, color: "#b45309" }}>
                        No active destinations.
                      </p>
                    ) : (
                      activeDestinations.map((item) => (
                        <div
                          key={item.id}
                          style={{
                            border: "1px solid #eaecf0",
                            borderRadius: 8,
                            padding: "9px 10px",
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: 12,
                            flexWrap: "wrap",
                          }}
                        >
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div
                              style={{
                                fontSize: 12,
                                fontWeight: 500,
                                overflowWrap: "anywhere",
                              }}
                            >
                              {item.destinationUrl}
                            </div>

                            <div
                              style={{
                                display: "flex",
                                gap: 10,
                                flexWrap: "wrap",
                                marginTop: 5,
                                fontSize: 11,
                                color: "#667085",
                              }}
                            >
                              <span>{item.domain.domain}</span>
                              <span>
                                Nawala: {item.domain.nawalaStatus}
                              </span>
                              <span>{item._count.clickLogs} clicks</span>
                            </div>
                          </div>

                          <span
                            style={{
                              fontSize: 10,
                              fontWeight: 600,
                              color: redirectEligible(item.domain)
                                ? "#15803d"
                                : item.domain.nawalaStatus === "BLOCKED"
                                  ? "#dc2626"
                                  : "#b45309",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {redirectEligible(item.domain)
                              ? "READY"
                              : item.domain.nawalaStatus === "BLOCKED"
                                ? "BLOCKED"
                                : "NOT READY"}
                          </span>
                        </div>
                      ))
                    )}
                  </div>

                  {removedCount > 0 && (
                    <div
                      style={{
                        fontSize: 11,
                        color: "#667085",
                        marginBottom: 12,
                      }}
                    >
                      {removedCount} removed destination
                      {removedCount > 1 ? "s" : ""} hidden (click history
                      preserved).
                    </div>
                  )}

                  <div
                    style={{
                      display: "flex",
                      gap: 8,
                      flexWrap: "wrap",
                      borderTop: "1px solid #eaecf0",
                      paddingTop: 12,
                    }}
                  >
                    <button
                      style={buttonStyle}
                      onClick={() => void visitLink(rotator.code)}
                    >
                      ↗ Visit
                    </button>

                    <button
                      style={buttonStyle}
                      onClick={() => void copyLink(rotator.code)}
                    >
                      Copy Link
                    </button>

                    <button
                      style={buttonStyle}
                      onClick={() => startEdit(rotator)}
                    >
                      Edit
                    </button>

                    <button
                      style={buttonStyle}
                      onClick={() => void toggleStatus(rotator)}
                    >
                      {rotator.isActive ? "Deactivate" : "Activate"}
                    </button>

                    <button
                      style={{ ...buttonStyle, color: "#dc2626" }}
                      onClick={() => void deleteRotator(rotator)}
                    >
                      Delete
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
