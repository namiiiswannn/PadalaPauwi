import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export function BoxesByStatusChart({ data }) {
  const formatted = (data || []).map((item) => ({
    name: String(item.status || item.name).replace("out for delivery", "delivery"),
    count: Number(item.count || 0),
    fill:
      item.status === "delivered"
        ? "#16A34A"
        : item.status === "in transit" || item.status === "customs"
        ? "#D97706"
        : item.status === "out for delivery"
        ? "var(--pp-accent)"
        : "var(--pp-primary)",
  }));

  return (
    <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-5">
      <h2 className="text-sm font-semibold text-[var(--pp-primary)]">
        Boxes by Status
      </h2>
      <p className="text-xs text-[var(--pp-muted)] mt-0.5 mb-4">
        Current stage distribution across active cargo
      </p>
      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={formatted} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--pp-chart-grid)" vertical={false} />
            <XAxis dataKey="name" tick={{ fontSize: 11, fill: "var(--pp-chart-tick)" }} />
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
            <Bar dataKey="count" radius={[4, 4, 0, 0]}>
              {formatted.map((entry, idx) => (
                <Cell key={idx} fill={entry.fill} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
