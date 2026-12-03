import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatPHP } from "../../utils/format";

export function CollectionsPerBatchChart({ data }) {
  return (
    <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-5">
      <h2 className="text-sm font-semibold text-[var(--pp-primary)]">
        Collections per Batch (PHP)
      </h2>
      <p className="text-xs text-[var(--pp-muted)] mt-0.5 mb-4">
        Verified collections vs. unpaid booking balances
      </p>
      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data || []} margin={{ top: 4, right: 8, left: -10, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--pp-chart-grid)" vertical={false} />
            <XAxis dataKey="batch" tick={{ fontSize: 10, fill: "var(--pp-chart-tick)" }} />
            <YAxis tick={{ fontSize: 11, fill: "var(--pp-chart-tick)" }} />
            <Tooltip
              formatter={(value) => formatPHP(Number(value ?? 0))}
              contentStyle={{
                fontSize: 12,
                borderRadius: 6,
                backgroundColor: "var(--pp-surface)",
                border: "1px solid var(--pp-line)",
                color: "var(--pp-text)",
              }}
            />
            <Bar dataKey="collected" name="Collected" fill="var(--pp-accent)" radius={[4, 4, 0, 0]} />
            <Bar dataKey="unpaid" name="Unpaid Balance" fill="#D97706" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
