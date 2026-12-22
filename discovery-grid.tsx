'use client';

import { useEffect, useMemo, useState } from 'react';
import { ProductCard } from './product-card';
import type { LocalProduct } from '@/lib/data/map';
import type { Locale } from '@/lib/i18n/config';
import { fillTemplate } from '@/lib/i18n/format';
import { Search } from 'lucide-react';

const ASPECTS = ['aspect-[4/5]', 'aspect-[3/4]', 'aspect-square', 'aspect-[4/5]', 'aspect-[3/4]'];
const PAGE = 24;
type Sort = 'newest' | 'price-asc' | 'price-desc';

interface Props {
  products: LocalProduct[];
  categories: { slug: string; name: string }[];
  colors: string[];
  locale: Locale;
  labels: Record<string, string>;
}

export function DiscoveryGrid({ products, categories, colors, locale, labels }: Props) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [color, setColor] = useState('all');
  const [sort, setSort] = useState<Sort>('newest');
  const [visible, setVisible] = useState(PAGE);

  useEffect(() => { setVisible(PAGE); }, [query, category, color, sort]);

  const list = useMemo(() => {
    const q = query.trim().toLocaleLowerCase(locale);
    let out = products.filter((p) =>
      (category === 'all' || p.categorySlug === category) &&
      (color === 'all' || p.color === color) &&
      (!q || `${p.name} ${p.description ?? ''} ${p.tags.join(' ')}`.toLocaleLowerCase(locale).includes(q)),
    );
    if (sort === 'price-asc') out = [...out].sort((a, b) => a.price - b.price);
    if (sort === 'price-desc') out = [...out].sort((a, b) => b.price - a.price);
    return out;
  }, [products, query, category, color, sort, locale]);

  const chip = (active: boolean) =>
    `px-4 py-2 text-[10px] uppercase tracking-[.18em] transition-colors ${
      active ? 'bg-brand-obsidian text-brand-ivory' : 'border border-brand-espresso/20 hover:border-brand-gold'
    }`;

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <label className="flex max-w-sm flex-1 items-center gap-3 border-b border-brand-espresso/30 py-2">
          <Search className="h-4 w-4 text-brand-espresso/60" aria-hidden />
          <span className="sr-only">{labels['home.search']}</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={labels['home.search']}
            className="w-full bg-transparent text-sm outline-none placeholder:text-brand-espresso/50"
          />
        </label>
        <div>
          <label className="sr-only" htmlFor="sort">{labels['home.sort']}</label>
          <select
            id="sort"
            value={sort}
            onChange={(e) => setSort(e.target.value as Sort)}
            className="border border-brand-espresso/20 bg-transparent px-3 py-2 text-xs"
          >
            <option value="newest">{labels['home.sortNewest']}</option>
            <option value="price-asc">{labels['home.sortPriceAsc']}</option>
            <option value="price-desc">{labels['home.sortPriceDesc']}</option>
          </select>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label={labels['home.discoverTitle']}>
        <button type="button" onClick={() => setCategory('all')} className={chip(category === 'all')}>{labels['home.all']}</button>
        {categories.map((c) => (
          <button key={c.slug} type="button" onClick={() => setCategory(c.slug)} className={chip(category === c.slug)}>{c.name}</button>
        ))}
      </div>

      {colors.length > 0 && (
        <div className="mb-8 flex flex-wrap gap-2" role="group" aria-label={labels['home.color']}>
          <button type="button" onClick={() => setColor('all')} className={chip(color === 'all')}>{labels['home.allColors']}</button>
          {colors.map((c) => (
            <button key={c} type="button" onClick={() => setColor(c)} className={chip(color === c)}>{c}</button>
          ))}
        </div>
      )}

      <p className="mb-6 text-xs text-brand-espresso/70">{fillTemplate(labels['home.count'], { count: list.length })}</p>

      {list.length > 0 ? (
        <>
          <div className="columns-2 gap-4 md:columns-3 md:gap-6 lg:columns-4">
            {list.slice(0, visible).map((p, i) => (
              <ProductCard key={p.id} product={p} locale={locale} featuredLabel={labels['home.editorsChoice']} aspectClass={ASPECTS[i % ASPECTS.length]} />
            ))}
          </div>
          {visible < list.length && (
            <div className="mt-10 text-center">
              <button
                type="button"
                onClick={() => setVisible((v) => v + PAGE)}
                className="border border-brand-espresso/30 px-8 py-3 text-[10px] uppercase tracking-[.2em] transition hover:border-brand-gold hover:text-brand-gold"
              >
                {labels['home.loadMore']}
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="border border-dashed border-brand-espresso/25 py-16 text-center">
          <p className="font-display text-2xl">{labels['home.empty']}</p>
          <p className="mt-2 text-sm text-brand-espresso/70">{labels['home.emptyText']}</p>
        </div>
      )}
    </div>
  );
}
