import { useId, useState } from "react";
import { TrendingDown, TrendingUp, type LucideIcon } from "lucide-react";
import { type Period, type trend } from "./analytics";
import { formatDate, formatMoney } from "./ui";

function line(points: number[], ceiling: number) {
  const step = 600 / Math.max(points.length - 1, 1);
  const height = (value: number) => 160 - (value / ceiling) * 160;
  const values = points.length === 1 ? [points[0], points[0]] : points;
  return values
    .map((value, i) => {
      if (i === 0) return "M0 " + height(value);
      return (
        "C" +
        (i - 0.58) * step +
        " " +
        height(values[i - 1]) +
        " " +
        (i - 0.42) * step +
        " " +
        height(value) +
        " " +
        i * step +
        " " +
        height(value)
      );
    })
    .join(" ");
}
function Plot({
  values,
  previous,
  ceiling,
  mini = false,
}: {
  values: number[];
  previous?: number[];
  ceiling: number;
  mini?: boolean;
}) {
  const id = useId();
  const d = line(values, ceiling);
  return (
    <svg
      aria-hidden
      className={mini ? "spark" : "plot"}
      viewBox="0 0 600 160"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop
            offset="0%"
            stopColor={mini ? "#b6935f" : "#b8a081"}
            stopOpacity=".42"
          />
          <stop offset="100%" stopColor="#e6d5bd" stopOpacity=".04" />
        </linearGradient>
      </defs>
      <path d={d + " L600 160 L0 160 Z"} fill={"url(#" + id + ")"} />
      {previous && (
        <path
          fill="none"
          stroke="#c3ab87"
          strokeDasharray="5 5"
          strokeWidth={1.8}
          vectorEffect="non-scaling-stroke"
          d={line(previous, ceiling)}
        />
      )}
      <path
        fill="none"
        stroke={mini ? "#af8955" : "#211e19"}
        strokeWidth={mini ? 1.6 : 2.4}
        vectorEffect="non-scaling-stroke"
        d={d}
      />
    </svg>
  );
}
export function Metric({
  icon: Icon,
  title,
  value,
  prior,
  values,
  amount = false,
}: {
  icon: LucideIcon;
  title: string;
  value: number;
  prior?: number;
  values: number[];
  amount?: boolean;
}) {
  const change = prior
    ? Math.round(((value - prior) / prior) * 1000) / 10
    : null;
  const shown = amount
    ? formatMoney(value).replace(/^EGP\s*/, "")
    : value.toLocaleString("en-US");
  return (
    <div className="panel metric">
      <div className="metric-title">
        <Icon size={17} />
        {title}
      </div>
      <strong>
        {amount && <span>EGP</span>}
        {shown}
      </strong>
      <div className="metric-foot">
        {change !== null ? (
          <span
            title="Change from previous period"
            className={
              "delta " + (change < 0 ? "minus" : change > 0 ? "plus" : "")
            }
          >
            {change < 0 ? (
              <TrendingDown size={14} />
            ) : change > 0 ? (
              <TrendingUp size={14} />
            ) : null}
            {Math.abs(change)}%
          </span>
        ) : (
          <span className="muted">
            {prior === undefined
              ? "All time"
              : prior === 0 && value
                ? "New"
                : "—"}
          </span>
        )}
        <Plot mini values={values} ceiling={Math.max(1, ...values)} />
      </div>
    </div>
  );
}
type Series = ReturnType<typeof trend>;
const shortDate = (date: string, period: Period) =>
  new Date(date).toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "short",
    ...(period === "Monthly" ? { year: "2-digit" } : { day: "numeric" }),
  });
function niceStep(max: number) {
  const order = 10 ** Math.floor(Math.log10(Math.max(1, max / 4)));
  return Math.ceil(max / (4 * order)) * order || 1;
}
export function SalesChart({
  current,
  previous,
  period,
  setPeriod,
  total,
}: {
  current: Series;
  previous: Series;
  period: Period;
  setPeriod: (p: Period) => void;
  total: number;
}) {
  const [index, focus] = useState<number | null>(null);
  const values = current.map((p) => p.sales);
  const step = niceStep(Math.max(...values, ...previous.map((p) => p.sales)));
  const ceiling = step * 4;
  // Compare the same number of days. Partial calendar weeks or months may differ in count.
  const selected = index === null ? null : current[index];
  const x = (i: number) =>
    current.length === 1 ? 50 : (i / (current.length - 1)) * 100;
  const labels = Math.min(6, current.length);
  return (
    <section className="panel sales-chart">
      <div className="panel-head">
        <h2>Sales over time</h2>
        <select
          aria-label="Sales chart interval"
          value={period}
          onChange={(e) => {
            focus(null);
            setPeriod(e.target.value as Period);
          }}
        >
          {["Daily", "Weekly", "Monthly"].map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </div>
      <div className="chart-totals">
        <strong>{formatMoney(total)}</strong>
        <div className="legend">
          <span>Sales</span>
          {previous.length > 0 && <span>Previous period</span>}
        </div>
      </div>
      <div className="graph">
        {[4, 3, 2, 1, 0].map((n) => (
          <div
            key={n}
            className="grid-line"
            style={{ top: (4 - n) * 25 + "%" }}
          >
            <span>
              {Intl.NumberFormat("en-US", {
                notation: "compact",
                maximumFractionDigits: 2,
              }).format(step * n)}
            </span>
          </div>
        ))}
        <div
          className="graph-target"
          tabIndex={0}
          role="slider"
          aria-label="Active order sales in EGP"
          aria-valuemin={1}
          aria-valuemax={current.length}
          aria-valuenow={selected ? index! + 1 : 1}
          aria-valuetext={
            selected
              ? formatDate(selected.date) + ", " + formatMoney(selected.sales)
              : "Use arrow keys to explore sales"
          }
          onFocus={() => focus(0)}
          onBlur={() => focus(null)}
          onKeyDown={(event) => {
            if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
              event.preventDefault();
              focus(
                Math.min(
                  current.length - 1,
                  Math.max(
                    0,
                    (index ?? 0) + (event.key === "ArrowLeft" ? -1 : 1),
                  ),
                ),
              );
            }
          }}
          onPointerMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            focus(
              Math.round(
                ((e.clientX - rect.left) / rect.width) * (current.length - 1),
              ),
            );
          }}
          onPointerLeave={() => focus(null)}
        >
          <Plot
            values={values}
            previous={
              previous.length ? previous.map((p) => p.sales) : undefined
            }
            ceiling={ceiling}
          />
          {selected && (
            <div
              className="point"
              style={{
                left: x(index!) + "%",
                bottom: (selected.sales / ceiling) * 100 + "%",
              }}
            >
              <span style={{ transform: "translateX(" + -x(index!) + "%)" }}>
                {period === "Weekly" ? "Week of " : ""}
                {shortDate(selected.date, period)}
                <b>{formatMoney(selected.sales)}</b>
              </span>
            </div>
          )}
        </div>
        <div className="x-axis">
          {Array.from({ length: labels }, (_, i) => {
            const p =
              current[
                Math.round((i * (current.length - 1)) / Math.max(1, labels - 1))
              ];
            return <span key={p.date}>{shortDate(p.date, period)}</span>;
          })}
        </div>
      </div>
    </section>
  );
}
