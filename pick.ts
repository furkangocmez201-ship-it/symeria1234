import { DEFAULT_LOCALE, type Locale } from './config';

/** Çeviri satırları arasından istenen dili seçer; yoksa İngilizceyi, o da yoksa undefined döndürür. */
export function pickTranslation<T extends { locale: string }>(rows: T[] | null | undefined, locale: Locale): T | undefined {
  if (!rows || rows.length === 0) return undefined;
  return rows.find((r) => r.locale === locale) ?? rows.find((r) => r.locale === DEFAULT_LOCALE);
}
