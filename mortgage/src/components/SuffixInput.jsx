import { Field } from './Field.jsx';
import { clampNumber } from './format.js';

/**
 * Number input with a right-hand suffix affix (%, pp) — the live app's
 * inline "P" helper: type="number", step, min/max clamp via valueAsNumber.
 */
export function SuffixInput({ id, label, value, onChange, suffix, step, min = 0, max = Number.MAX_SAFE_INTEGER }) {
  return (
    <Field id={id} label={label}>
      <div className="input-wrap has-suffix">
        <input
          id={id}
          data-testid={`input-${id}`}
          type="number"
          min={min}
          max={max}
          step={step}
          value={Number.isFinite(value) ? value : 0}
          onChange={(event) => onChange(clampNumber(event.target.valueAsNumber, min, max))}
          inputMode="decimal"
        />
        <span className="input-affix right">{suffix}</span>
      </div>
    </Field>
  );
}
