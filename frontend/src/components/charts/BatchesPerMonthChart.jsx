import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export function BatchesPerMonthChart({ data }) {
  return (
    <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-5">
      <h2 className="text-sm font-semibold text-[var(--pp-primary)]">
        Batches per Month
      </h2>
      <p className="text-xs text-[var(--pp-muted)] mt-0.5 mb-4">
        Scheduled container departures by month
      </p>
      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data || []} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--pp-chart-grid)" vertical={false} />
            <XAxis dataKey="month" tick={{ fontSize: 11, fill: "var(--pp-chart-tick)" }} />
            <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--pp-chart-tick)" }} />
            <Tooltip
              contentStyle={{
                fontSize: 12,
                borderRadius: 6,
                backgroundColor: "var(--pp-surface)",
                border: "1px solid var(--pp-line)",
                color: "var(--pp-text)",
              }}
            />
            <Bar dataKey="count" fill="var(--pp-primary)" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
