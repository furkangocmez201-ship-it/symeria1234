import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { isLocale, type Locale } from '@/lib/i18n/config';
import { dictFor, t } from '@/lib/i18n';
import { alternatesFor } from '@/lib/seo';
import { pickTranslation } from '@/lib/i18n/pick';
import { getCollections } from '@/lib/data/storefront';

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const p = await params;
  if (!isLocale(p.locale)) return {};
  const locale = p.locale as Locale;
  return { title: t(locale, 'collections.metaTitle'), description: t(locale, 'collections.metaDescription'), alternates: alternatesFor('/koleksiyonlar', locale) };
}

export default async function CollectionsPage({ params }: { params: Promise<{ locale: string }> }) {
  const p = await params;
  if (!isLocale(p.locale)) notFound();
  const locale = p.locale as Locale;
  const labels = dictFor(locale);
  const rows = await getCollections();

  return (
    <section className="mx-auto max-w-[1440px] px-5 py-14 md:px-10 md:py-20">
      <p className="text-[10px] uppercase tracking-[.25em] text-brand-gold">{labels['collections.eyebrow']}</p>
      <h1 className="mt-2 font-display text-5xl">{labels['collections.title']}</h1>
      <p className="mt-3 max-w-xl text-sm text-brand-espresso/80">{labels['collections.lead']}</p>
      {rows.length === 0 ? (
        <p className="mt-12 text-sm text-brand-espresso/70">{labels['collections.empty']}</p>
      ) : (
        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {rows.map((c) => {
            const tr = pickTranslation<{ title: string; description: string | null; locale: string }>(c.collection_translations, locale);
            return (
              <Link key={c.id} href={`/${locale}/koleksiyonlar/${c.slug}`} className="group block">
                <div className="aspect-[5/4] overflow-hidden bg-brand-champagne/40">
                  {c.cover_image_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={c.cover_image_url} alt={tr?.title ?? c.title} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                  )}
                </div>
                <h2 className="mt-4 font-display text-3xl">{tr?.title ?? c.title}</h2>
                {(tr?.description ?? c.description) && <p className="mt-2 line-clamp-2 text-sm text-brand-espresso/80">{tr?.description ?? c.description}</p>}
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
