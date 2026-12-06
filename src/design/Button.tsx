import type { ButtonHTMLAttributes } from 'react';

// Defaults to type="button" so it never submits a form by accident. Min 44px touch target via CSS.
export function Button(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  const { className, ...rest } = props;
  return <button type="button" className={`btn ${className ?? ''}`.trim()} {...rest} />;
}
