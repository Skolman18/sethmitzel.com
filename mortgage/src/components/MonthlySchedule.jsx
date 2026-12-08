import { useMemo, useState } from 'react';
import { monthlyRowsWithCumulative, scheduleToCsv } from '../engine/mortgage-engine.js';
import { formatMoneyCents, formatMonthLabel } from './format.js';

/**
 * Monthly amortization schedule.
 *
 * Rows come from the engine (buildSchedule's monthly rows + cumulative
 * columns from monthlyRowsWithCumulative); the component never computes
 * a balance itself. 360 rows are never rendered at once: years are
 * collapsed by default and expand to their 12 months on demand, and a
 * year filter narrows the list to one year. CSV export downloads the
 * full schedule (all months, with cumulative columns) via a Blob.
 */
export function MonthlySchedule({ schedule, scenarioKey }) {
  const rows = useMemo(() => monthlyRowsWithCumulative(schedule.monthly), [schedule]);
  const [expanded, setExpanded] = useState(() => new Set([1]));
  const [filterYear, setFilterYear] = useState('all');

  const years = useMemo(() => {
    const groups = [];
    for (let i = 0; i < rows.length; i += 12) {
      const group = rows.slice(i, i + 12);
      groups.push({ yearIndex: groups.length + 1, rows: group });
    }
    return groups;
  }, [rows]);

  const visibleYears = filterYear === 'all' ? years : years.filter((g) => String(g.yearIndex) === filterYear);
  const toggleYear = (yearIndex) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(yearIndex)) next.delete(yearIndex);
      else next.add(yearIndex);
      return next;
    });
  };

  const exportCsv = () => {
    const csv = scheduleToCsv(schedule.monthly);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'mortgage-schedule.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div data-testid="monthly-schedule">
      <div className="schedule-toolbar">
        <div className="schedule-control">
          <label htmlFor="schedule-year-filter" className="field-hint">
            Year
          </label>
          <select
            id="schedule-year-filter"
            data-testid="select-schedule-year"
            value={filterYear}
            onChange={(event) => setFilterYear(event.target.value)}
          >
            <option value="all">All years</option>
            {years.map((g) => (
              <option key={g.yearIndex} value={String(g.yearIndex)}>
                Year {g.yearIndex}
              </option>
            ))}
          </select>
        </div>
        <div className="schedule-control">
          <button type="button" className="auth-btn auth-btn-small" onClick={() => setExpanded(new Set(years.map((g) => g.yearIndex)))}>
            Expand all
          </button>
          <button type="button" className="auth-btn auth-btn-small" onClick={() => setExpanded(new Set())}>
            Collapse all
          </button>
          <button type="button" className="auth-btn auth-btn-small" onClick={exportCsv} data-testid="button-export-csv">
            Download CSV
          </button>
        </div>
      </div>
      <div className="table-wrap">
        <table className="schedule-table monthly-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Date</th>
              <th>Payment</th>
              <th>Principal</th>
              <th>Interest</th>
              <th>Extra</th>
              <th>Cumulative principal</th>
              <th>Cumulative interest</th>
              <th>Balance</th>
            </tr>
          </thead>
          <tbody>
            {visibleYears.map(({ yearIndex, rows: group }) => {
              const first = group[0];
              const last = group[group.length - 1];
              const isOpen = expanded.has(yearIndex);
              return [
                <tr
                  key={`${scenarioKey}-year-${yearIndex}`}
                  className="year-group-row"
                  data-testid={`monthly-year-${yearIndex}`}
                >
                  <td colSpan={9}>
                    <button
                      type="button"
                      className="year-toggle"
                      data-testid={`button-expand-monthly-year-${yearIndex}`}
                      aria-expanded={isOpen}
                      onClick={() => toggleYear(yearIndex)}
                    >
                      <span aria-hidden="true">{isOpen ? '▾' : '▸'}</span> Year {yearIndex} ·{' '}
                      {formatMonthLabel(first.dateISO)} – {formatMonthLabel(last.dateISO)} · {group.length} payments ·
                      ending balance {formatMoneyCents(last.balanceCents)}
                    </button>
                  </td>
                </tr>,
                ...(isOpen
                  ? group.map((row) => (
                      <tr key={`${scenarioKey}-month-${row.n}`} data-testid={`row-monthly-${scenarioKey}-${row.n}`}>
                        <td className="year-cell">{row.n}</td>
                        <td>{formatMonthLabel(row.dateISO)}</td>
                        <td>{formatMoneyCents(row.paymentCents)}</td>
                        <td>{formatMoneyCents(row.principalCents)}</td>
                        <td>{formatMoneyCents(row.interestCents)}</td>
                        <td>{formatMoneyCents(row.extraCents)}</td>
                        <td>{formatMoneyCents(row.cumulativePrincipalCents)}</td>
                        <td>{formatMoneyCents(row.cumulativeInterestCents)}</td>
                        <td>{formatMoneyCents(row.balanceCents)}</td>
                      </tr>
                    ))
                  : []),
              ];
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
