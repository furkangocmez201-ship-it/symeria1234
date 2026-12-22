import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { isLocale, type Locale } from '@/lib/i18n/config';
import { dictFor, t } from '@/lib/i18n';
import { alternatesFor, SITE_URL } from '@/lib/seo';
import { getProductBySlug } from '@/lib/data/storefront';
import { localizeProduct } from '@/lib/data/map';
import { ProductGallery } from '@/components/site/product-gallery';
import { ArrowLeft, ExternalLink } from 'lucide-react';

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }): Promise<Metadata> {
  const rp = await params;
  if (!isLocale(rp.locale)) return {};
  const locale = rp.locale as Locale;
  const raw = await getProductBySlug(rp.slug);
  if (!raw) return { title: t(locale, 'notfound.title') };
  const p = localizeProduct(raw, locale);
  return {
    title: `${p.name} — SYMERIA`,
    description: (p.description ?? p.name).slice(0, 160),
    alternates: alternatesFor(`/urunler/${p.slug}`, locale),
    openGraph: { title: p.name, images: p.image ? [p.image] : [] },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const rp = await params;
  if (!isLocale(rp.locale)) notFound();
  const locale = rp.locale as Locale;
  const raw = await getProductBySlug(rp.slug);
  if (!raw) notFound();
  const p = localizeProduct(raw, locale);
  const labels = dictFor(locale);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: p.name,
    description: p.description ?? undefined,
    image: p.images,
    brand: raw.brands?.name ? { '@type': 'Brand', name: raw.brands.name } : undefined,
    color: p.color ?? undefined,
    offers: {
      '@type': 'Offer',
      priceCurrency: p.currency,
      price: p.price,
      availability: 'https://schema.org/InStock',
      url: `${SITE_URL}/${locale}/urunler/${p.slug}`,
    },
  };

  return (
    <article className="mx-auto grid max-w-6xl gap-10 px-5 py-10 md:grid-cols-2 md:px-10 md:py-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <ProductGallery images={p.images} alt={p.name} />
      <div className="md:sticky md:top-28 md:self-start">
        <Link href={`/${locale}`} className="mb-6 inline-flex items-center gap-2 text-[11px] uppercase tracking-[.18em] text-brand-espresso/70 hover:text-brand-obsidian">
          <ArrowLeft className="h-4 w-4" /> {labels['product.back']}
        </Link>
        {p.categoryName && <p className="text-[10px] uppercase tracking-[.25em] text-brand-gold">{p.categoryName}</p>}
        <h1 className="mt-3 font-display text-4xl leading-tight md:text-5xl">{p.name}</h1>
        <div className="mt-5 flex items-center gap-3">
          {p.oldPriceLabel && <span className="text-sm text-brand-espresso/50 line-through">{p.oldPriceLabel}</span>}
          <strong className="text-xl font-medium">{p.priceLabel}</strong>
        </div>
        <p className="mt-7 whitespace-pre-line text-sm leading-7 text-brand-espresso/85">{p.description ?? labels['product.description']}</p>
        <dl className="mt-7 space-y-2 border-y border-brand-espresso/15 py-5 text-xs">
          {p.store && <div className="flex gap-2"><dt className="font-medium">{labels['product.store']}:</dt><dd>{p.store}</dd></div>}
          {p.color && <div className="flex gap-2"><dt className="font-medium">{labels['product.color']}:</dt><dd>{p.color}</dd></div>}
          {p.sizeVariant && <div className="flex gap-2"><dt className="font-medium">{labels['product.size']}:</dt><dd>{p.sizeVariant}</dd></div>}
        </dl>
        <a
          href={`/go/${p.slug}?l=${locale}`}
          target="_blank"
          rel="sponsored nofollow noopener noreferrer"
          className="mt-8 flex w-full items-center justify-center gap-3 bg-brand-obsidian px-7 py-5 text-[10px] uppercase tracking-[.2em] text-brand-ivory transition hover:bg-brand-espresso"
        >
          {labels['product.visit']} <ExternalLink className="h-4 w-4" />
        </a>
        <p className="mt-3 text-[11px] leading-5 text-brand-espresso/70">{labels['product.disclaimer']}</p>
        {p.tags.length > 0 && (
          <ul className="mt-6 flex flex-wrap gap-2">
            {p.tags.map((tag) => (
              <li key={tag} className="border border-brand-espresso/20 px-2.5 py-1 text-[10px] uppercase tracking-widest">{tag}</li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}
