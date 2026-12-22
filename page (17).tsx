import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { isLocale, type Locale } from '@/lib/i18n/config';
import { dictFor, t } from '@/lib/i18n';
import { alternatesFor } from '@/lib/seo';
import { formatDate } from '@/lib/i18n/format';
import { pickTranslation } from '@/lib/i18n/pick';
import { getArticleBySlug } from '@/lib/data/storefront';
import { localizeProduct } from '@/lib/data/map';
import { ArrowLeft } from 'lucide-react';

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }): Promise<Metadata> {
  const p = await params;
  if (!isLocale(p.locale)) return {};
  const locale = p.locale as Locale;
  const a = await getArticleBySlug(p.slug);
  if (!a) return { title: t(locale, 'notfound.title') };
  const tr = pickTranslation<{ title: string; excerpt: string | null; locale: string }>(a.article_translations, locale);
  return {
    title: `${tr?.title ?? a.title} — SYMERIA`,
    description: tr?.excerpt ?? a.excerpt ?? undefined,
    alternates: alternatesFor(`/dergi/${a.slug}`, locale),
    openGraph: { images: a.cover_image_url ? [a.cover_image_url] : [] },
  };
}

export default async function ArticlePage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const p = await params;
  if (!isLocale(p.locale)) notFound();
  const locale = p.locale as Locale;
  const a = await getArticleBySlug(p.slug);
  if (!a) notFound();
  const labels = dictFor(locale);
  const tr = pickTranslation<{ title: string; excerpt: string | null; locale: string }>(a.article_translations, locale);
  const title = tr?.title ?? a.title;

  return (
    <article className="mx-auto max-w-3xl px-5 py-12 md:py-20">
      <Link href={`/${locale}/dergi`} className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[.18em] text-brand-espresso/70 hover:text-brand-obsidian">
        <ArrowLeft className="h-4 w-4" /> {labels['journal.back']}
      </Link>
      {a.article_category && <p className="mt-8 text-[10px] uppercase tracking-[.25em] text-brand-gold">{a.article_category}</p>}
      <h1 className="mt-3 font-display text-5xl leading-tight">{title}</h1>
      <p className="mt-3 text-xs text-brand-espresso/60">{formatDate(a.published_at, locale)}</p>
      {(tr?.excerpt ?? a.excerpt) && <p className="mt-6 text-lg leading-8 text-brand-espresso/85">{tr?.excerpt ?? a.excerpt}</p>}
      {a.cover_image_url && (
        <div className="mt-10 overflow-hidden bg-brand-champagne/40">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={a.cover_image_url} alt={title} className="max-h-[560px] w-full object-cover" />
        </div>
      )}
      <div className="mt-12 space-y-8">
        {(a.article_blocks as any[]).map((b) => {
          const text = pickTranslation<{ content: string | null; locale: string }>(b.article_block_translations, locale)?.content ?? b.content ?? '';
          if (b.block_type === 'heading') return <h2 key={b.id} className="font-display text-3xl">{text}</h2>;
          if (b.block_type === 'paragraph') return <p key={b.id} className="whitespace-pre-line text-base leading-8 text-brand-espresso/90">{text}</p>;
          if (b.block_type === 'image' && b.image_url) {
            return (
              <figure key={b.id}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={b.image_url} alt="" loading="lazy" className="w-full" />
              </figure>
            );
          }
          if (b.block_type === 'product' && b.products && b.products.status === 'published') {
            const p = localizeProduct(b.products, locale);
            return (
              <Link key={b.id} href={`/${locale}/urunler/${p.slug}`} className="flex items-center gap-4 border border-brand-espresso/15 p-3 hover:border-brand-gold">
                {p.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.image} alt="" className="h-28 w-24 object-cover" />
                )}
                <span>
                  <span className="block text-sm font-medium">{p.name}</span>
                  <span className="mt-2 block text-xs text-brand-gold">{labels['product.visit']} →</span>
                </span>
              </Link>
            );
          }
          return null;
        })}
      </div>
    </article>
  );
}
