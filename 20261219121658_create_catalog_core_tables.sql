/*
# SYMERIA katalog çekirdeği: tablolar, ilişkiler ve güvenlik

1. Değişikliğin özeti
   Bu kurulum, SYMERIA affiliate alışveriş platformunun veritabanı çekirdeğini kurar.
   Amaç: Yönetici gerçek ürünleri ekleyebilsin, ürünler gerçek affiliate bağlantılarıyla
   kayıt altına alınsın, yalnızca yönetici onayladığı ürünler ziyaretçilere görünsün.

2. Yeni tablolar
   - stores            : Mağazalar (ad, alan adı, aktiflik). Affiliate bağlantıların
                         beklenen hedef mağazasını belirlemek için kullanılır.
   - brands            : Markalar (ad).
   - categories        : Ana kategoriler (Giyim, Çantalar, Ayakkabılar, Takılar, Aksesuarlar
                         gibi). Sıralama ve adres (slug) alanları var.
   - subcategories     : Alt kategoriler; her biri bir ana kategoriye bağlıdır.
   - products          : Ürün kayıtları. Önemli alanlar:
                         * name, slug, description, brand_id, store_id, category_id,
                           subcategory_id
                         * current_price, old_price, currency
                         * color, size_variant
                         * product_url (mağazanın normal ürün sayfası)
                         * affiliate_url (tek affiliate bağlantı kaynağı)
                         * status: 'draft' | 'in_review' | 'published' | 'inactive'
                         * published_at (yayın zamanı), is_featured (öne çıkan)
   - product_images    : Bir ürünün fotoğrafları (ana + ek fotoğraflar). sort_order ile
                         sıralanır; ilk görsel ana fotoğraftır. Depolama yolu saklanır.
   - collections       : Özel koleksiyonlar (başlık, açıklama, kapak görseli, adres).
   - collection_products: Koleksiyon <-> ürün eşleştirmesi.
   - articles          : SYMERIA Dergi yazıları (başlık, kısa açıklama, kapak, kategori,
                         slug, durum).
   - article_blocks    : Yazı içeriği sıralı bloklar halinde: 'heading' | 'paragraph' |
                         'image' | 'product'. Ürün blokları gerçek ürünlere bağlanır.
   - affiliate_link_checks : Affiliate bağlantı kontrol kayıtları:
                         * http_status, redirect_chain (jsonb), final_url
                         * link_status: 'accessible' | 'broken' | 'blocked' | 'error'
                         * tracking_params_preserved: boolean | null (bilinmiyorsa null)
                         * tracking_warning: metin uyarısı (parametre kaybı ayrı değerlendirilir,
                           tek başına bağlantıyı bozuk saymaz)
                         * match_score (0-100), match_status: 'match' | 'mismatch' | 'uncertain'
                         * match_details (jsonb): ad benzerliği, görsel karşılaştırma vb.
                         * admin_review_status: 'pending' | 'approved' | 'rejected'
                         * auto-publish YOKTUR: nihai yayın kararı her zaman yöneticidedir.

3. Güvenlik değişiklikleri
   - Tüm tablolarda RLS (satır seviyesi güvenlik) açıktır.
   - Herkese açık okuma: ziyaretçiler (anon) yalnızca yayınlanmış ürünleri, kategorileri,
     koleksiyonları ve yayınlanmış dergi yazılarını görebilir. Bu kural veritabanı
     seviyesinde zorunludur (arayüzde gizlemekle yetinilmez).
   - Yazma yetkisi yalnızca oturum açmış yöneticiye (authenticated) verilir.
   - Yönetici, yayınlanmamış ürünleri de (taslak, inceleme, pasif) görebilir.
   - Affiliate URL'si olmayan ürünü "yayında" yapmaya veritabanı kuralı izin vermez.

4. Önemli notlar
   - Örnek/demo ürün eklenmedi. Tablolar boş kuruldu.
   - Ana kategoriler ayrı bir kurulum adımında eklenecek.
   - Görsel depolama alanı (Storage bucket) ayrı bir adımda kurulacak.
*/

-- ============================== TABLOLAR ==============================

CREATE TABLE IF NOT EXISTS stores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  domain text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS brands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  description text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS subcategories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  name text NOT NULL,
  slug text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (category_id, slug)
);

CREATE TABLE IF NOT EXISTS products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  description text,
  brand_id uuid REFERENCES brands(id) ON DELETE SET NULL,
  store_id uuid REFERENCES stores(id) ON DELETE SET NULL,
  category_id uuid REFERENCES categories(id) ON DELETE SET NULL,
  subcategory_id uuid REFERENCES subcategories(id) ON DELETE SET NULL,
  current_price numeric(12,2) NOT NULL,
  old_price numeric(12,2),
  currency text NOT NULL DEFAULT 'TRY',
  color text,
  size_variant text,
  product_url text,
  affiliate_url text,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft','in_review','published','inactive')),
  is_featured boolean NOT NULL DEFAULT false,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (old_price IS NULL OR old_price >= current_price)
);

