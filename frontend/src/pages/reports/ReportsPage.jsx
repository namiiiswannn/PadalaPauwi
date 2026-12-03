import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Download, Printer } from "lucide-react";
import api from "../../services/api";
import { useUndo } from "../../context/UndoContext";
import { formatDateShort, formatPHP, getPhToday } from "../../utils/format";
import { AppLayout } from "../../components/layout/AppLayout";
import { Alert } from "../../components/ui/Alert";
import { BatchStatusLabel } from "../../components/ui/StatusText";

export function ReportsPage() {
  const { undoTick } = useUndo();
  const [report, setReport] = useState(null);
  const [msg, setMsg] = useState({ type: "", text: "" });

  useEffect(() => {
    api.get("/reports").then((res) => setReport(res.data));
  }, [undoTick]);

  if (!report) {
    return (
      <AppLayout breadcrumb="Reports">
        <div className="text-sm text-[var(--pp-muted)]">Loading reports...</div>
      </AppLayout>
    );
  }

  const totalRevenueTarget = Number(report.financial?.total_billed || 0);
  const totalCollected = Number(report.financial?.total_collected || 0);
  const totalPendingVerification = Number(report.financial?.pending_verification || 0);
  const totalBookings = Number(report.financial?.total_bookings || 0);
  const collectionRate =
    totalRevenueTarget > 0 ? Math.round((totalCollected / totalRevenueTarget) * 100) : 0;

  const batchFinancialData = (report.batchFinancials || []).map((bt) => ({
    batch: bt.batch_code,
    collected: Number(bt.collected || 0),
    unpaid: Number(bt.unpaid || 0),
    boxes: Number(bt.boxes || 0),
  }));

  const provinceData = (report.byProvince || []).map((r) => ({
    province: r.province,
    count: Number(r.count || 0),
  }));

  const tooltipStyle = {
    fontSize: 12,
    borderRadius: 6,
    backgroundColor: "var(--pp-surface)",
    border: "1px solid var(--pp-line)",
    color: "var(--pp-text)",
  };

  const handleExportCSV = () => {
    const today = report.as_of || getPhToday();
    const headers = [
      "Batch Code",
      "Origin",
      "Destination",
      "Status",
      "Boxes",
      "Collected PHP",
      "Unpaid PHP",
    ];
    const rows = (report.batchFinancials || []).map((bt) =>
      [
        bt.batch_code,
        bt.origin_country,
        bt.destination,
        bt.status,
        Number(bt.boxes || 0),
        Number(bt.collected || 0).toFixed(2),
        Number(bt.unpaid || 0).toFixed(2),
      ].join(",")
    );
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `padalapauwi-report-${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setMsg({
      type: "success",
      text: "Exported batch financial & cargo report CSV.",
    });
  };

  return (
    <AppLayout
      breadcrumb="Reports"
      action={
        <div className="flex items-center gap-2">
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-md hover:bg-[var(--pp-subtle)] whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print</span>
          </button>
          <button
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[var(--pp-accent)] rounded-md hover:bg-[var(--pp-accent-hover)] whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[var(--pp-primary)] font-display">
            Financial & Operational Reports
          </h1>
          <p className="text-sm text-[var(--pp-muted)] mt-1">
            Collections performance, provincial cargo distribution, and SLA delay
            audit as of {formatDateShort(report.as_of || getPhToday())}.
          </p>
        </div>

        {msg.text && <Alert type={msg.type} message={msg.text} />}

        {/* Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-5">
            <div className="text-xs font-medium text-[var(--pp-muted)]">
              Total Billed Bookings
            </div>
            <div className="text-2xl font-bold font-mono text-[var(--pp-primary)] mt-2 tabular-nums">
              {formatPHP(totalRevenueTarget)}
            </div>
            <div className="text-xs text-[var(--pp-muted)] mt-1">
              Across {totalBookings} bookings
            </div>
          </div>

          <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-5">
            <div className="text-xs font-medium text-[var(--pp-muted)]">
              Verified Collections
            </div>
            <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-2 tabular-nums">
              {formatPHP(totalCollected)}
            </div>
            <div className="text-xs text-[var(--pp-muted)] mt-1">
              {collectionRate}% collection rate
            </div>
          </div>

          <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-5">
            <div className="text-xs font-medium text-[var(--pp-muted)]">
              Pending Verification
            </div>
            <div className="text-2xl font-bold font-mono text-amber-600 dark:text-amber-400 mt-2 tabular-nums">
              {formatPHP(totalPendingVerification)}
            </div>
            <div className="text-xs text-[var(--pp-muted)] mt-1">
              Awaiting Payment Staff review
            </div>
          </div>

          <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-5">
            <div className="text-xs font-medium text-[var(--pp-muted)]">
              Delayed Batches (Past ETA)
            </div>
            <div className="text-2xl font-bold font-mono text-red-600 dark:text-red-400 mt-2 tabular-nums">
              {(report.delayedBatches || []).length}
            </div>
            <div className="text-xs text-[var(--pp-muted)] mt-1">
              In transit past target arrival
            </div>
          </div>
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-5">
            <h2 className="text-sm font-semibold text-[var(--pp-primary)]">
              Revenue vs. Unpaid Balance per Batch
            </h2>
            <p className="text-xs text-[var(--pp-muted)] mt-0.5 mb-4">
              Verified PHP collections compared against outstanding booking balances
            </p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={batchFinancialData}
                  margin={{ top: 4, right: 12, left: 0, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--pp-chart-grid)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="batch"
                    tick={{ fontSize: 11, fill: "var(--pp-chart-tick)" }}
                  />
                  <YAxis tick={{ fontSize: 11, fill: "var(--pp-chart-tick)" }} />
                  <Tooltip
                    formatter={(val) => formatPHP(Number(val ?? 0))}
                    contentStyle={tooltipStyle}
                  />
                  <Bar
                    dataKey="collected"
                    name="Collected"
                    fill="var(--pp-accent)"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="unpaid"
                    name="Unpaid"
                    fill="#D97706"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-5">
            <h2 className="text-sm font-semibold text-[var(--pp-primary)]">
              Boxes by Destination Province
            </h2>
            <p className="text-xs text-[var(--pp-muted)] mt-0.5 mb-4">
              Regional delivery demand across the Philippines
            </p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={provinceData}
                  margin={{ top: 4, right: 12, left: -16, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="var(--pp-chart-grid)"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="province"
                    tick={{ fontSize: 11, fill: "var(--pp-chart-tick)" }}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: "var(--pp-chart-tick)" }}
                  />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar
                    dataKey="count"
                    name="Boxes"
                    fill="var(--pp-primary)"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Breakdown Tables */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-[var(--pp-line)]">
              <h2 className="text-sm font-semibold text-[var(--pp-primary)]">
                Batched Boxes by OFW Origin Country
              </h2>
            </div>
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[var(--pp-line)] bg-[var(--pp-subtle)] text-xs font-semibold text-[var(--pp-muted)]">
                  <th className="py-2.5 px-6">Origin Country</th>
                  <th className="py-2.5 px-6 text-right">Assigned Boxes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--pp-line)]">
                {(report.byOrigin || []).map((row) => (
                  <tr key={row.origin_country}>
                    <td className="py-3 px-6 font-medium">{row.origin_country}</td>
                    <td className="py-3 px-6 text-right font-mono font-semibold text-[var(--pp-primary)]">
                      {row.count}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-[var(--pp-line)]">
              <h2 className="text-sm font-semibold text-[var(--pp-primary)]">
                Delayed Batches SLA Audit
              </h2>
            </div>
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[var(--pp-line)] bg-[var(--pp-subtle)] text-xs font-semibold text-[var(--pp-muted)]">
                  <th className="py-2.5 px-6">Batch Code</th>
                  <th className="py-2.5 px-4">Target ETA</th>
                  <th className="py-2.5 px-6 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--pp-line)]">
                {(report.delayedBatches || []).length === 0 ? (
                  <tr>
                    <td
                      colSpan={3}
                      className="py-8 text-center text-xs text-[var(--pp-muted)]"
                    >
                      No batches are currently overdue.
                    </td>
                  </tr>
                ) : (
                  (report.delayedBatches || []).map((bt) => (
                    <tr key={bt.batch_id}>
                      <td className="py-3 px-6 font-mono font-semibold text-[var(--pp-primary)]">
                        {bt.batch_code}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-red-600 dark:text-red-400">
                        {formatDateShort(bt.eta)}
                      </td>
                      <td className="py-3 px-6 text-right">
                        <BatchStatusLabel status={bt.status} delayed />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
