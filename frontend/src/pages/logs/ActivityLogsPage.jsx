import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useUndo } from "../../context/UndoContext";
import { ROLE_LABELS } from "../../utils/permissions";
import { AppLayout } from "../../components/layout/AppLayout";

const KNOWN_ACTION_TYPES = [
  "BOX_BOOKED",
  "BOX_UPDATED",
  "BOX_CANCELLED",
  "BOX_PICKED_UP",
  "BOX_ASSIGNED_BATCH",
  "BOX_MOVED_BATCH",
  "BOX_STATUS_CHANGED",
  "BOX_DELIVERED",
  "BATCH_CREATED",
  "BATCH_STATUS_UPDATED",
  "PAYMENT_RECORDED",
  "PAYMENT_VERIFIED",
  "PAYMENT_REJECTED",
  "SETTINGS_UPDATED",
  "PROFILE_UPDATED",
];

export function ActivityLogsPage() {
  const { user } = useAuth();
  const { undoTick } = useUndo();
  const isAdmin = user?.role === "admin";

  const [logs, setLogs] = useState([]);
  const [users, setUsers] = useState([]);
  const [actionTypes, setActionTypes] = useState(KNOWN_ACTION_TYPES);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [dateFilter, setDateFilter] = useState("");
  const [userFilter, setUserFilter] = useState("all");
  const [actionFilter, setActionFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    if (!isAdmin) return;
    api
      .get("/users")
      .then((res) => setUsers(res.data.users || []))
      .catch(() => {});
  }, [isAdmin, undoTick]);

  useEffect(() => {
    api
      .get("/logs", {
        params: {
          date: dateFilter || "",
          user_id: isAdmin ? userFilter : "all",
          action: isAdmin ? actionFilter : "all",
          page,
          limit: pageSize,
        },
      })
      .then((res) => {
        const rows = res.data.logs || [];
        setLogs(rows);
        setTotal(res.data.pagination?.total || 0);
        setTotalPages(res.data.pagination?.totalPages || 1);
        if (rows.length > 0) {
          setActionTypes((prev) =>
            Array.from(new Set([...prev, ...rows.map((l) => l.action)])).sort()
          );
        }
      });
  }, [isAdmin, dateFilter, userFilter, actionFilter, page, pageSize, undoTick]);

  const formatTransition = (l) => {
    if (l.old_batch || l.new_batch) {
      return `${l.old_batch ?? "—"} → ${l.new_batch ?? "—"}`;
    }
    if (l.old_status || l.new_status) {
      return `${l.old_status ?? "—"} → ${l.new_status ?? "—"}`;
    }
    return "—";
  };

  if (!isAdmin) {
    return (
      <AppLayout breadcrumb="My Activity">
        <div className="space-y-5">
          <div>
            <h1 className="text-2xl font-bold text-[var(--pp-primary)] font-display">
              My Activity History
            </h1>
            <p className="text-sm text-[var(--pp-muted)] mt-1">
              Showing actions performed by {user?.name} (
              {ROLE_LABELS[user?.role] || user?.role}).
            </p>
          </div>

          <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--pp-line)] bg-[var(--pp-subtle)] text-xs font-semibold text-[var(--pp-muted)]">
                    <th className="py-3 px-6">Timestamp</th>
                    <th className="py-3 px-4">Action</th>
                    <th className="py-3 px-4">Target</th>
                    <th className="py-3 px-4">Transition</th>
                    <th className="py-3 px-6">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--pp-line)] text-xs">
                  {logs.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-10 text-center text-sm text-[var(--pp-muted)]"
                      >
                        You have not recorded any actions yet.
                      </td>
                    </tr>
                  ) : (
                    logs.map((l) => (
                      <tr key={l.log_id} className="hover:bg-[var(--pp-subtle)]/50">
                        <td className="py-3 px-6 font-mono text-[var(--pp-muted)] whitespace-nowrap">
                          {l.timestamp}
                        </td>
                        <td className="py-3 px-4 font-mono font-semibold text-[var(--pp-primary)]">
                          {l.action}
                        </td>
                        <td className="py-3 px-4 font-mono">
                          {l.tracking_number || l.batch_code || "Payment/Record"}
                        </td>
                        <td className="py-3 px-4 text-[var(--pp-muted)]">
                          {formatTransition(l)}
                        </td>
                        <td className="py-3 px-6">{l.remarks}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {total > pageSize && (
              <div className="px-6 py-3 border-t border-[var(--pp-line)] flex items-center justify-between text-xs text-[var(--pp-muted)]">
                <span>
                  Showing <span className="font-mono font-medium text-[var(--pp-text)]">{total}</span> entry(ies)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="p-1.5 border border-[var(--pp-line)] rounded hover:bg-[var(--pp-subtle)] disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="font-mono">
                    {page} / {totalPages}
                  </span>
                  <button
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="p-1.5 border border-[var(--pp-line)] rounded hover:bg-[var(--pp-subtle)] disabled:opacity-40"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout breadcrumb="Activity Logs">
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-[var(--pp-primary)] font-display">
            System Activity Logs
          </h1>
          <p className="text-sm text-[var(--pp-muted)] mt-1">
            Immutable audit trail recording who changed what, their role, and when
            across boxes, batches, and payments.
          </p>
        </div>

        {/* Filters */}
        <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-[var(--pp-muted)] mb-1">
              Filter by Date
            </label>
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-1.5 text-xs font-mono bg-[var(--pp-input-bg)] border border-[var(--pp-line)] rounded-md"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[var(--pp-muted)] mb-1">
              Filter by User
            </label>
            <select
              value={userFilter}
              onChange={(e) => {
                setUserFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-1.5 text-xs bg-[var(--pp-input-bg)] border border-[var(--pp-line)] rounded-md"
            >
              <option value="all">All Users</option>
              {users.map((u) => (
                <option key={u.user_id} value={u.user_id}>
                  {u.name} ({ROLE_LABELS[u.role] || u.role})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[var(--pp-muted)] mb-1">
              Filter by Action
            </label>
            <select
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-1.5 text-xs bg-[var(--pp-input-bg)] border border-[var(--pp-line)] rounded-md"
            >
              <option value="all">All Actions</option>
              {actionTypes.map((act) => (
                <option key={act} value={act}>
                  {act}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <button
              onClick={() => {
                setDateFilter("");
                setUserFilter("all");
                setActionFilter("all");
                setPage(1);
              }}
              className="px-4 py-1.5 text-xs font-medium border border-[var(--pp-line)] rounded-md hover:bg-[var(--pp-subtle)]"
            >
              Reset Filters
            </button>
          </div>
        </div>

        {/* Logs Table */}
        <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--pp-line)] bg-[var(--pp-subtle)] text-xs font-semibold text-[var(--pp-muted)]">
                  <th className="py-3 px-6">Timestamp</th>
                  <th className="py-3 px-4">Changed By & Role</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Target</th>
                  <th className="py-3 px-4">Transition</th>
                  <th className="py-3 px-6">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--pp-line)] text-xs">
                {logs.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-10 text-center text-[var(--pp-muted)] text-sm"
                    >
                      No activity logs match your filters.
                    </td>
                  </tr>
                ) : (
                  logs.map((l) => (
                    <tr key={l.log_id} className="hover:bg-[var(--pp-subtle)]">
                      <td className="py-3 px-6 font-mono text-[var(--pp-muted)] whitespace-nowrap">
                        {l.timestamp}
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-medium">{l.actor_name || "System"}</span>
                        <span className="text-[var(--pp-muted)] ml-1.5">
                          ({ROLE_LABELS[l.changed_by_role] || l.changed_by_role})
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono font-semibold text-[var(--pp-primary)]">
                        {l.action}
                      </td>
                      <td className="py-3 px-4 font-mono">
                        {l.tracking_number || l.batch_code || "Booking/Payment"}
                      </td>
                      <td className="py-3 px-4 text-[var(--pp-muted)]">
                        {formatTransition(l)}
                      </td>
                      <td className="py-3 px-6 max-w-sm">{l.remarks}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="px-6 py-3 border-t border-[var(--pp-line)] flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--pp-muted)]">
            <div className="flex items-center gap-3">
              <span>
                Showing{" "}
                <span className="font-mono font-medium text-[var(--pp-text)]">
                  {total}
                </span>{" "}
                log entry(ies)
              </span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                aria-label="Rows per page"
                className="px-2 py-1 text-xs bg-[var(--pp-input-bg)] border border-[var(--pp-line)] rounded"
              >
                <option value={10}>10 / page</option>
                <option value={25}>25 / page</option>
                <option value={50}>50 / page</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-1.5 border border-[var(--pp-line)] rounded hover:bg-[var(--pp-subtle)] disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-mono">
                {page} / {totalPages}
              </span>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="p-1.5 border border-[var(--pp-line)] rounded hover:bg-[var(--pp-subtle)] disabled:opacity-40"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