CREATE TABLE IF NOT EXISTS product_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  url text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_product_images_product ON product_images(product_id, sort_order);

CREATE TABLE IF NOT EXISTS collections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  slug text NOT NULL UNIQUE,
  description text,
  cover_image_url text,
  is_published boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS collection_products (
  collection_id uuid NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  sort_order integer NOT NULL DEFAULT 0,
  PRIMARY KEY (collection_id, product_id)
);

CREATE TABLE IF NOT EXISTS articles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  slug text NOT NULL UNIQUE,
  excerpt text,
  cover_image_url text,
  article_category text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published')),
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS article_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id uuid NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  block_type text NOT NULL CHECK (block_type IN ('heading','paragraph','image','product')),
  content text,
  image_url text,
  product_id uuid REFERENCES products(id) ON DELETE SET NULL,
  sort_order integer NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_article_blocks_article ON article_blocks(article_id, sort_order);

CREATE TABLE IF NOT EXISTS affiliate_link_checks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  checked_url text NOT NULL,
  http_status integer,
  final_url text,
  redirect_chain jsonb,
  link_status text CHECK (link_status IN ('accessible','broken','blocked','error')),
  tracking_params_preserved boolean,
  tracking_warning text,
  match_score integer CHECK (match_score BETWEEN 0 AND 100),
  match_status text CHECK (match_status IN ('match','mismatch','uncertain')),
  match_details jsonb,
  admin_review_status text NOT NULL DEFAULT 'pending'
    CHECK (admin_review_status IN ('pending','approved','rejected')),
  checked_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_link_checks_product ON affiliate_link_checks(product_id, checked_at DESC);

-- ============================== GÜVENLİK ==============================

ALTER TABLE stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE subcategories ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE collection_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE article_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE affiliate_link_checks ENABLE ROW LEVEL SECURITY;

-- ---- Herkese açık okuma (ziyaretçiler yalnızca yayınlanmış içeriği görür) ----

DROP POLICY IF EXISTS "Public read stores" ON stores;
CREATE POLICY "Public read stores" ON stores FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Public read brands" ON brands;
CREATE POLICY "Public read brands" ON brands FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Public read categories" ON categories;
CREATE POLICY "Public read categories" ON categories FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Public read subcategories" ON subcategories;
CREATE POLICY "Public read subcategories" ON subcategories FOR SELECT TO anon, authenticated USING (true);

-- Ziyaretçiler yalnızca YAYINDAKİ ürünleri görebilir; affiliate URL'si olmayan
-- ürün veritabanı kuralı gereği ziyaretçiye hiç döndürülmez.
DROP POLICY IF EXISTS "Public read published products" ON products;
CREATE POLICY "Public read published products" ON products FOR SELECT
TO anon, authenticated
USING (status = 'published' AND affiliate_url IS NOT NULL AND affiliate_url <> '');

DROP POLICY IF EXISTS "Public read product images" ON product_images;
CREATE POLICY "Public read product images" ON product_images FOR SELECT
TO anon, authenticated
USING (
  EXISTS (
    SELECT 1 FROM products p
    WHERE p.id = product_images.product_id
      AND p.status = 'published'
      AND p.affiliate_url IS NOT NULL AND p.affiliate_url <> ''
  )
);

DROP POLICY IF EXISTS "Public read collections" ON collections;
CREATE POLICY "Public read collections" ON collections FOR SELECT
TO anon, authenticated USING (is_published = true);

DROP POLICY IF EXISTS "Public read collection products" ON collection_products;
CREATE POLICY "Public read collection products" ON collection_products FOR SELECT
TO anon, authenticated
USING (
  EXISTS (
    SELECT 1 FROM products p
    WHERE p.id = collection_products.product_id
      AND p.status = 'published'
      AND p.affiliate_url IS NOT NULL AND p.affiliate_url <> ''
  )
  AND EXISTS (
    SELECT 1 FROM collections c
    WHERE c.id = collection_products.collection_id AND c.is_published = true
  )
);

DROP POLICY IF EXISTS "Public read published articles" ON articles;
CREATE POLICY "Public read published articles" ON articles FOR SELECT
TO anon, authenticated USING (status = 'published');

DROP POLICY IF EXISTS "Public read article blocks" ON article_blocks;
CREATE POLICY "Public read article blocks" ON article_blocks FOR SELECT
TO anon, authenticated
USING (
  EXISTS (
    SELECT 1 FROM articles a
    WHERE a.id = article_blocks.article_id AND a.status = 'published'
  )
  AND (
    article_blocks.block_type <> 'product'
    OR article_blocks.product_id IS NULL
    OR EXISTS (
      SELECT 1 FROM products p
      WHERE p.id = article_blocks.product_id
        AND p.status = 'published'
        AND p.affiliate_url IS NOT NULL AND p.affiliate_url <> ''
    )
  )
);

-- Affiliate kontrol kayıtları herkese açık DEĞİLDİR: yalnızca yönetici okur.

