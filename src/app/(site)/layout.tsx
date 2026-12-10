/* Root layout for the CMS's own public pages (organisation sign-in links). */
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './site.css';

export const metadata: Metadata = {
  title: 'Sign in — Zylen CMS',
  robots: { index: false, follow: false },
};

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
