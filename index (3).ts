import en from '@/messages/en.json';
import tr from '@/messages/tr.json';
import de from '@/messages/de.json';
import fr from '@/messages/fr.json';
import es from '@/messages/es.json';
import it from '@/messages/it.json';
import nl from '@/messages/nl.json';
import pt from '@/messages/pt.json';
import pl from '@/messages/pl.json';
import sv from '@/messages/sv.json';
import { DEFAULT_LOCALE, type Locale } from './config';

const DICTS: Record<Locale, Record<string, string>> = { en, tr, de, fr, es, it, nl, pt, pl, sv };

/** Çeviri yoksa önce İngilizce, o da yoksa anahtarın kendisi gösterilir. */
export function t(locale: Locale, key: string, vars?: Record<string, string | number>): string {
  let text = DICTS[locale]?.[key] ?? DICTS[DEFAULT_LOCALE][key] ?? key;
  if (vars) {
    for (const [name, value] of Object.entries(vars)) text = text.replace(`{${name}}`, String(value));
  }
  return text;
}

/** İstemci bileşenlerine tek seferde geçmek için bir dilin tüm sözlüğü. */
export function dictFor(locale: Locale): Record<string, string> {
  return { ...DICTS[DEFAULT_LOCALE], ...DICTS[locale] };
}