-- ---- Yönetici (oturum açmış kullanıcı) yazma yetkileri ----

DROP POLICY IF EXISTS "Admin write stores" ON stores;
CREATE POLICY "Admin write stores" ON stores FOR ALL TO authenticated
USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Admin write brands" ON brands;
CREATE POLICY "Admin write brands" ON brands FOR ALL TO authenticated
USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Admin write categories" ON categories;
CREATE POLICY "Admin write categories" ON categories FOR ALL TO authenticated
USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Admin write subcategories" ON subcategories;
CREATE POLICY "Admin write subcategories" ON subcategories FOR ALL TO authenticated
USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Admin write products" ON products;
CREATE POLICY "Admin write products" ON products FOR ALL TO authenticated
USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Admin write product images" ON product_images;
CREATE POLICY "Admin write product images" ON product_images FOR ALL TO authenticated
USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Admin write collections" ON collections;
CREATE POLICY "Admin write collections" ON collections FOR ALL TO authenticated
USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Admin write collection products" ON collection_products;
CREATE POLICY "Admin write collection products" ON collection_products FOR ALL TO authenticated
USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Admin write articles" ON articles;
CREATE POLICY "Admin write articles" ON articles FOR ALL TO authenticated
USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Admin write article blocks" ON article_blocks;
CREATE POLICY "Admin write article blocks" ON article_blocks FOR ALL TO authenticated
USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Admin write link checks" ON affiliate_link_checks;
CREATE POLICY "Admin write link checks" ON affiliate_link_checks FOR ALL TO authenticated
USING (true) WITH CHECK (true);

-- ---- Yayın güvenlik kuralı: affiliate URL'si olmayan ürün yayınlanamaz ----

CREATE OR REPLACE FUNCTION enforce_affiliate_url_on_publish()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'published' AND (NEW.affiliate_url IS NULL OR NEW.affiliate_url = '') THEN
    RAISE EXCEPTION 'Affiliate URL olmadan urun yayinlanamaz';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_affiliate_publish ON products;
CREATE TRIGGER trg_enforce_affiliate_publish
BEFORE INSERT OR UPDATE ON products
FOR EACH ROW EXECUTE FUNCTION enforce_affiliate_url_on_publish();

-- ============================== YETKİLER (GRANT) ==============================

GRANT SELECT ON stores, brands, categories, subcategories, products, product_images,
  collections, collection_products, articles, article_blocks TO anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON stores, brands, categories, subcategories, products,
  product_images, collections, collection_products, articles, article_blocks,
  affiliate_link_checks TO authenticated;

-- ============================== ÖRNEK KATEGORİLER ==============================
-- Ana kategoriler (proje talimatındaki beş ana kategori). Alt kategoriler panelden
-- eklenebilir; burada yaygın alt kategoriler başlangıç olarak verildi.

INSERT INTO categories (name, slug, sort_order) VALUES
  ('Giyim', 'giyim', 1),
  ('Çantalar', 'cantalar', 2),
  ('Ayakkabılar', 'ayakkabilar', 3),
  ('Takılar', 'takilar', 4),
  ('Aksesuarlar', 'aksesuarlar', 5)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO subcategories (category_id, name, slug, sort_order)
SELECT c.id, v.name, v.slug, v.sort_order
FROM categories c
JOIN (VALUES
  ('Giyim', 'Elbise', 'elbise', 1),
  ('Giyim', 'Üst Giyim', 'ust-giyim', 2),
  ('Giyim', 'Dış Giyim', 'dis-giyim', 3),
  ('Giyim', 'Pantolon', 'pantolon', 4),
  ('Giyim', 'Etek', 'etek', 5),
  ('Çantalar', 'El Çantası', 'el-cantasi', 1),
  ('Çantalar', 'Omuz Çantası', 'omuz-cantasi', 2),
  ('Çantalar', 'Tote', 'tote', 3),
  ('Çantalar', 'Crossbody', 'crossbody', 4),
  ('Ayakkabılar', 'Topuklu', 'topuklu', 1),
  ('Ayakkabılar', 'Sneaker', 'sneaker', 2),
  ('Ayakkabılar', 'Bot & Çizme', 'bot-cizme', 3),
  ('Ayakkabılar', 'Sandalet', 'sandalet', 4),
  ('Takılar', 'Kolye', 'kolye', 1),
  ('Takılar', 'Küpe', 'kupe', 2),
  ('Takılar', 'Bileklik', 'bileklik', 3),
  ('Takılar', 'Yüzük', 'yuzuk', 4),
  ('Aksesuarlar', 'Kemer', 'kemer', 1),
  ('Aksesuarlar', 'Şapka', 'sapka', 2),
  ('Aksesuarlar', 'Eşarp & Fular', 'esarp-fular', 3),
  ('Aksesuarlar', 'Güneş Gözlüğü', 'gunes-gozlugu', 4)
) AS v(cat_slug, name, slug, sort_order) ON v.cat_slug = c.name
ON CONFLICT (category_id, slug) DO NOTHING;
