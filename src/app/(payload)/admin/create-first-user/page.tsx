/*
 * Replaces Payload's public "Create first user" form. There is no public sign-up: the first
 * platform admin is created on the server, and everyone else is invited. The server refuses
 * sign-ups too (src/collections/Users.ts).
 */
import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Sign-up is closed — Zylen CMS',
  robots: { index: false, follow: false },
};

const box = {
  maxWidth: '34rem',
  margin: '12vh auto',
  padding: '2rem',
  border: '1px solid var(--theme-elevation-150)',
  borderRadius: '8px',
  background: 'var(--theme-elevation-0)',
  color: 'var(--theme-text)',
  lineHeight: 1.55,
} as const;

export default function CreateFirstUserClosed() {
  return (
    <main style={{ padding: '0 1.25rem' }}>
      <section style={box} aria-labelledby="closed-title">
        <h1 id="closed-title" style={{ fontSize: '1.5rem', margin: '0 0 0.75rem' }}>
          Sign-up is closed
        </h1>
        <p style={{ margin: '0 0 1.25rem' }}>
          Accounts are by invitation only. If you write or review content for your organisation, ask your
          organisation&apos;s admin to invite you.
        </p>
        <Link href="/admin/login" style={{ fontWeight: 600, color: 'inherit', textDecoration: 'underline', textUnderlineOffset: '3px' }}>
          Go to sign in
        </Link>
      </section>
    </main>
  );
}
