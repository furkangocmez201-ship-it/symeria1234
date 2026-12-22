/*
# Faz 1 / Düzeltme 3: affiliate_url alanını anonim okumaya kapat

1. Sorun
   products tablosunda anon rolüne TABLO düzeyinde SELECT verilmişti ve RLS yalnızca
   SATIR süzüyordu. Bu yüzden herkes
     GET /rest/v1/products?select=slug,affiliate_url
   ile yayındaki tüm ürünlerin affiliate adreslerini toplu çekebiliyor, /go
   yönlendirmesini ve tıklama takibini atlayabiliyordu.

2. Değişiklik
   a) anon için tablo düzeyindeki SELECT geri alınır; yalnızca vitrinin ihtiyaç duyduğu
      sütunlara SELECT verilir. affiliate_url ve product_url bu listede YOKTUR.
      (Yeni eklenecek sütunlar varsayılan olarak anon'a kapalıdır.)
   b) Politikalar affiliate_url sütununa doğrudan başvurmaz; aynı koşulu (yayında +
      affiliate_url dolu) SECURITY DEFINER yardımcı fonksiyonu public.product_is_public(uuid)
      ile uygular. Böylece politika ifadeleri anon'un sütun yetkisine bağlı kalmaz.
   c) "Public read published products" artık yalnızca anon içindir. Giriş yapmış ama
      yönetici olmayan kullanıcılar da affiliate_url okuyamasın diye (yöneticiler zaten
      "Admin select products" politikasıyla okur).
   d) /go yönlendirmesi affiliate_url'yi SUPABASE_SERVICE_ROLE_KEY ile sunucuda okur.

3. DAĞITIM SIRASI (önemli)
   1) 20261220100000 ve 20261220100100 migration'ları
   2) Netlify'da SUPABASE_SERVICE_ROLE_KEY tanımlı olmalı; yeni uygulama kodunu yayınla
   3) /go/<slug> ve ürün sayfasının çalıştığını doğrula
   4) BU migration en son uygulanır.
   Bu migration eski uygulama koduyla UYUMSUZDUR (eski /go ve ürün sayfası affiliate_url'yi
   anon olarak seçer ve hata alır).

4. Geri alma
   GRANT SELECT ON public.products TO anon;
   DROP POLICY IF EXISTS "Public read published products" ON public.products;
   CREATE POLICY "Public read published products" ON public.products FOR SELECT
     TO anon, authenticated
     USING (status = 'published' AND affiliate_url IS NOT NULL AND affiliate_url <> '');
   (diğer politikaların eski halleri 20261219121658 ve 20261219150000 dosyalarındadır)
*/

CREATE OR REPLACE FUNCTION public.product_is_public(p_product_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.products p
    WHERE p.id = p_product_id
      AND p.status = 'published'
      AND p.affiliate_url IS NOT NULL
      AND p.affiliate_url <> ''
  );
$$;

REVOKE ALL ON FUNCTION public.product_is_public(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.product_is_public(uuid) TO anon, authenticated;

-- ---- Politikalar: affiliate_url'ye doğrudan başvurmadan, aynı anlamı korur ----

DROP POLICY IF EXISTS "Public read published products" ON public.products;
CREATE POLICY "Public read published products" ON public.products FOR SELECT
TO anon
USING (public.product_is_public(id));

DROP POLICY IF EXISTS "Public read product images" ON public.product_images;
CREATE POLICY "Public read product images" ON public.product_images FOR SELECT
TO anon, authenticated
USING (public.product_is_public(product_images.product_id));

DROP POLICY IF EXISTS "Public read collection products" ON public.collection_products;
CREATE POLICY "Public read collection products" ON public.collection_products FOR SELECT
TO anon, authenticated
USING (
  public.product_is_public(collection_products.product_id)
  AND EXISTS (
    SELECT 1 FROM public.collections c
    WHERE c.id = collection_products.collection_id AND c.is_published = true
  )
);

DROP POLICY IF EXISTS "Public read article blocks" ON public.article_blocks;
CREATE POLICY "Public read article blocks" ON public.article_blocks FOR SELECT
TO anon, authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.articles a
    WHERE a.id = article_blocks.article_id AND a.status = 'published'
  )
  AND (
    article_blocks.block_type <> 'product'
    OR article_blocks.product_id IS NULL
    OR public.product_is_public(article_blocks.product_id)
  )
);

DROP POLICY IF EXISTS "Public read product translations" ON public.product_translations;
CREATE POLICY "Public read product translations" ON public.product_translations FOR SELECT
TO anon, authenticated
USING (public.product_is_public(product_translations.product_id));

-- ---- Sütun düzeyinde yetki: anon affiliate_url / product_url göremez ----
-- Not: tablo düzeyindeki REVOKE, o tablodaki sütun yetkilerini de siler; bu yüzden önce REVOKE.

REVOKE SELECT ON public.products FROM anon;
GRANT SELECT (
  id, name, slug, description, brand_id, store_id, category_id, subcategory_id,
  current_price, old_price, currency, color, size_variant, status, is_featured,
  published_at, created_at, updated_at, tags
) ON public.products TO anon;
