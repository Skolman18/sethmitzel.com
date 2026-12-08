import { formatMoneyCents } from './format.js';

/**
 * Annual amortization table. Columns exactly as the live app:
 * Year | Beginning balance | Principal paid | Interest paid | Extra principal |
 * Annual housing costs | Total paid | Ending balance.
 * Rows are engine yearly rows (cents). Scrolls in a 420px container.
 */
export function AmortizationTable({ rows, scenarioKey }) {
  return (
    <div className="table-wrap">
      <table className="schedule-table">
        <thead>
          <tr>
            <th>Year</th>
            <th>Beginning balance</th>
            <th>Principal paid</th>
            <th>Interest paid</th>
            <th>Extra principal</th>
            <th>Annual housing costs</th>
            <th>Total paid</th>
            <th>Ending balance</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={`${scenarioKey}-${row.year}`} data-testid={`row-amortization-${scenarioKey}-${row.year}`}>
              <td className="year-cell">{row.year}</td>
              <td>{formatMoneyCents(row.beginningCents)}</td>
              <td>{formatMoneyCents(row.principalCents)}</td>
              <td>{formatMoneyCents(row.interestCents)}</td>
              <td>{formatMoneyCents(row.extraCents)}</td>
              <td>{formatMoneyCents(row.housingCents)}</td>
              <td>{formatMoneyCents(row.paidCents)}</td>
              <td>{formatMoneyCents(row.endingCents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
