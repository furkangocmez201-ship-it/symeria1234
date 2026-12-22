/*
# SYMERIA v2: yönetici okuma yetkileri, çok dilli içerik, site ayarları, tıklama takibi

1. Yönetici (is_admin) taslak, inceleme ve pasif kayıtları okuyabilir. Böylece ürün ekleme,
   düzenleme, görsel yönetimi ve affiliate kontrol sonuçları çalışır.
2. affiliate_link_checks.link_status 'store_mismatch' değerini kabul eder.
3. Görsel yükleme yolu politika içinde urunler/ ile sınırlanır.
4. Çeviri tabloları: ürün, kategori, koleksiyon, dergi yazısı ve dergi bloğu.
5. site_settings ve product_clicks tabloları. Ziyaretçi bu tablolara doğrudan yazamaz.
*/

-- ============================== 1) Durum değerleri ==============================

ALTER TABLE affiliate_link_checks DROP CONSTRAINT IF EXISTS affiliate_link_checks_link_status_check;
ALTER TABLE affiliate_link_checks ADD CONSTRAINT affiliate_link_checks_link_status_check
  CHECK (link_status IN ('accessible','broken','blocked','error','store_mismatch'));

ALTER TABLE products ADD COLUMN IF NOT EXISTS tags text[] NOT NULL DEFAULT '{}';
ALTER TABLE stores ADD COLUMN IF NOT EXISTS extra_domains text[] NOT NULL DEFAULT '{}';

-- ============================== 2) Yönetici okuma politikaları ==============================

DROP POLICY IF EXISTS "Admin select products" ON products;
CREATE POLICY "Admin select products" ON products FOR SELECT TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admin select product images" ON product_images;
CREATE POLICY "Admin select product images" ON product_images FOR SELECT TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admin select link checks" ON affiliate_link_checks;
CREATE POLICY "Admin select link checks" ON affiliate_link_checks FOR SELECT TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admin select collections" ON collections;
CREATE POLICY "Admin select collections" ON collections FOR SELECT TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admin select collection products" ON collection_products;
CREATE POLICY "Admin select collection products" ON collection_products FOR SELECT TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admin select articles" ON articles;
CREATE POLICY "Admin select articles" ON articles FOR SELECT TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admin select article blocks" ON article_blocks;
CREATE POLICY "Admin select article blocks" ON article_blocks FOR SELECT TO authenticated USING (public.is_admin());

-- ============================== 3) Depolama yolu: politika içinde zorunlu ==============================

DROP FUNCTION IF EXISTS public.enforce_image_path_ownership();

DROP POLICY IF EXISTS "Admin upload product images" ON storage.objects;
CREATE POLICY "Admin upload product images" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'product-images' AND public.is_admin() AND name LIKE 'urunler/%');

DROP POLICY IF EXISTS "Admin update product images" ON storage.objects;
CREATE POLICY "Admin update product images" ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'product-images' AND public.is_admin())
WITH CHECK (bucket_id = 'product-images' AND public.is_admin() AND name LIKE 'urunler/%');

-- ============================== 4) Çeviri tabloları ==============================

CREATE TABLE IF NOT EXISTS product_translations (
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  locale text NOT NULL CHECK (locale IN ('en','tr','de','fr','es','it','nl','pt','pl','sv')),
  name text NOT NULL,
  description text,
  PRIMARY KEY (product_id, locale)
);

CREATE TABLE IF NOT EXISTS category_translations (
  category_id uuid NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  locale text NOT NULL CHECK (locale IN ('en','tr','de','fr','es','it','nl','pt','pl','sv')),
  name text NOT NULL,
  PRIMARY KEY (category_id, locale)
);

CREATE TABLE IF NOT EXISTS collection_translations (
  collection_id uuid NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
  locale text NOT NULL CHECK (locale IN ('en','tr','de','fr','es','it','nl','pt','pl','sv')),
  title text NOT NULL,
  description text,
  PRIMARY KEY (collection_id, locale)
);

CREATE TABLE IF NOT EXISTS article_translations (
  article_id uuid NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  locale text NOT NULL CHECK (locale IN ('en','tr','de','fr','es','it','nl','pt','pl','sv')),
  title text NOT NULL,
  excerpt text,
  PRIMARY KEY (article_id, locale)
);

