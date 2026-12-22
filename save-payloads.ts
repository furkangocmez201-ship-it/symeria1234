/**
 * Koleksiyon ve dergi kayıtlarının tek işlemde (RPC) gönderilecek bağımsız değişkenlerini üretir.
 * Saf fonksiyonlardır; birim testleri tests/phase1_logic_test.ts içindedir.
 * SQL tarafı: supabase/migrations/20261220100100_atomic_collection_and_article_saves.sql
 */

export interface CollectionSaveInput {
  id: string;
  isNew: boolean;
  title: string;
  slug: string;
  description: string | null;
  cover: string | null;
  published: boolean;
  productIds: string[];
}

export function buildCollectionRpcArgs(i: CollectionSaveInput) {
  return {
    p_id: i.id,
    p_create: i.isNew,
    p_title: i.title,
    p_slug: i.slug,
    p_description: i.description,
    p_cover_image_url: i.cover,
    p_is_published: i.published,
    p_product_ids: i.productIds,
  };
}

export interface ArticleBlockInput {
  id: string;
  block_type: string;
  content: string;
  image_url: string;
  product_id: string;
}

export interface ArticleSaveInput {
  articleId: string;
  title: string;
  slug: string;
  excerpt: string;
  cover: string;
  category: string;
  status: 'draft' | 'published';
  blocks: ArticleBlockInput[];
  removed: string[];
  activeLocale: string;
  blockTranslations: Record<string, string>;
  textTypes: readonly string[];
}

export function buildArticleRpcArgs(i: ArticleSaveInput) {
  const isText = (t: string) => i.textTypes.includes(t);
  const blocks = i.blocks.map((b) => ({
    id: b.id,
    block_type: b.block_type,
    content: isText(b.block_type) ? (b.content.trim() || null) : null,
    image_url: b.block_type === 'image' ? (b.image_url.trim() || null) : null,
    product_id: b.block_type === 'product' ? (b.product_id || null) : null,
  }));
  const translations = i.activeLocale !== 'en'
    ? i.blocks.filter((b) => isText(b.block_type)).map((b) => ({
        block_id: b.id,
        content: (i.blockTranslations[b.id] ?? '').trim() || null,
      }))
    : [];
  return {
    p_article_id: i.articleId,
    p_title: i.title.trim(),
    p_slug: i.slug.trim(),
    p_excerpt: i.excerpt.trim() || null,
    p_cover_image_url: i.cover.trim() || null,
    p_article_category: i.category.trim() || null,
    p_status: i.status,
    p_blocks: blocks,
    p_removed: Array.from(new Set(i.removed)),
    p_locale: i.activeLocale,
    p_translations: translations,
  };
}
