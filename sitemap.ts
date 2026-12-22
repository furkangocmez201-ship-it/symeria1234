import type { MetadataRoute } from 'next';
import { LOCALES } from '@/lib/i18n/config';
import { SITE_URL } from '@/lib/seo';
import { getPublishedProducts, getCollections, getArticles } from '@/lib/data/storefront';


/** Her sayfa için tüm dil sürümlerine hreflang bağlantısı. */
function alternates(path: string) {
  return { languages: Object.fromEntries(LOCALES.map((l) => [l, `${SITE_URL}/${l}${path}`])) };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, collections, articles] = await Promise.all([getPublishedProducts(1000), getCollections(), getArticles()]);
  const entries: MetadataRoute.Sitemap = [];

  for (const locale of LOCALES) {
    entries.push({ url: `${SITE_URL}/${locale}`, changeFrequency: 'daily', priority: 1, alternates: alternates('') });
    entries.push({ url: `${SITE_URL}/${locale}/koleksiyonlar`, changeFrequency: 'weekly', priority: 0.7, alternates: alternates('/koleksiyonlar') });
    entries.push({ url: `${SITE_URL}/${locale}/dergi`, changeFrequency: 'weekly', priority: 0.7, alternates: alternates('/dergi') });
  }
  for (const p of products as any[]) {
    for (const locale of LOCALES) {
      entries.push({ url: `${SITE_URL}/${locale}/urunler/${p.slug}`, lastModified: p.published_at ?? undefined, changeFrequency: 'weekly', priority: 0.8, alternates: alternates(`/urunler/${p.slug}`) });
    }
  }
  for (const c of collections as any[]) {
    for (const locale of LOCALES) {
      entries.push({ url: `${SITE_URL}/${locale}/koleksiyonlar/${c.slug}`, changeFrequency: 'weekly', priority: 0.7, alternates: alternates(`/koleksiyonlar/${c.slug}`) });
    }
  }
  for (const a of articles as any[]) {
    for (const locale of LOCALES) {
      entries.push({ url: `${SITE_URL}/${locale}/dergi/${a.slug}`, lastModified: a.published_at ?? undefined, changeFrequency: 'monthly', priority: 0.6, alternates: alternates(`/dergi/${a.slug}`) });
    }
  }
  return entries;
}
