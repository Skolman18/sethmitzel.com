import { useState } from 'react';
import { formatMoneyCents, formatMonthLabel } from './format.js';

/**
 * Yearly breakdown / Mortgage Timeline — the existing yearly table as a
 * first-class section with the full Phase 3 column set. Rows come from
 * the engine's yearlyBreakdown(); each year expands to its 12 monthly
 * rows (from the schedule's monthly rows, sliced per year — the same
 * rows the Payment Schedule tab shows).
 *
 * Estimated home value grows from the manual current value at the
 * appreciation assumption set on the Equity tab (Phase 5): the Yearly
 * Breakdown, the Extra Payments yearly table, and the Equity tab all
 * use the same assumption, so their equity figures agree. Appreciation
 * never changes the balance.
 */
export function YearlyBreakdown({ rows, monthly, scenarioKey }) {
  const [expanded, setExpanded] = useState(() => new Set());
  const toggleYear = (yearIndex) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(yearIndex)) next.delete(yearIndex);
      else next.add(yearIndex);
      return next;
    });
  };

  return (
    <div data-testid="yearly-breakdown">
      <div className="table-wrap">
        <table className="schedule-table yearly-table">
          <thead>
            <tr>
              <th>Year</th>
              <th>Beginning balance</th>
              <th>Scheduled payments</th>
              <th>Extra</th>
              <th>Principal</th>
              <th>Interest</th>
              <th>Total paid</th>
              <th>Ending balance</th>
              <th>Cumulative principal</th>
              <th>Cumulative interest</th>
              <th>Est. home value</th>
              <th>Equity</th>
              <th>Balance % of original</th>
              <th>Payments remaining</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const isOpen = expanded.has(row.yearIndex);
              const months = monthly.slice((row.yearIndex - 1) * 12, row.yearIndex * 12);
              return [
                <tr
                  key={`${scenarioKey}-year-${row.year}`}
                  data-testid={`row-amortization-${scenarioKey}-${row.year}`}
                >
                  <td className="year-cell">
                    <button
                      type="button"
                      className="year-toggle year-toggle-inline"
                      data-testid={`button-expand-year-${row.yearIndex}`}
                      aria-expanded={isOpen}
                      onClick={() => toggleYear(row.yearIndex)}
                    >
                      <span aria-hidden="true">{isOpen ? '▾' : '▸'}</span> {row.year}
                    </button>
                  </td>
                  <td>{formatMoneyCents(row.beginningCents)}</td>
                  <td>{formatMoneyCents(row.scheduledPaymentsCents)}</td>
                  <td>{formatMoneyCents(row.extraCents)}</td>
                  <td>{formatMoneyCents(row.principalCents)}</td>
                  <td>{formatMoneyCents(row.interestCents)}</td>
                  <td>{formatMoneyCents(row.paidCents)}</td>
                  <td>{formatMoneyCents(row.endingCents)}</td>
                  <td>{formatMoneyCents(row.cumulativePrincipalCents)}</td>
                  <td>{formatMoneyCents(row.cumulativeInterestCents)}</td>
                  <td>{formatMoneyCents(row.estimatedHomeValueCents)}</td>
                  <td>{formatMoneyCents(row.equityCents)}</td>
                  <td>{row.balancePctOfOriginal.toFixed(2)}%</td>
                  <td>{row.paymentsRemaining}</td>
                </tr>,
                ...(isOpen
                  ? months.map((month) => (
                      <tr
                        key={`${scenarioKey}-year-${row.year}-month-${month.n}`}
                        className="month-detail-row"
                        data-testid={`row-yearly-month-${scenarioKey}-${month.n}`}
                      >
                        <td>{formatMonthLabel(month.dateISO)}</td>
                        <td colSpan={2}>{formatMoneyCents(month.paymentCents)} payment</td>
                        <td>{formatMoneyCents(month.extraCents)}</td>
                        <td>{formatMoneyCents(month.principalCents)}</td>
                        <td>{formatMoneyCents(month.interestCents)}</td>
                        <td>{formatMoneyCents(month.paymentCents + month.extraCents + month.pmiCents + month.escrowCents)}</td>
                        <td>{formatMoneyCents(month.balanceCents)}</td>
                        <td colSpan={6} />
                      </tr>
                    ))
                  : []),
              ];
            })}
          </tbody>
        </table>
      </div>
      <div className="disclaimer">
        <strong>About these estimates:</strong> Estimated home value starts at your manual current value and grows
        at your appreciation assumption from the Equity tab — appreciation is an assumption, not a guarantee, and
        it never changes the mortgage balance. Equity is estimated value minus ending balance. Scheduled payments
        are principal + interest; total paid also includes extra principal and estimated housing costs (taxes,
        insurance, PMI), which are excluded from the loan balance.
      </div>
    </div>
  );
}
