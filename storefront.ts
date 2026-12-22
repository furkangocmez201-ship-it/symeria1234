import { publicClient } from '@/lib/supabase/public';


const PRODUCT_FIELDS: string =
  'id, slug, name, description, current_price, old_price, currency, color, tags, is_featured, published_at, ' +
  'categories(id, name, slug, category_translations(locale, name)), stores(name), ' +
  'product_images(url, sort_order), product_translations(locale, name, description)';

const COLLECTION_SELECT: string =
  'id, title, slug, description, cover_image_url, collection_translations(locale, title, description), ' +
  `collection_products(sort_order, products(${PRODUCT_FIELDS}))`;

const ARTICLE_SELECT: string =
  'id, slug, title, excerpt, cover_image_url, article_category, published_at, article_translations(locale, title, excerpt), ' +
  'article_blocks(id, block_type, content, image_url, sort_order, product_id, article_block_translations(locale, content), ' +
  'products(id, name, slug, description, current_price, old_price, currency, color, tags, is_featured, status, ' +
  'product_translations(locale, name, description), product_images(url, sort_order), ' +
  'categories(id, name, slug, category_translations(locale, name)), stores(name)))';

export async function getPublishedProducts(limit = 300): Promise<any[]> {
  const { data, error } = await publicClient()
    .from('products')
    .select(PRODUCT_FIELDS)
    .eq('status', 'published')
    .order('published_at', { ascending: false })
    .limit(limit);
  if (error) console.error('getPublishedProducts', error.message);
  return data ?? [];
}

export async function getProductBySlug(slug: string): Promise<any | null> {
  // affiliate_url bilerek seçilmez: anonim kullanıcıya kapalıdır; /go sunucuda okur.
  const select = `${PRODUCT_FIELDS}, size_variant, brands(name)`;
  const { data, error } = await publicClient()
    .from('products')
    .select(select)
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle();
  if (error) console.error('getProductBySlug', error.message);
  return data ?? null;
}

export async function getCategories(): Promise<any[]> {
  const { data } = await publicClient()
    .from('categories')
    .select('id, name, slug, sort_order, category_translations(locale, name)')
    .order('sort_order');
  return data ?? [];
}

export async function getCollections(): Promise<any[]> {
  const { data } = await publicClient()
    .from('collections')
    .select('id, title, slug, description, cover_image_url, collection_translations(locale, title, description)')
    .eq('is_published', true)
    .order('sort_order');
  return data ?? [];
}

export async function getCollectionBySlug(slug: string): Promise<any | null> {
  const { data } = await publicClient()
    .from('collections')
    .select(COLLECTION_SELECT)
    .eq('slug', slug)
    .eq('is_published', true)
    .maybeSingle();
  if (!data) return null;
  const items = ((data as any).collection_products ?? [])
    .filter((cp: any) => cp.products)
    .sort((a: any, b: any) => a.sort_order - b.sort_order)
    .map((cp: any) => cp.products);
  return { ...(data as any), products: items };
}

export async function getArticles(): Promise<any[]> {
  const { data } = await publicClient()
    .from('articles')
    .select('id, slug, title, excerpt, cover_image_url, article_category, published_at, article_translations(locale, title, excerpt)')
    .eq('status', 'published')
    .order('published_at', { ascending: false });
  return data ?? [];
}

export async function getArticleBySlug(slug: string): Promise<any | null> {
  const { data } = await publicClient()
    .from('articles')
    .select(ARTICLE_SELECT)
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle();
  if (!data) return null;
  const blocks = ((data as any).article_blocks ?? []).sort((a: any, b: any) => a.sort_order - b.sort_order);
  return { ...(data as any), article_blocks: blocks };
}

export async function getSettings(): Promise<Record<string, string>> {
  const { data } = await publicClient().from('site_settings').select('key, value');
  const general = ((data ?? []).find((s: any) => s.key === 'general')?.value ?? {}) as Record<string, string>;
  return { brand_name: 'SYMERIA', ...general };
}
