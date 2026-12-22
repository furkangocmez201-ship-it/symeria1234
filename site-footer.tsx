import Link from 'next/link';
import type { Locale } from '@/lib/i18n/config';

interface Props {
  locale: Locale;
  brand: string;
  labels: Record<string, string>;
  instagram?: string;
  pinterest?: string;
  contact?: string;
}

export function SiteFooter({ locale, brand, labels, instagram, pinterest, contact }: Props) {
  return (
    <footer className="bg-brand-obsidian px-5 py-12 text-brand-champagne md:px-10">
      <div className="mx-auto grid max-w-[1440px] gap-8 md:grid-cols-3">
        <div>
          <p className="font-display text-2xl tracking-[.28em]">{brand.toUpperCase()}</p>
          <p className="mt-3 text-[10px] uppercase tracking-[.22em] text-brand-champagne/70">{labels['brand.tagline']}</p>
        </div>
        <nav className="flex flex-col gap-2 text-sm" aria-label={labels['footer.explore']}>
          <span className="mb-1 text-[10px] uppercase tracking-[.22em] text-brand-gold">{labels['footer.explore']}</span>
          <Link href={`/${locale}`} className="hover:text-brand-gold">{labels['nav.discover']}</Link>
          <Link href={`/${locale}/koleksiyonlar`} className="hover:text-brand-gold">{labels['nav.collections']}</Link>
          <Link href={`/${locale}/dergi`} className="hover:text-brand-gold">{labels['nav.journal']}</Link>
        </nav>
        <div className="flex flex-col gap-2 text-sm">
          <span className="mb-1 text-[10px] uppercase tracking-[.22em] text-brand-gold">{labels['footer.follow']}</span>
          {instagram && <a href={instagram} target="_blank" rel="noopener noreferrer" className="hover:text-brand-gold">Instagram</a>}
          {pinterest && <a href={pinterest} target="_blank" rel="noopener noreferrer" className="hover:text-brand-gold">Pinterest</a>}
          {contact && <a href={`mailto:${contact}`} className="hover:text-brand-gold">{contact}</a>}
        </div>
      </div>
      <p className="mx-auto mt-10 max-w-[1440px] border-t border-brand-champagne/15 pt-6 text-[11px] leading-6 text-brand-champagne/70">
        {labels['footer.disclosure']}
      </p>
      <nav aria-label="Legal" className="mx-auto mt-6 flex max-w-[1440px] flex-wrap gap-x-6 gap-y-2 text-[11px] uppercase tracking-[.14em] text-brand-champagne/80">
        <Link href={`/${locale}/yasal/privacy`} className="hover:text-brand-gold">{labels['legal.privacy']}</Link>
        <Link href={`/${locale}/yasal/terms`} className="hover:text-brand-gold">{labels['legal.terms']}</Link>
        <Link href={`/${locale}/yasal/cookies`} className="hover:text-brand-gold">{labels['legal.cookies']}</Link>
        <Link href={`/${locale}/yasal/affiliate`} className="hover:text-brand-gold">{labels['legal.affiliate']}</Link>
        <Link href={`/${locale}/yasal/contact`} className="hover:text-brand-gold">{labels['legal.contact']}</Link>
      </nav>
      <p className="mx-auto mt-4 max-w-[1440px] text-[11px] text-brand-champagne/50">
        © {new Date().getFullYear()} {brand}. {labels['footer.rights']}
      </p>
    </footer>
  );
}