CREATE TABLE IF NOT EXISTS article_block_translations (
  block_id uuid NOT NULL REFERENCES article_blocks(id) ON DELETE CASCADE,
  locale text NOT NULL CHECK (locale IN ('en','tr','de','fr','es','it','nl','pt','pl','sv')),
  content text,
  PRIMARY KEY (block_id, locale)
);

ALTER TABLE product_translations ENABLE ROW LEVEL SECURITY;
ALTER TABLE category_translations ENABLE ROW LEVEL SECURITY;
ALTER TABLE collection_translations ENABLE ROW LEVEL SECURITY;
ALTER TABLE article_translations ENABLE ROW LEVEL SECURITY;
ALTER TABLE article_block_translations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read product translations" ON product_translations;
CREATE POLICY "Public read product translations" ON product_translations FOR SELECT TO anon, authenticated
USING (EXISTS (SELECT 1 FROM products p WHERE p.id = product_translations.product_id
  AND p.status = 'published' AND p.affiliate_url IS NOT NULL AND p.affiliate_url <> ''));

DROP POLICY IF EXISTS "Public read category translations" ON category_translations;
CREATE POLICY "Public read category translations" ON category_translations FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Public read collection translations" ON collection_translations;
CREATE POLICY "Public read collection translations" ON collection_translations FOR SELECT TO anon, authenticated
USING (EXISTS (SELECT 1 FROM collections c WHERE c.id = collection_translations.collection_id AND c.is_published = true));

DROP POLICY IF EXISTS "Public read article translations" ON article_translations;
CREATE POLICY "Public read article translations" ON article_translations FOR SELECT TO anon, authenticated
USING (EXISTS (SELECT 1 FROM articles a WHERE a.id = article_translations.article_id AND a.status = 'published'));

DROP POLICY IF EXISTS "Public read article block translations" ON article_block_translations;
CREATE POLICY "Public read article block translations" ON article_block_translations FOR SELECT TO anon, authenticated
USING (EXISTS (SELECT 1 FROM article_blocks b JOIN articles a ON a.id = b.article_id
  WHERE b.id = article_block_translations.block_id AND a.status = 'published'));

DROP POLICY IF EXISTS "Admin manage product translations" ON product_translations;
CREATE POLICY "Admin manage product translations" ON product_translations FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admin manage category translations" ON category_translations;
CREATE POLICY "Admin manage category translations" ON category_translations FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admin manage collection translations" ON collection_translations;
CREATE POLICY "Admin manage collection translations" ON collection_translations FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admin manage article translations" ON article_translations;
CREATE POLICY "Admin manage article translations" ON article_translations FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admin manage article block translations" ON article_block_translations;
CREATE POLICY "Admin manage article block translations" ON article_block_translations FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

REVOKE ALL ON product_translations, category_translations, collection_translations, article_translations, article_block_translations FROM anon;
GRANT SELECT ON product_translations, category_translations, collection_translations, article_translations, article_block_translations TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON product_translations, category_translations, collection_translations, article_translations, article_block_translations TO authenticated;

-- ============================== 5) Site ayarları ==============================

CREATE TABLE IF NOT EXISTS site_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE site_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read site settings" ON site_settings;
CREATE POLICY "Public read site settings" ON site_settings FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Admin manage site settings" ON site_settings;
CREATE POLICY "Admin manage site settings" ON site_settings FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

REVOKE ALL ON site_settings FROM anon;
GRANT SELECT ON site_settings TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON site_settings TO authenticated;

INSERT INTO site_settings (key, value) VALUES ('general', '{"brand_name":"SYMERIA"}'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- ============================== 6) Tıklama takibi ==============================
-- Kayıtlar yalnızca sunucu tarafındaki /go/[slug] yönlendirmesi tarafından (service role) yazılır.
-- Ziyaretçi IP adresi veya kimlik bilgisi saklanmaz.

CREATE TABLE IF NOT EXISTS product_clicks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  locale text,
  clicked_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_product_clicks_product ON product_clicks(product_id, clicked_at DESC);

ALTER TABLE product_clicks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin read product clicks" ON product_clicks;
CREATE POLICY "Admin read product clicks" ON product_clicks FOR SELECT TO authenticated USING (public.is_admin());

REVOKE ALL ON product_clicks FROM anon;
GRANT SELECT ON product_clicks TO authenticated;
