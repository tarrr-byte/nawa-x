"use client";
import { createPortal } from "react-dom";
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
  const [deleteTarget, setDeleteTarget] = useState<UserAccount | null>(null);
  const [deleting, setDeleting] = useState(false);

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
        err instanceof Error ? err.message : "Unable to fetch user accounts.",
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
        err instanceof Error ? err.message : "Unable to save user account.",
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
        err instanceof Error ? err.message : "Unable to update user status.",
      );
    }
  }

  function requestDeleteUser(user: UserAccount) {
    setError("");
    setMessage("");
    setDeleteTarget(user);
  }

  async function deleteUser() {
    if (!deleteTarget || deleting) return;

    setDeleting(true);
    setError("");

    try {
      const response = await fetch(`/api/master/tenants/${deleteTarget.id}`, {
        method: "DELETE",
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Unable to delete user account.");
      }

      setDeleteTarget(null);
      setMessage(result.message || "User account deleted.");
      await loadUsers();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete user account.",
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <MasterShell>
      <div className="page-heading">
        <div>
          <div className="eyebrow">ACCOUNT MANAGEMENT</div>
          <h1>Users</h1>
          <p>Manage user accounts and access to the Nawa-X platform.</p>
        </div>

        <button type="button" className="button-primary" onClick={openAddModal}>
          + Add User
        </button>
      </div>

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
          <div className="users-table-wrapper">
            <table className="users-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th className="users-cell-right">Actions</th>
                </tr>
              </thead>

              <tbody>
                {users.map((user) => (
                  <tr key={user.id}>
                    <td>
                      <strong>{user.name}</strong>
                    </td>
                    <td>{user.email}</td>
                    <td>
                      <span
                        className={
                          user.isActive
                            ? "users-status users-status-active"
                            : "users-status users-status-inactive"
                        }
                      >
                        {user.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td>{new Date(user.createdAt).toLocaleDateString()}</td>
                    <td className="users-cell-right">
                      <div className="users-actions">
                        <button
                          type="button"
                          className="users-icon-button users-edit-icon"
                          onClick={() => openEditModal(user)}
                          title="Edit User"
                          aria-label={`Edit ${user.name}`}
                        >
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M12 20h9" />
                            <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4Z" />
                          </svg>
                        </button>

                        <button
                          type="button"
                          className={`users-icon-button ${
                            user.isActive
                              ? "users-power-active"
                              : "users-power-inactive"
                          }`}
                          onClick={() => void toggleStatus(user)}
                          title={
                            user.isActive ? "Deactivate User" : "Activate User"
                          }
                          aria-label={
                            user.isActive ? "Deactivate User" : "Activate User"
                          }
                        >
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M12 2v10" />
                            <path d="M18.4 5.6a9 9 0 1 1-12.8 0" />
                          </svg>
                        </button>

                        <button
                          type="button"
                          className="users-icon-button users-delete-icon"
                          onClick={() => requestDeleteUser(user)}
                          title="Delete User"
                          aria-label={`Delete ${user.name}`}
                        >
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M3 6h18" />
                            <path d="M8 6V4h8v2" />
                            <path d="m19 6-1 14H6L5 6" />
                            <path d="M10 11v5M14 11v5" />
                          </svg>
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

      {modalOpen &&
        createPortal(
          <div
            className="users-modal-overlay"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) closeModal();
            }}
          >
            <section
              className="panel users-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="user-modal-title"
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
                <div className="users-form-fields">
                  <label className="users-field">
                    <span>Name</span>
                    <input
                      value={form.name}
                      onChange={(event) =>
                        setForm({ ...form, name: event.target.value })
                      }
                      required
                      maxLength={100}
                      placeholder="Enter user name"
                    />
                  </label>

                  <label className="users-field">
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
                    />
                  </label>

                  <label className="users-field">
                    <span>
                      Password{" "}
                      {editingId ? "(Leave blank to keep current)" : ""}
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
                        editingId
                          ? "Optional new password"
                          : "Minimum 8 characters"
                      }
                    />
                  </label>
                </div>

                <div className="users-modal-actions">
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
          </div>,
          document.body,
        )}

      {deleteTarget &&
        createPortal(
          <div
            className="users-delete-overlay"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !deleting) {
                setDeleteTarget(null);
              }
            }}
          >
            <section
              className="users-delete-modal"
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="delete-modal-title"
              aria-describedby="delete-modal-description"
            >
              <div className="users-delete-icon-circle">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M3 6h18" />
                  <path d="M8 6V4h8v2" />
                  <path d="m19 6-1 14H6L5 6" />
                  <path d="M10 11v5M14 11v5" />
                </svg>
              </div>

              <h2 id="delete-modal-title">Delete User?</h2>

              <p id="delete-modal-description">
                Are you sure you want to delete{" "}
                <strong>{deleteTarget.name}</strong>? This action cannot be
                undone.
              </p>

              <div className="users-delete-modal-actions">
                <button
                  type="button"
                  className="users-delete-cancel"
                  onClick={() => setDeleteTarget(null)}
                  disabled={deleting}
                >
                  Cancel
                </button>

                <button
                  type="button"
                  className="users-delete-confirm"
                  onClick={() => void deleteUser()}
                  disabled={deleting}
                >
                  {deleting ? "Deleting..." : "Delete User"}
                </button>
              </div>
            </section>
          </div>,
          document.body,
        )}
    </MasterShell>
  );
}
