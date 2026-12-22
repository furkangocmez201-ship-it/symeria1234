import Link from 'next/link';
import type { LocalProduct } from '@/lib/data/map';
import type { Locale } from '@/lib/i18n/config';

interface Props {
  product: LocalProduct;
  locale: Locale;
  featuredLabel: string;
  aspectClass: string;
}

/** Masonry ızgarasında tek bir ürün kartı. Sunucu ve istemci bileşenlerinde kullanılabilir. */
export function ProductCard({ product: p, locale, featuredLabel, aspectClass }: Props) {
  return (
    <article className="group mb-6 break-inside-avoid">
      <Link href={`/${locale}/urunler/${p.slug}`} className="block">
        <div className={`relative overflow-hidden bg-brand-champagne/40 ${aspectClass}`}>
          {p.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.image} alt={p.name} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.03]" />
          ) : (
            <div className="flex h-full items-center justify-center font-display text-lg tracking-[.25em] text-brand-espresso/50">SYMERIA</div>
          )}
          {p.featured && (
            <span className="absolute left-3 top-3 bg-brand-obsidian px-2.5 py-1 text-[9px] uppercase tracking-widest text-brand-ivory">{featuredLabel}</span>
          )}
        </div>
        <div className="pt-3">
          {p.categoryName && <p className="text-[10px] uppercase tracking-[.2em] text-brand-gold">{p.categoryName}</p>}
          <h3 className="mt-1 line-clamp-2 text-sm leading-snug text-brand-obsidian">{p.name}</h3>
          <div className="mt-1.5 flex items-center gap-2 text-sm">
            {p.oldPriceLabel && <span className="text-brand-espresso/50 line-through">{p.oldPriceLabel}</span>}
            <strong className="font-medium">{p.priceLabel}</strong>
          </div>
        </div>
      </Link>
    </article>
  );
}
