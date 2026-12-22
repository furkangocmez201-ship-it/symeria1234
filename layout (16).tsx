import '../globals.css';
import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import { fontSans, fontDisplay } from '@/lib/fonts';
import { AdminAuthProvider } from '@/lib/admin-auth';

export const metadata: Metadata = {
  title: 'SYMERIA Yönetim',
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="tr" className={`${fontSans.variable} ${fontDisplay.variable}`}>
      <body className="font-sans">
        <AdminAuthProvider>{children}</AdminAuthProvider>
      </body>
    </html>
  );
}
