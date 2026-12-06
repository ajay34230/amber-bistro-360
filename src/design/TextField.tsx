// Labeled text input or textarea. Errors (from validation or a character limit) link to the field with aria-describedby.
interface TextFieldProps {
  id?: string;
  name?: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  maxLength?: number;
  hint?: string;
  error?: string;
  type?: string;
  autoComplete?: string;
  multiline?: boolean;
}

export function TextField({ id, name, label, value, onChange, maxLength, hint, error, type, autoComplete, multiline }: TextFieldProps) {
  const fieldId = id ?? name ?? label.toLowerCase().replace(/\s+/g, '-');
  const tooLong = maxLength !== undefined && value.length > maxLength;
  const hintId = `${fieldId}-hint`;
  const errorId = `${fieldId}-error`;
  const showError = error ?? (tooLong ? `Use ${maxLength} characters or fewer (${value.length} now).` : undefined);
  const describedBy = [hint ? hintId : '', showError ? errorId : ''].filter(Boolean).join(' ') || undefined;
  const common = {
    id: fieldId,
    name: name ?? fieldId,
    value,
    onChange: (e: { target: { value: string } }) => onChange(e.target.value),
    'aria-invalid': Boolean(showError),
    'aria-describedby': describedBy,
    autoComplete,
  };
  return (
    <div className="field">
      <label htmlFor={fieldId}>{label}</label>
      {multiline ? <textarea rows={5} {...common} /> : <input type={type ?? 'text'} {...common} />}
      {hint && <p id={hintId}>{hint}</p>}
      {showError && <p id={errorId} role="alert">{showError}</p>}
    </div>
  );
}
