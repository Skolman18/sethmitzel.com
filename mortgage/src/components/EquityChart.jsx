import { formatCompactMoney } from './format.js';

/**
 * Equity chart: home value vs balance vs equity over time — the
 * BalanceChart SVG approach with three series at yearly resolution.
 * Scale is 0..max home value (the largest series); gridlines at
 * 0/25/50/75/100%, "Year 0" / "Year N" end labels, no tooltips.
 * rows are equityProjection() results (cents) in loan-year order;
 * homeValueCents / loanCents are the Year 0 points (current estimated
 * value and original principal). Equity can go negative if the value
 * falls below the balance — its line is clamped to the chart area.
 */
export function EquityChart({ rows, homeValueCents, loanCents }) {
  const yearCount = Math.max(rows.length, 1);
  const maxValue = Math.max(homeValueCents, ...rows.map((r) => r.homeValueCents), 1);
  const x = (index) => 48 + (index / Math.max(yearCount, 1)) * 562;
  const y = (cents) => {
    const raw = 12 + (1 - cents / maxValue) * 165;
    return Math.min(195, Math.max(12, raw));
  };
  const pointsFor = (values) => values.map((v, i) => `${x(i)},${y(v)}`).join(' ');
  const valuePoints = pointsFor([homeValueCents, ...rows.map((r) => r.homeValueCents)]);
  const balancePoints = pointsFor([loanCents, ...rows.map((r) => r.balanceCents)]);
  const equityPoints = pointsFor([homeValueCents - loanCents, ...rows.map((r) => r.equityCents)]);
  const gridlines = [0, 0.25, 0.5, 0.75, 1];

  return (
    <svg
      className="balance-chart"
      viewBox="0 0 620 205"
      role="img"
      aria-label="Estimated home value, mortgage balance, and equity over time"
      data-testid="equity-chart"
    >
      {gridlines.map((fraction) => (
        <g key={fraction}>
          <line className="chart-grid-line" x1={48} y1={12 + 165 * fraction} x2={610} y2={12 + 165 * fraction} />
          <text className="chart-label" x={40} y={12 + 165 * fraction + 3} textAnchor="end">
            {formatCompactMoney((maxValue / 100) * (1 - fraction))}
          </text>
        </g>
      ))}
      <text className="chart-label" x={48} y={201}>
        Year 0
      </text>
      <text className="chart-label" x={610} y={201} textAnchor="end">
        Year {yearCount}
      </text>
      <polyline className="chart-equity-value" points={valuePoints} />
      <polyline className="chart-main" points={balancePoints} />
      <polyline className="chart-equity" points={equityPoints} />
    </svg>
  );
}
