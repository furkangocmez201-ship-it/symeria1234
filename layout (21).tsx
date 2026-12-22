import '../../globals.css';
import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { fontSans, fontDisplay } from '@/lib/fonts';
import { LOCALES, isLocale, type Locale } from '@/lib/i18n/config';
import { dictFor } from '@/lib/i18n';
import { getSettings } from '@/lib/data/storefront';
import { SITE_URL } from '@/lib/seo';
import { SiteHeader } from '@/components/site/site-header';
import { SiteFooter } from '@/components/site/site-footer';

export const revalidate = 300;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  robots: { index: true, follow: true },
};

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export default async function LocaleLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const p = await params;
  if (!isLocale(p.locale)) notFound();
  const locale = p.locale as Locale;
  const labels = dictFor(locale);
  const settings = await getSettings();

  return (
    <html lang={locale} className={`${fontSans.variable} ${fontDisplay.variable}`}>
      <body className="min-h-screen bg-brand-ivory font-sans text-brand-obsidian antialiased">
        <SiteHeader locale={locale} brand={settings.brand_name} labels={labels} />
        <main>{children}</main>
        <SiteFooter
          locale={locale}
          brand={settings.brand_name}
          labels={labels}
          instagram={settings.instagram_url || undefined}
          pinterest={settings.pinterest_url || undefined}
          contact={settings.contact_email || undefined}
        />
      </body>
    </html>
  );
}
