import type { Locale } from '@/lib/i18n/config';
import { pickTranslation } from '@/lib/i18n/pick';
import { formatMoney } from '@/lib/i18n/format';


export interface LocalProduct {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  price: number;
  oldPrice: number | null;
  priceLabel: string;
  oldPriceLabel: string | null;
  currency: string;
  color: string | null;
  tags: string[];
  featured: boolean;
  store: string | null;
  categorySlug: string | null;
  categoryName: string | null;
  images: string[];
  image: string | null;
  publishedAt: string | null;
  sizeVariant?: string | null;
}

export function localizeProduct(p: any, locale: Locale): LocalProduct {
  const tr = pickTranslation<any>(p.product_translations, locale);
  const cat = Array.isArray(p.categories) ? p.categories[0] : p.categories;
  const catTr = pickTranslation<any>(cat?.category_translations, locale);
  const images = [...(p.product_images ?? [])].sort((a: any, b: any) => a.sort_order - b.sort_order).map((i: any) => i.url as string);
  const loc: string = locale;
  return {
    id: p.id,
    slug: p.slug,
    name: tr?.name ?? p.name,
    description: tr?.description ?? p.description ?? null,
    price: Number(p.current_price),
    oldPrice: p.old_price ? Number(p.old_price) : null,
    priceLabel: formatMoney(Number(p.current_price), p.currency, loc),
    oldPriceLabel: p.old_price ? formatMoney(Number(p.old_price), p.currency, loc) : null,
    currency: p.currency,
    color: p.color ?? null,
    tags: p.tags ?? [],
    featured: Boolean(p.is_featured),
    store: p.stores?.name ?? null,
    categorySlug: cat?.slug ?? null,
    categoryName: catTr?.name ?? cat?.name ?? null,
    images,
    image: images[0] ?? null,
    publishedAt: p.published_at ?? null,
    sizeVariant: p.size_variant ?? null,
  };
}
