// Labeled text input with a character limit. The error is linked with aria-describedby.
interface TextFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  maxLength: number;
  hint?: string;
}

export function TextField({ id, label, value, onChange, maxLength, hint }: TextFieldProps) {
  const tooLong = value.length > maxLength;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : '', tooLong ? errorId : ''].filter(Boolean).join(' ') || undefined;
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        value={value}
        onChange={e => onChange(e.target.value)}
        aria-invalid={tooLong}
        aria-describedby={describedBy}
      />
      {hint && <p id={hintId}>{hint}</p>}
      {tooLong && (
        <p id={errorId} role="alert">
          Use {maxLength} characters or fewer ({value.length} now).
        </p>
      )}
    </div>
  );
}
