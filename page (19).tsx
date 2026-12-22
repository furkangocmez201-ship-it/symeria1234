import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLocale, type Locale } from '@/lib/i18n/config';
import { dictFor, t } from '@/lib/i18n';
import { alternatesFor } from '@/lib/seo';
import { pickTranslation } from '@/lib/i18n/pick';
import { getCollectionBySlug } from '@/lib/data/storefront';
import { localizeProduct } from '@/lib/data/map';
import { ProductCard } from '@/components/site/product-card';

export const revalidate = 300;

const ASPECTS = ['aspect-[4/5]', 'aspect-[3/4]', 'aspect-square'];

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }): Promise<Metadata> {
  const p = await params;
  if (!isLocale(p.locale)) return {};
  const locale = p.locale as Locale;
  const c = await getCollectionBySlug(p.slug);
  if (!c) return { title: t(locale, 'notfound.title') };
  const tr = pickTranslation<{ title: string; description: string | null; locale: string }>(c.collection_translations, locale);
  return { title: `${tr?.title ?? c.title} — SYMERIA`, description: tr?.description ?? c.description ?? undefined, alternates: alternatesFor(`/koleksiyonlar/${c.slug}`, locale) };
}

export default async function CollectionPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const p = await params;
  if (!isLocale(p.locale)) notFound();
  const locale = p.locale as Locale;
  const c = await getCollectionBySlug(p.slug);
  if (!c) notFound();
  const labels = dictFor(locale);
  const tr = pickTranslation<{ title: string; description: string | null; locale: string }>(c.collection_translations, locale);
  const products = (c.products as unknown[]).map((p) => localizeProduct(p, locale));

  return (
    <section className="mx-auto max-w-[1440px] px-5 py-14 md:px-10 md:py-20">
      <p className="text-[10px] uppercase tracking-[.25em] text-brand-gold">{labels['collections.eyebrow']}</p>
      <h1 className="mt-2 font-display text-5xl">{tr?.title ?? c.title}</h1>
      {(tr?.description ?? c.description) && <p className="mt-4 max-w-2xl text-sm leading-7 text-brand-espresso/85">{tr?.description ?? c.description}</p>}
      <div className="mt-12">
        {products.length === 0 ? (
          <p className="text-sm text-brand-espresso/70">{labels['collection.empty']}</p>
        ) : (
          <div className="columns-2 gap-4 md:columns-3 md:gap-6 lg:columns-4">
            {products.map((p, i) => (
              <ProductCard key={p.id} product={p} locale={locale} featuredLabel={labels['home.editorsChoice']} aspectClass={ASPECTS[i % ASPECTS.length]} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
