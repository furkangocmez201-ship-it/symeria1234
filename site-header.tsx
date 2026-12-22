'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LOCALES, LOCALE_NAMES, type Locale } from '@/lib/i18n/config';
import { Menu, X } from 'lucide-react';

interface Props {
  locale: Locale;
  brand: string;
  labels: Record<string, string>;
}

export function SiteHeader({ locale, brand, labels }: Props) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname() || `/${locale}`;
  const router = useRouter();
  const rest = pathname.replace(new RegExp(`^/${locale}(?=/|$)`), '');

  const links = [
    { href: `/${locale}`, label: labels['nav.discover'] },
    { href: `/${locale}/koleksiyonlar`, label: labels['nav.collections'] },
    { href: `/${locale}/dergi`, label: labels['nav.journal'] },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-brand-espresso/10 bg-brand-ivory/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-5 py-4 md:px-10">
        <Link href={`/${locale}`} className="font-display text-2xl tracking-[.28em] text-brand-obsidian">
          {brand.toUpperCase()}
        </Link>
        <nav className="hidden items-center gap-8 text-[11px] uppercase tracking-[.18em] md:flex" aria-label="Main">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="transition-colors hover:text-brand-gold">{l.label}</Link>
          ))}
        </nav>
        <div className="flex items-center gap-3">
          <label htmlFor="site-lang" className="sr-only">{labels['nav.language']}</label>
          <select
            id="site-lang"
            value={locale}
            onChange={(e) => router.push(`/${e.target.value}${rest}`)}
            className="max-w-[9.5rem] bg-transparent text-xs"
          >
            {LOCALES.map((l) => <option key={l} value={l}>{LOCALE_NAMES[l]}</option>)}
          </select>
          <button
            type="button"
            className="p-1 md:hidden"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={labels['nav.menu']}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>
      {open && (
        <nav id="mobile-nav" className="border-t border-brand-espresso/10 px-5 py-2 md:hidden" aria-label="Mobile">
          {links.map((l) => (
            <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="block py-3 text-sm uppercase tracking-[.18em]">
              {l.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
