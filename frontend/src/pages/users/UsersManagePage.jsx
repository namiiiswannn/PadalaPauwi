import { useEffect, useState } from "react";
import { Lock, Plus, Trash2 } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useUndo } from "../../context/UndoContext";
import { formatDateShort, formatPHP } from "../../utils/format";
import {
  ALLOWED_STAFF_ROLES,
  ROLE_LABELS,
  STAFF_ROLE_DESCRIPTIONS,
} from "../../utils/permissions";
import {
  validateConfirmPassword,
  validateEmail,
  validateFullName,
  validatePassword,
  validatePhMobile,
} from "../../utils/validators";
import { AppLayout } from "../../components/layout/AppLayout";
import { Alert } from "../../components/ui/Alert";
import { FormField, inputClass } from "../../components/ui/FormField";
import { Modal } from "../../components/ui/Modal";

const DEFAULT_SETTINGS = {
  companyName: "PadalaPauwi Cargo",
  supportHotline: "+63 2 8555 0199",
  rates: { Mini: 2800, Regular: 4500, Mega: 6200 },
  defaultMaxBoxes: 200,
  autoCloseFullBatch: true,
  requirePaymentVerification: true,
};

export function UsersManagePage() {
  const { user: currentUser } = useAuth();
  const { undoTick } = useUndo();
  const isAdmin = currentUser?.role === "admin";

  const [tab, setTab] = useState("users");
  const [users, setUsers] = useState([]);
  const [draftSettings, setDraftSettings] = useState(DEFAULT_SETTINGS);
  const [createOpen, setCreateOpen] = useState(false);

  const [staffName, setStaffName] = useState("");
  const [staffEmail, setStaffEmail] = useState("");
  const [staffRole, setStaffRole] = useState("pickup_staff");
  const [staffContact, setStaffContact] = useState("");
  const [staffPassword, setStaffPassword] = useState("");
  const [staffConfirm, setStaffConfirm] = useState("");
  const [dirty, setDirty] = useState({});
  const [msg, setMsg] = useState({ type: "", text: "" });

  const load = async () => {
    const [usrRes, setRes] = await Promise.all([
      api.get("/users"),
      api.get("/settings").catch(() => ({ data: { settings: DEFAULT_SETTINGS } })),
    ]);
    setUsers(usrRes.data.users || []);
    if (setRes.data?.settings) {
      setDraftSettings(setRes.data.settings);
    }
  };

  useEffect(() => {
    load();
  }, [undoTick]);

  const nameErr = dirty.name ? validateFullName(staffName) : null;
  const emailErr = dirty.email ? validateEmail(staffEmail) : null;
  const contactErr = dirty.contact ? validatePhMobile(staffContact) : null;
  const passErr = dirty.password ? validatePassword(staffPassword) : null;
  const confirmErr = dirty.confirm
    ? validateConfirmPassword(staffPassword, staffConfirm)
    : null;

  const isStaffFormValid =
    validateFullName(staffName) === null &&
    validateEmail(staffEmail) === null &&
    validatePhMobile(staffContact) === null &&
    validatePassword(staffPassword) === null &&
    validateConfirmPassword(staffPassword, staffConfirm) === null;

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setDirty({
      name: true,
      email: true,
      contact: true,
      password: true,
      confirm: true,
    });
    if (!isStaffFormValid) return;

    try {
      await api.post("/users", {
        name: staffName,
        email: staffEmail,
        role: staffRole,
        contact_number: staffContact,
        password: staffPassword,
        confirm_password: staffConfirm,
      });
      setCreateOpen(false);
      setStaffName("");
      setStaffEmail("");
      setStaffContact("");
      setStaffPassword("");
      setStaffConfirm("");
      setDirty({});
      setMsg({
        type: "success",
        text: `Staff account created for ${staffName} (${ROLE_LABELS[staffRole]}).`,
      });
      load();
    } catch (err) {
      setMsg({
        type: "error",
        text: err.response?.data?.message || "Failed to create account.",
      });
    }
  };

  const handleUpdateRoleStatus = async (userId, nextRole, nextActive) => {
    try {
      await api.patch(`/users/${userId}`, {
        role: nextRole,
        active: Boolean(nextActive),
      });
      setMsg({
        type: "success",
        text: "Updated user role and account status.",
      });
      load();
    } catch (err) {
      setMsg({
        type: "error",
        text: err.response?.data?.message || "Could not update user account.",
      });
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/users/${id}`);
      setMsg({ type: "success", text: "Removed user account." });
      load();
    } catch (err) {
      setMsg({
        type: "error",
        text: err.response?.data?.message || "Cannot delete user.",
      });
    }
  };

  const handleSaveRates = async (e) => {
    e.preventDefault();
    try {
      const res = await api.patch("/settings", draftSettings);
      if (res.data?.settings) {
        setDraftSettings(res.data.settings);
      }
      setMsg({
        type: "success",
        text: "Saved system box rates and operational settings.",
      });
    } catch (err) {
      setMsg({
        type: "error",
        text: err.response?.data?.message || "Could not save system settings.",
      });
    }
  };

  return (
    <AppLayout
      breadcrumb="Users & Settings"
      action={
        isAdmin && tab === "users" ? (
          <button
            onClick={() => {
              setDirty({});
              setCreateOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[var(--pp-accent)] rounded-md hover:bg-[var(--pp-accent-hover)] whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create Staff Account</span>
          </button>
        ) : undefined
      }
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[var(--pp-primary)] font-display">
              Users, Staff Roles & Settings
            </h1>
            <p className="text-sm text-[var(--pp-muted)] mt-1">
              Create job-specific staff accounts, manage active user access, and
              configure PHP balikbayan box rates.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[var(--pp-subtle)] border border-[var(--pp-line)] rounded-md self-start">
            <button
              onClick={() => setTab("users")}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                tab === "users"
                  ? "bg-[var(--pp-surface)] text-[var(--pp-primary)] shadow-sm"
                  : "text-[var(--pp-muted)] hover:text-[var(--pp-text)]"
              }`}
            >
              Users & Staff Roles
            </button>
            <button
              onClick={() => setTab("rates")}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                tab === "rates"
                  ? "bg-[var(--pp-surface)] text-[var(--pp-primary)] shadow-sm"
                  : "text-[var(--pp-muted)] hover:text-[var(--pp-text)]"
              }`}
            >
              Box Rates & Operations
            </button>
          </div>
        </div>

        {msg.text && <Alert type={msg.type} message={msg.text} />}

        {!isAdmin && (
          <div className="p-4 rounded-md bg-amber-500/10 border border-amber-500/30 text-xs text-amber-700 dark:text-amber-300 flex items-center gap-2">
            <Lock className="w-4 h-4 shrink-0" />
            <span>
              Role assignment, staff creation, and rate settings are restricted to
              Administrators.
            </span>
          </div>
        )}

        {tab === "users" && (
          <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-[var(--pp-line)]">
              <h2 className="text-sm font-semibold text-[var(--pp-primary)]">
                Registered Accounts ({users.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--pp-line)] bg-[var(--pp-subtle)] text-xs font-semibold text-[var(--pp-muted)]">
                    <th className="py-3 px-6">Name & Email</th>
                    <th className="py-3 px-4">Contact</th>
                    <th className="py-3 px-4">Job Role</th>
                    <th className="py-3 px-4">Joined</th>
                    <th className="py-3 px-6 text-right">Access & Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--pp-line)] text-sm">
                  {users.map((u) => {
                    const isSelf = u.user_id === currentUser?.user_id;
                    const isActive = Boolean(u.active);
                    return (
                      <tr key={u.user_id} className="hover:bg-[var(--pp-subtle)]">
                        <td className="py-3 px-6">
                          <div className="font-semibold">
                            {u.name}
                            {isSelf && (
                              <span className="ml-1.5 text-[11px] font-medium text-[var(--pp-accent)]">
                                (You)
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[var(--pp-muted)]">{u.email}</div>
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-[var(--pp-muted)]">
                          {u.contact_number}
                        </td>
                        <td className="py-3 px-4">
                          {isAdmin && !isSelf && u.role !== "client" ? (
                            <select
                              value={u.role}
                              onChange={(e) =>
                                handleUpdateRoleStatus(u.user_id, e.target.value, isActive)
                              }
                              className="px-2.5 py-1 text-xs bg-[var(--pp-input-bg)] border border-[var(--pp-line)] rounded"
                            >
                              {ALLOWED_STAFF_ROLES.map((r) => (
                                <option key={r} value={r}>
                                  {ROLE_LABELS[r]}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="text-xs font-semibold text-[var(--pp-primary)]">
                              {ROLE_LABELS[u.role] || u.role}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-[var(--pp-muted)]">
                          {formatDateShort(u.created_at)}
                        </td>
                        <td className="py-3 px-6 text-right">
                          {isAdmin && !isSelf ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                onClick={() =>
                                  handleUpdateRoleStatus(u.user_id, u.role, !isActive)
                                }
                                className={`px-3 py-1 text-xs font-semibold rounded border ${
                                  isActive
                                    ? "text-emerald-600 dark:text-emerald-400 border-emerald-500/40 bg-emerald-500/10"
                                    : "text-red-600 dark:text-red-400 border-red-500/40 bg-red-500/10"
                                }`}
                              >
                                {isActive ? "Active" : "Suspended"}
                              </button>
                              <button
                                onClick={() => handleDelete(u.user_id)}
                                title="Delete account"
                                aria-label="Delete account"
                                className="p-1.5 text-[var(--pp-muted)] hover:text-red-600 rounded"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                              Active
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "rates" && (
          <form
            onSubmit={handleSaveRates}
            className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-6 space-y-6 max-w-3xl"
          >
            <div className="space-y-4">
              <h2 className="text-sm font-semibold text-[var(--pp-primary)]">
                Company & Support Identity
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Forwarder Name">
                  <input
                    type="text"
                    disabled={!isAdmin}
                    value={draftSettings.companyName}
                    onChange={(e) =>
                      setDraftSettings((s) => ({ ...s, companyName: e.target.value }))
                    }
                    className={inputClass(false)}
                  />
                </FormField>
                <FormField label="Customer Support Hotline">
                  <input
                    type="text"
                    disabled={!isAdmin}
                    value={draftSettings.supportHotline}
                    onChange={(e) =>
                      setDraftSettings((s) => ({
                        ...s,
                        supportHotline: e.target.value,
                      }))
                    }
                    className={inputClass(false, "font-mono")}
                  />
                </FormField>
              </div>
            </div>

            <div className="pt-5 border-t border-[var(--pp-line)] space-y-4">
              <h2 className="text-sm font-semibold text-[var(--pp-primary)]">
                Standard Balikbayan Box Rates (PHP)
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {["Mini", "Regular", "Mega"].map((size) => (
                  <FormField
                    key={size}
                    label={`${size} Box (${formatPHP(draftSettings.rates?.[size] ?? 0)})`}
                  >
                    <input
                      type="number"
                      min={500}
                      disabled={!isAdmin}
                      value={draftSettings.rates?.[size] ?? 0}
                      onChange={(e) =>
                        setDraftSettings((s) => ({
                          ...s,
                          rates: {
                            ...s.rates,
                            [size]: Number(e.target.value) || 0,
                          },
                        }))
                      }
                      className={inputClass(false, "font-mono")}
                    />
                  </FormField>
                ))}
              </div>
            </div>

            <div className="pt-5 border-t border-[var(--pp-line)] space-y-3">
              <h2 className="text-sm font-semibold text-[var(--pp-primary)]">
                Batch & Payment Rules
              </h2>
              <div className="max-w-xs">
                <FormField
                  label="Default Container Capacity (max_boxes)"
                  helperText="Whole number between 1 and 500"
                >
                  <input
                    type="number"
                    min={1}
                    max={500}
                    disabled={!isAdmin}
                    value={draftSettings.defaultMaxBoxes}
                    onChange={(e) =>
                      setDraftSettings((s) => ({
                        ...s,
                        defaultMaxBoxes: Number(e.target.value) || 200,
                      }))
                    }
                    className={inputClass(false, "font-mono")}
                  />
                </FormField>
              </div>

              <label className="flex items-center gap-2.5 text-sm cursor-pointer pt-1">
                <input
                  type="checkbox"
                  disabled={!isAdmin}
                  checked={Boolean(draftSettings.autoCloseFullBatch)}
                  onChange={(e) =>
                    setDraftSettings((s) => ({
                      ...s,
                      autoCloseFullBatch: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded border-[var(--pp-line)] text-[var(--pp-accent)]"
                />
                <span>
                  Automatically close open batches when box count reaches max_boxes
                </span>
              </label>

              <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!isAdmin}
                  checked={Boolean(draftSettings.requirePaymentVerification)}
                  onChange={(e) =>
                    setDraftSettings((s) => ({
                      ...s,
                      requirePaymentVerification: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded border-[var(--pp-line)] text-[var(--pp-accent)]"
                />
                <span>
                  Count payments toward booking balance only after Payment Staff
                  verification
                </span>
              </label>
            </div>

            {isAdmin && (
              <div className="pt-4 border-t border-[var(--pp-line)] flex justify-end">
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold text-white bg-[var(--pp-accent)] rounded-md hover:bg-[var(--pp-accent-hover)]"
                >
                  Save Settings
                </button>
              </div>
            )}
          </form>
        )}
      </div>

      {/* Create Staff Modal */}
      <Modal
        open={createOpen}
        title="Create Staff Account"
        subtitle="Staff accounts have job-specific access. Client accounts are created only through registration."
        onClose={() => setCreateOpen(false)}
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
          <FormField
            label="Full Name"
            helperText="Letters, spaces, hyphen, period, apostrophe only"
            error={nameErr}
            required
          >
            <input
              type="text"
              value={staffName}
              onChange={(e) => {
                setStaffName(e.target.value);
                setDirty((d) => ({ ...d, name: true }));
              }}
              placeholder="Juan Dela Cruz"
              className={inputClass(Boolean(nameErr))}
            />
          </FormField>

          <FormField
            label="Work Email"
            helperText="Unique work email up to 100 characters"
            error={emailErr}
            required
          >
            <input
              type="email"
              value={staffEmail}
              onChange={(e) => {
                setStaffEmail(e.target.value);
                setDirty((d) => ({ ...d, email: true }));
              }}
              placeholder="juan@example.com"
              className={inputClass(Boolean(emailErr))}
            />
          </FormField>

          <FormField
            label="Job Role"
            helperText={STAFF_ROLE_DESCRIPTIONS[staffRole]}
            required
          >
            <select
              value={staffRole}
              onChange={(e) => setStaffRole(e.target.value)}
              className={inputClass(false)}
            >
              {ALLOWED_STAFF_ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]} — {STAFF_ROLE_DESCRIPTIONS[r]}
                </option>
              ))}
            </select>
          </FormField>

          <FormField
            label="Philippine Mobile Number"
            helperText="11 digits starting with 09, no spaces"
            error={contactErr}
            required
          >
            <input
              type="text"
              value={staffContact}
              onChange={(e) => {
                setStaffContact(e.target.value);
                setDirty((d) => ({ ...d, contact: true }));
              }}
              placeholder="09171234567"
              className={inputClass(Boolean(contactErr), "font-mono")}
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField
              label="Initial Password"
              helperText="8-64 chars, upper, lower, number, @$!%*?&#"
              error={passErr}
              required
            >
              <input
                type="password"
                value={staffPassword}
                onChange={(e) => {
                  setStaffPassword(e.target.value);
                  setDirty((d) => ({ ...d, password: true }));
                }}
                placeholder="Min. 8 characters"
                className={inputClass(Boolean(passErr))}
              />
            </FormField>

            <FormField
              label="Confirm Password"
              helperText="Must match password above"
              error={confirmErr}
              required
            >
              <input
                type="password"
                value={staffConfirm}
                onChange={(e) => {
                  setStaffConfirm(e.target.value);
                  setDirty((d) => ({ ...d, confirm: true }));
                }}
                placeholder="Repeat password"
                className={inputClass(Boolean(confirmErr))}
              />
            </FormField>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--pp-line)]">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 text-xs font-semibold border border-[var(--pp-line)] rounded-md hover:bg-[var(--pp-subtle)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isStaffFormValid}
              className="px-4 py-2 text-xs font-semibold text-white bg-[var(--pp-accent)] rounded-md hover:bg-[var(--pp-accent-hover)] disabled:opacity-40"
            >
              Create Staff Account
            </button>
          </div>
        </form>
      </Modal>
    </AppLayout>
  );
}
