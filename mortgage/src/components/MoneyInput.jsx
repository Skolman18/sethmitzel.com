import { clampNumber } from './format.js';

/**
 * Money input, exactly as the live app behaves after the Dec 8 fix:
 * type="text", displayed with toLocaleString("en-US") thousand separators,
 * commas stripped when parsing.
 */
export function MoneyInput({ id, value, onChange, step = 1000, min = 0, prefix = '$', suffix }) {
  return (
    <div className={`input-wrap${prefix ? ' has-prefix' : ''}${suffix ? ' has-suffix' : ''}`}>
      {prefix ? (
        <span className="input-affix" aria-hidden="true">
          {prefix}
        </span>
      ) : null}
      <input
        id={id}
        data-testid={`input-${id}`}
        type="text"
        min={min}
        step={step}
        value={Number.isFinite(value) ? value.toLocaleString('en-US') : 0}
        onChange={(event) =>
          onChange(clampNumber(parseFloat(String(event.target.value).replace(/[^0-9.-]/g, '')) || 0, min))
        }
        inputMode="decimal"
      />
      {suffix ? (
        <span className="input-affix right" aria-hidden="true">
          {suffix}
        </span>
      ) : null}
    </div>
  );
}
