import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { validateContact, type ContactErrors, type ContactInput } from '../domain/contact';
import { TextField } from '../design/TextField';
import { Button } from '../design/Button';
import { SEO } from '../data/content';
import { useDescription } from './Static';

type Status = { kind: 'idle' } | { kind: 'sending' } | { kind: 'sent' } | { kind: 'failed'; message: string };

// Sends only when client checks pass. Success text shows only after the server returns 201.
export function Contact() {
  const [form, setForm] = useState<ContactInput>({ name: '', email: '', message: '' });
  const [errors, setErrors] = useState<ContactErrors>({});
  const [status, setStatus] = useState<Status>({ kind: 'idle' });

  useDescription(SEO.contact);
  const set = (k: keyof ContactInput) => (v: string) => setForm(prev => ({ ...prev, [k]: v }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const found = validateContact(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setStatus({ kind: 'sending' });
    try {
      const res = await fetch('/api/v1/contact', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (res.status === 201) {
        setStatus({ kind: 'sent' });
        setForm({ name: '', email: '', message: '' });
        return;
      }
      const body = await res.json().catch(() => null);
      if (res.status === 400 && body?.error?.fields) {
        setErrors(body.error.fields);
        setStatus({ kind: 'idle' });
        return;
      }
      setStatus({ kind: 'failed', message: 'Your message was not sent. Try again.' });
    } catch {
      setStatus({ kind: 'failed', message: 'Could not reach the server. Your message was not sent.' });
    }
  }

  return (
    <main id="main">
      <h1>Contact</h1>
      <p>Send a message. It is stored for the team to read. No email or SMS is sent in this demo.</p>
      <form onSubmit={submit} noValidate aria-label="Contact form">
        <TextField label="Name" name="name" value={form.name} onChange={set('name')} error={errors.name} autoComplete="name" />
        <TextField label="Email" name="email" type="email" value={form.email} onChange={set('email')} error={errors.email} autoComplete="email" />
        <TextField label="Message" name="message" multiline value={form.message} onChange={set('message')} error={errors.message} hint="10 to 1000 characters." />
        <Button type="submit" disabled={status.kind === 'sending'}>{status.kind === 'sending' ? 'Sending…' : 'Send message'}</Button>
      </form>
      {status.kind === 'sent' && <p role="status">Message received. The team will read it.</p>}
      {status.kind === 'failed' && <p role="alert">{status.message}</p>}
      <p><Link to="/menu">Back to menu</Link></p>
    </main>
  );
}
