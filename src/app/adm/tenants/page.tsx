
"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import MasterShell from "../master-shell";

type UserAccount = {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
};

const emptyForm = {
  name: "",
  email: "",
  password: "",
};

export default function UsersPage() {
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch("/api/master/tenants");
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to fetch user accounts.");
      }

      setUsers(result.data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to fetch user accounts."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  function closeModal() {
    if (saving) return;
    setModalOpen(false);
    setEditingId(null);
    setForm(emptyForm);
  }

  function openAddModal() {
    setError("");
    setMessage("");
    setEditingId(null);
    setForm(emptyForm);
    setModalOpen(true);
  }

  function openEditModal(user: UserAccount) {
    setError("");
    setMessage("");
    setEditingId(user.id);
    setForm({
      name: user.name,
      email: user.email,
      password: "",
    });
    setModalOpen(true);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const url = editingId
        ? `/api/master/tenants/${editingId}`
        : "/api/master/tenants";

      const payload: Record<string, string> = {
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
      };

      if (form.password) {
        payload.password = form.password;
      }

      const response = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to save user account.");
      }

      setMessage(result.message || "User account saved successfully.");
      setModalOpen(false);
      setEditingId(null);
      setForm(emptyForm);
      await loadUsers();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save user account."
      );
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(user: UserAccount) {
    setError("");
    setMessage("");

    try {
      const response = await fetch(`/api/master/tenants/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !user.isActive }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to update user status.");
      }

      setMessage(result.message || "User status updated.");
      await loadUsers();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update user status."
      );
    }
  }

  async function deleteUser(user: UserAccount) {
    if (
      !window.confirm(
        `Delete user "${user.name}"? This action cannot be undone.`
      )
    ) {
      return;
    }

    setError("");
    setMessage("");

    try {
      const response = await fetch(`/api/master/tenants/${user.id}`, {
        method: "DELETE",
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to delete user account.");
      }

      setMessage(result.message || "User account deleted.");
      await loadUsers();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete user account."
      );
    }
  }

  return (
    <MasterShell>
      <div className="page-content">
        <div className="page-heading">
          <div>
            <div className="eyebrow">ACCOUNT MANAGEMENT</div>
            <h1>Users</h1>
            <p>Manage user accounts and access to the Nawa-X platform.</p>
          </div>

          <button
            type="button"
            className="button-primary"
            onClick={openAddModal}
          >
            + Add User
          </button>
        </div>

        {error && (
          <div className="panel" style={{ color: "#d9534f", marginBottom: 16 }}>
            {error}
          </div>
        )}

        {message && (
          <div className="panel" style={{ color: "#16845b", marginBottom: 16 }}>
            {message}
          </div>
        )}

        <section className="panel">
          <div className="panel-header">
            <div>
              <h2>User Accounts</h2>
              <p>{users.length} registered accounts</p>
            </div>

            <button
              type="button"
              className="button-secondary"
              onClick={() => void loadUsers()}
              disabled={loading}
            >
              ↻ Refresh
            </button>
          </div>

          {loading ? (
            <div className="coming-soon">Loading user accounts...</div>
          ) : users.length === 0 ? (
            <div className="coming-soon">
              No user accounts yet. Click Add User to create one.
            </div>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    <th style={thStyle}>Name</th>
                    <th style={thStyle}>Email</th>
                    <th style={thStyle}>Status</th>
                    <th style={thStyle}>Created</th>
                    <th style={{ ...thStyle, textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user.id}>
                      <td style={tdStyle}>
                        <strong>{user.name}</strong>
                      </td>
                      <td style={tdStyle}>{user.email}</td>
                      <td style={tdStyle}>
                        <span
                          style={{
                            color: user.isActive ? "#16845b" : "#d9534f",
                            fontWeight: 600,
                          }}
                        >
                          {user.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td style={tdStyle}>
                        {new Date(user.createdAt).toLocaleDateString()}
                      </td>
                      <td style={{ ...tdStyle, textAlign: "right" }}>
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "flex-end",
                            gap: 8,
                            flexWrap: "wrap",
                          }}
                        >
                          <button
                            type="button"
                            className="button-secondary"
                            onClick={() => openEditModal(user)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="button-secondary"
                            onClick={() => void toggleStatus(user)}
                          >
                            {user.isActive ? "Deactivate" : "Activate"}
                          </button>
                          <button
                            type="button"
                            className="button-secondary"
                            style={{ color: "#d9534f" }}
                            onClick={() => void deleteUser(user)}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {modalOpen && (
        <div
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
          style={overlayStyle}
        >
          <section
            className="panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-modal-title"
            style={modalStyle}
          >
            <div className="panel-header">
              <div>
                <h2 id="user-modal-title">
                  {editingId ? "Edit User" : "Add User"}
                </h2>
                <p>
                  {editingId
                    ? "Update account details and login credentials."
                    : "Create a new user account for Nawa-X."}
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit}>
              <div style={{ display: "grid", gap: 16 }}>
                <label style={fieldStyle}>
                  <span>Name</span>
                  <input
                    value={form.name}
                    onChange={(event) =>
                      setForm({ ...form, name: event.target.value })
                    }
                    required
                    maxLength={100}
                    placeholder="Enter user name"
                    style={inputStyle}
                  />
                </label>

                <label style={fieldStyle}>
                  <span>Email</span>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(event) =>
                      setForm({ ...form, email: event.target.value })
                    }
                    required
                    maxLength={254}
                    placeholder="user@example.com"
                    autoComplete="email"
                    style={inputStyle}
                  />
                </label>

                <label style={fieldStyle}>
                  <span>
                    Password {editingId ? "(Leave blank to keep current)" : ""}
                  </span>
                  <input
                    type="password"
                    value={form.password}
                    onChange={(event) =>
                      setForm({ ...form, password: event.target.value })
                    }
                    required={!editingId}
                    minLength={8}
                    autoComplete="new-password"
                    placeholder={
                      editingId ? "Optional new password" : "Minimum 8 characters"
                    }
                    style={inputStyle}
                  />
                </label>
              </div>

              {error && (
                <p style={{ color: "#d9534f", marginTop: 14, fontSize: 13 }}>
                  {error}
                </p>
              )}

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: 10,
                  marginTop: 24,
                }}
              >
                <button
                  type="button"
                  className="button-secondary"
                  onClick={closeModal}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="button-primary"
                  disabled={saving}
                >
                  {saving
                    ? "Saving..."
                    : editingId
                      ? "Save Changes"
                      : "Create User"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </MasterShell>
  );
}

const thStyle: React.CSSProperties = {
  padding: "14px 12px",
  textAlign: "left",
  fontSize: 12,
  color: "var(--muted)",
  borderBottom: "1px solid var(--border)",
  whiteSpace: "nowrap",
};

const tdStyle: React.CSSProperties = {
  padding: "16px 12px",
  borderBottom: "1px solid var(--border)",
  fontSize: 13,
  verticalAlign: "middle",
};

const overlayStyle: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  zIndex: 1000,
  background: "rgba(15, 23, 42, 0.45)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 20,
};

const modalStyle: React.CSSProperties = {
  width: "100%",
  maxWidth: 400,
  maxHeight: "90vh",
  overflowY: "auto",
  padding: 15,
  borderRadius: 16,
  background: "#ffffff",
  boxShadow: "0 24px 80px rgba(15, 23, 42, 0.22)",
};

const fieldStyle: React.CSSProperties = {
  display: "grid",
  gap: 9,
  fontSize: 13,
  fontWeight: 600,
  color: "#344054",
};

const inputStyle: React.CSSProperties = {
  boxSizing: "border-box",
  width: "100%",
  height: 38,
  padding: "0 14px",
  border: "1px solid #e2e8f0",
  borderRadius: 10,
  background: "#f8fafc",
  color: "#172033",
  outline: "none",
  fontSize: 14,
};
