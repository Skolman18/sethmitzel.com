/**
 * Tab navigation (§16 of the plan). Built sections are buttons that
 * switch the view; not-yet-built sections are rendered as disabled
 * buttons labeled "Planned" — never as buttons that look functional
 * but do nothing.
 */
const TABS = [
  { id: 'overview', label: 'Overview', built: true },
  { id: 'calculator', label: 'Calculator', built: true },
  { id: 'schedule', label: 'Payment Schedule', built: true },
  { id: 'yearly', label: 'Yearly Breakdown', built: true },
  { id: 'extra', label: 'Extra Payments', built: false },
  { id: 'equity', label: 'Equity', built: false },
  { id: 'scenarios', label: 'Scenarios', built: false },
  { id: 'refinance', label: 'Refinance & Tools', built: false },
  { id: 'payments', label: 'Payments & Reports', built: false },
];

export function Tabs({ active, onChange }) {
  return (
    <nav className="tabs" aria-label="Mortgage sections" data-testid="tabs">
      {TABS.map((tab) =>
        tab.built ? (
          <button
            key={tab.id}
            type="button"
            className={`tab${active === tab.id ? ' active' : ''}`}
            data-testid={`tab-${tab.id}`}
            aria-current={active === tab.id ? 'page' : undefined}
            onClick={() => onChange(tab.id)}
          >
            {tab.label}
          </button>
        ) : (
          <button
            key={tab.id}
            type="button"
            className="tab tab-planned"
            data-testid={`tab-${tab.id}`}
            disabled
            aria-disabled="true"
            title="Planned — coming in a later phase"
          >
            {tab.label} <span className="tab-planned-tag">Planned</span>
          </button>
        ),
      )}
    </nav>
  );
}
