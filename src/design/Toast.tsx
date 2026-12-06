// Polite status message. Use for success or info only. Critical errors stay inline.
export function Toast({ message }: { message: string }) {
  return (
    <div role="status" aria-live="polite">
      {message}
    </div>
  );
}
