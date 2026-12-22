import { LOCALES, type Locale } from '@/lib/i18n/config';

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');

/** Bir sayfanın tüm dil sürümleri için canonical ve hreflang bağlantıları. path, dil öneki olmadan verilir. */
export function alternatesFor(path: string, locale: Locale) {
  return {
    canonical: `/${locale}${path}`,
    languages: Object.fromEntries(LOCALES.map((l) => [l, `/${l}${path}`])),
  };
}
