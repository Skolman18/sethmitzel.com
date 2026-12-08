export function Field({ id, label, hint, full = false, children }) {
  return (
    <div className={`field${full ? ' full' : ''}`}>
      <label htmlFor={id}>
        {label}
        {hint ? <span className="field-hint">{hint}</span> : null}
      </label>
      {children}
    </div>
  );
}
