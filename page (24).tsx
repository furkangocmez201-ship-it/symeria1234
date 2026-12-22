import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLocale, LOCALES, type Locale } from '@/lib/i18n/config';
import { dictFor, t } from '@/lib/i18n';
import { alternatesFor } from '@/lib/seo';
import { getSettings } from '@/lib/data/storefront';
import { LEGAL_EN, LEGAL_TR, LEGAL_PAGES, LEGAL_UPDATED, fillLegal, type LegalPage } from '@/lib/legal/content';
import { formatDate } from '@/lib/i18n/format';

export const revalidate = 3600;

function isLegalPage(value: string): value is LegalPage {
  return (LEGAL_PAGES as readonly string[]).includes(value);
}

export function generateStaticParams() {
  return LOCALES.flatMap((locale) => LEGAL_PAGES.map((page) => ({ locale, page })));
}

function docFor(locale: Locale, page: LegalPage) {
  if (locale === 'tr') return { doc: LEGAL_TR[page], fallback: false };
  if (locale === 'en') return { doc: LEGAL_EN[page], fallback: false };
  return { doc: LEGAL_EN[page], fallback: true };
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; page: string }> }): Promise<Metadata> {
  const p = await params;
  if (!isLocale(p.locale) || !isLegalPage(p.page)) return {};
  const { doc } = docFor(p.locale, p.page);
  return { title: `${doc.title} — SYMERIA`, alternates: alternatesFor(`/yasal/${p.page}`, p.locale) };
}

export default async function LegalPage({ params }: { params: Promise<{ locale: string; page: string }> }) {
  const p = await params;
  if (!isLocale(p.locale) || !isLegalPage(p.page)) notFound();
  const locale = p.locale as Locale;
  const settings = await getSettings();
  const vars = {
    brand: settings.brand_name ?? 'SYMERIA',
    legal_name: settings.legal_name ?? '',
    legal_address: settings.legal_address ?? '',
    email: settings.contact_email ?? '',
  };
  const { doc, fallback } = docFor(locale, p.page);
  const labels = dictFor(locale);

  return (
    <article className="mx-auto max-w-3xl px-5 py-12 md:py-20">
      <p className="text-[10px] uppercase tracking-[.25em] text-brand-gold">{vars.brand}</p>
      <h1 className="mt-3 font-display text-5xl leading-tight">{fillLegal(doc.title, vars)}</h1>
      <p className="mt-3 text-xs text-brand-espresso/60">{labels['legal.updated']}: {formatDate(LEGAL_UPDATED, locale === 'tr' ? 'tr' : 'en')}</p>
      {fallback && <p className="mt-6 border-l-2 border-brand-gold pl-4 text-sm text-brand-espresso/80">{labels['legal.englishNotice']}</p>}
      <div className="mt-10 space-y-8">
        {doc.sections.map((s) => (
          <section key={s.heading}>
            <h2 className="font-display text-2xl">{s.heading}</h2>
            <div className="mt-3 space-y-3">
              {s.paragraphs.map((para, i) => (
                <p key={i} className="text-sm leading-7 text-brand-espresso/90">{fillLegal(para, vars)}</p>
              ))}
            </div>
          </section>
        ))}
      </div>
      <p className="sr-only">{t(locale, 'footer.rights')}</p>
    </article>
  );
}
