import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { isLocale, type Locale } from '@/lib/i18n/config';
import { dictFor, t } from '@/lib/i18n';
import { alternatesFor } from '@/lib/seo';
import { formatDate } from '@/lib/i18n/format';
import { pickTranslation } from '@/lib/i18n/pick';
import { getArticles } from '@/lib/data/storefront';

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const p = await params;
  if (!isLocale(p.locale)) return {};
  const locale = p.locale as Locale;
  return { title: t(locale, 'journal.metaTitle'), description: t(locale, 'journal.metaDescription'), alternates: alternatesFor('/dergi', locale) };
}

export default async function JournalPage({ params }: { params: Promise<{ locale: string }> }) {
  const p = await params;
  if (!isLocale(p.locale)) notFound();
  const locale = p.locale as Locale;
  const labels = dictFor(locale);
  const rows = await getArticles();

  return (
    <section className="mx-auto max-w-[1440px] px-5 py-14 md:px-10 md:py-20">
      <p className="text-[10px] uppercase tracking-[.25em] text-brand-gold">{labels['journal.eyebrow']}</p>
      <h1 className="mt-2 font-display text-5xl">{labels['journal.title']}</h1>
      <p className="mt-4 max-w-xl text-sm leading-7 text-brand-espresso/80">{labels['journal.lead']}</p>
      {rows.length === 0 ? (
        <div className="mt-12 border border-dashed border-brand-espresso/25 py-16 text-center">
          <p className="font-display text-3xl">{labels['journal.empty']}</p>
          <p className="mt-2 text-sm text-brand-espresso/70">{labels['journal.emptyText']}</p>
        </div>
      ) : (
        <div className="mt-12 grid gap-8 md:grid-cols-3">
          {rows.map((a) => {
            const tr = pickTranslation<{ title: string; excerpt: string | null; locale: string }>(a.article_translations, locale);
            const title = tr?.title ?? a.title;
            return (
              <Link key={a.id} href={`/${locale}/dergi/${a.slug}`} className="group block">
                {a.cover_image_url && (
                  <div className="aspect-[4/3] overflow-hidden bg-brand-champagne/40">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={a.cover_image_url} alt={title} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                  </div>
                )}
                {a.article_category && <p className="mt-4 text-[10px] uppercase tracking-[.2em] text-brand-gold">{a.article_category}</p>}
                <h2 className="mt-2 font-display text-3xl leading-tight">{title}</h2>
                {(tr?.excerpt ?? a.excerpt) && <p className="mt-2 line-clamp-3 text-sm leading-6 text-brand-espresso/80">{tr?.excerpt ?? a.excerpt}</p>}
                <p className="mt-3 text-[11px] text-brand-espresso/60">{formatDate(a.published_at, locale)}</p>
                <span className="mt-3 inline-block text-[10px] uppercase tracking-widest group-hover:text-brand-gold">{labels['journal.readMore']} →</span>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
