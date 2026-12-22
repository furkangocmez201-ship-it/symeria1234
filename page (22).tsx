import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { isLocale, type Locale } from '@/lib/i18n/config';
import { t, dictFor } from '@/lib/i18n';
import { alternatesFor } from '@/lib/seo';
import { pickTranslation } from '@/lib/i18n/pick';
import { getPublishedProducts, getCategories, getCollections, getSettings } from '@/lib/data/storefront';
import { localizeProduct } from '@/lib/data/map';
import { DiscoveryGrid } from '@/components/site/discovery-grid';
import { ArrowRight } from 'lucide-react';

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const p = await params;
  if (!isLocale(p.locale)) return {};
  const locale = p.locale as Locale;
  const settings = await getSettings();
  const description = locale === 'en' && settings.seo_description ? settings.seo_description : t(locale, 'home.metaDescription');
  return {
    title: t(locale, 'home.metaTitle'),
    description,
    alternates: alternatesFor('', locale),
  };
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const p = await params;
  if (!isLocale(p.locale)) notFound();
  const locale = p.locale as Locale;
  const [rawProducts, rawCategories, rawCollections, settings] = await Promise.all([
    getPublishedProducts(),
    getCategories(),
    getCollections(),
    getSettings(),
  ]);
  const heroImage = settings.hero_image_url || null;

  const products = rawProducts.map((p) => localizeProduct(p, locale));
  const categories = rawCategories
    .map((c) => ({ slug: c.slug as string, name: pickTranslation<{ name: string; locale: string }>(c.category_translations, locale)?.name ?? c.name }))
    .filter((c) => products.some((p) => p.categorySlug === c.slug));
  const colors = Array.from(new Set(products.map((p) => p.color).filter((c): c is string => Boolean(c)))).sort();
  const collections = rawCollections.map((c) => {
    const tr = pickTranslation<{ title: string; description: string | null; locale: string }>(c.collection_translations, locale);
    return { slug: c.slug as string, title: tr?.title ?? c.title, description: tr?.description ?? c.description, cover: c.cover_image_url as string | null };
  });
  const labels = dictFor(locale);

  return (
    <>
      <section className="bg-brand-obsidian text-brand-ivory">
        <div className="mx-auto grid max-w-[1440px] gap-10 px-5 py-16 md:grid-cols-[1.1fr_.9fr] md:items-center md:px-10 md:py-28">
          <div>
            <p className="mb-5 text-[10px] uppercase tracking-[.32em] text-brand-gold">{labels['home.eyebrow']}</p>
            <h1 className="font-display text-5xl leading-[1.05] md:text-7xl">
              {labels['home.title']}<br />
              <em className="font-normal text-brand-champagne">{labels['home.titleAccent']}</em>
            </h1>
            <p className="mt-6 max-w-md text-sm leading-7 text-brand-champagne/80">{labels['home.lead']}</p>
            <a
              href="#discover"
              className="mt-8 inline-flex items-center gap-3 border border-brand-gold px-6 py-4 text-[10px] uppercase tracking-[.2em] text-brand-ivory transition hover:bg-brand-gold hover:text-brand-obsidian"
            >
              {labels['home.cta']} <ArrowRight className="h-4 w-4" />
            </a>
          </div>
          {heroImage ? (
            <div className="hidden aspect-[4/5] overflow-hidden md:block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={heroImage} alt={settings.brand_name} className="h-full w-full object-cover" />
            </div>
          ) : (
            <div className="hidden aspect-[4/5] flex-col justify-end border border-brand-gold/40 p-8 md:flex">
              <p className="font-display text-4xl tracking-[.2em]">SYMERIA</p>
              <p className="mt-3 text-xs uppercase tracking-[.25em] text-brand-champagne/70">{labels['brand.tagline']}</p>
            </div>
          )}
        </div>
      </section>

      <section id="discover" className="mx-auto max-w-[1440px] scroll-mt-24 px-5 py-14 md:px-10 md:py-20">
        <div className="mb-8">
          <p className="text-[10px] uppercase tracking-[.25em] text-brand-gold">{labels['home.discoverEyebrow']}</p>
          <h2 className="mt-2 font-display text-4xl md:text-5xl">{labels['home.discoverTitle']}</h2>
          <p className="mt-3 max-w-xl text-sm text-brand-espresso/80">{labels['home.discoverLead']}</p>
        </div>
        <DiscoveryGrid products={products} categories={categories} colors={colors} locale={locale} labels={labels} />
      </section>

      {collections.length > 0 && (
        <section className="bg-brand-champagne/50 py-16">
          <div className="mx-auto max-w-[1440px] px-5 md:px-10">
            <div className="mb-8 flex items-end justify-between gap-4">
              <div>
                <p className="text-[10px] uppercase tracking-[.25em] text-brand-gold">{labels['home.collectionsEyebrow']}</p>
                <h2 className="mt-2 font-display text-4xl">{labels['home.collectionsTitle']}</h2>
              </div>
              <Link href={`/${locale}/koleksiyonlar`} className="text-[10px] uppercase tracking-widest hover:text-brand-gold">
                {labels['home.viewAll']} <ArrowRight className="ml-1 inline h-3 w-3" />
              </Link>
            </div>
            <div className="grid gap-5 md:grid-cols-3">
              {collections.slice(0, 3).map((c) => (
                <Link key={c.slug} href={`/${locale}/koleksiyonlar/${c.slug}`} className="group relative aspect-[5/4] overflow-hidden bg-brand-espresso/20">
                  {c.cover && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={c.cover} alt={c.title} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-brand-obsidian/70 to-transparent" />
                  <div className="absolute bottom-5 left-5 right-5 text-brand-ivory">
                    <p className="font-display text-3xl">{c.title}</p>
                    <span className="mt-2 inline-block text-[9px] uppercase tracking-[.2em]">{labels['home.explore']} →</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
