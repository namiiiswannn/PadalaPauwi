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

export function CollectionsChart({ data }) {
  return (
    <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-5">
      <h2 className="text-sm font-semibold text-[var(--pp-primary)]">
        Collections Overview (PHP)
      </h2>
      <p className="text-xs text-[var(--pp-muted)] mt-0.5 mb-4">
        Verified collections vs. pending verification
      </p>
      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data || []} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--pp-chart-grid)" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--pp-chart-tick)" }} />
            <YAxis tick={{ fontSize: 11, fill: "var(--pp-chart-tick)" }} />
            <Tooltip
              formatter={(v) => formatPHP(Number(v ?? 0))}
              contentStyle={{
                fontSize: 12,
                borderRadius: 6,
                backgroundColor: "var(--pp-surface)",
                border: "1px solid var(--pp-line)",
                color: "var(--pp-text)",
              }}
            />
            <Bar dataKey="amount" name="PHP" fill="var(--pp-accent)" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
