// Shared contact-form rules (client and server use the same checks).
export interface ContactInput { name: string; email: string; message: string }
export type ContactErrors = Partial<Record<keyof ContactInput, string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateContact(input: ContactInput): ContactErrors {
  const errors: ContactErrors = {};
  const name = input.name.trim();
  const email = input.email.trim();
  const message = input.message.trim();
  if (name.length < 1) errors.name = 'Enter your name.';
  else if (name.length > 80) errors.name = 'Name must be 80 characters or fewer.';
  if (email.length === 0) errors.email = 'Enter your email address.';
  else if (email.length > 254 || !EMAIL.test(email)) errors.email = 'Enter a valid email address, for example name@example.com.';
  if (message.length < 10) errors.message = 'Message must be at least 10 characters.';
  else if (message.length > 1000) errors.message = 'Message must be 1000 characters or fewer.';
  return errors;
}
