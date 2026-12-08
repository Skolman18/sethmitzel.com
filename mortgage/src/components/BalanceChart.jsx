import { formatCompactMoney } from './format.js';

/**
 * Balance-over-time chart, ported exactly from the live app: one SVG polyline
 * per schedule at yearly resolution, gridlines at 0/25/50/75/100%, "Year 0" /
 * "Year N" end labels only, no tooltips, no hover.
 * standard / accelerated are engine buildSchedule() results (cents).
 */
export function BalanceChart({ standard, accelerated, showExtra }) {
  const yearCount = Math.max(standard.yearly.length, accelerated.yearly.length, 1);
  const startBalance = standard.yearly[0]?.beginningCents || 1;

  const pointsFor = (schedule) =>
    [schedule.yearly[0]?.beginningCents || 0, ...schedule.yearly.map((row) => row.endingCents)]
      .map(
        (balanceCents, index) =>
          `${48 + (index / Math.max(yearCount, 1)) * 562},${12 + (1 - balanceCents / startBalance) * 165}`,
      )
      .join(' ');

  const gridlines = [0, 0.25, 0.5, 0.75, 1];

  return (
    <svg
      className="balance-chart"
      viewBox="0 0 620 205"
      role="img"
      aria-label="Estimated mortgage balance decreases over time, comparing scheduled payments with annual extra principal payments"
    >
      {gridlines.map((fraction) => (
        <g key={fraction}>
          <line className="chart-grid-line" x1={48} y1={12 + 165 * fraction} x2={610} y2={12 + 165 * fraction} />
          <text className="chart-label" x={40} y={12 + 165 * fraction + 3} textAnchor="end">
            {formatCompactMoney((startBalance / 100) * (1 - fraction))}
          </text>
        </g>
      ))}
      <text className="chart-label" x={48} y={201}>
        Year 0
      </text>
      <text className="chart-label" x={610} y={201} textAnchor="end">
        Year {yearCount}
      </text>
      <polyline className="chart-main" points={pointsFor(standard)} />
      {showExtra && accelerated.yearly.length > 0 ? (
        <polyline className="chart-extra" points={pointsFor(accelerated)} />
      ) : null}
    </svg>
  );
}
