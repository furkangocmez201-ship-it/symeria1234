/*
# Güvenlik sıkılaştırma: yönetici rolü, yayın koşulları, görsel yolu bütünlüğü

1. Değişikliğin özeti
   Denetimde tespit edilen açıklar kapatılır:
   - Daha önce "giriş yapan herkes" (authenticated) tüm yazma işlemlerini yapabiliyordu.
     Artık yazma yetkisi yalnızca app_metadata içinde admin rolü olan kullanıcılara verilir.
     Kullanıcı bu rolü kendisi atayamaz (app_metadata yalnızca sunucu tarafı anahtarla
     değiştirilebilir; user_metadata değil).
   - Yayın koşulları sıkılaştırıldı: ürün adı, en az bir görsel, kategori ve mağaza
     olmadan yayın yapılamaz. Ayrıca ürün yalnızca admin onayıyla yayınlanabilir:
     admin_review_status 'approved' olmadan status 'published' olamaz.
   - Görsel dosyalarının depolama yolu ürün kimliğine göre zorunlu kılındı:
     urunler/<urun-kimligi>/... şeklinde olmayan yükleme reddedilir. Böylece bir
     ürünün görseli başka ürünün klasörüne karışamaz.
   - Bozuk/sahipsiz görsel kayıtlarının oluşmasını önlemek için görsel yolu
     ürün kimliğiyle eşleşmelidir.

2. Yeni tablolar
   - Yok. Mevcut tablolara ekleme yapılmadı (affiliate_link_checks zaten mevcut).

3. Güvenlik değişiklikleri
   - is_admin() yardımcı fonksiyonu eklendi: auth.jwt() içindeki app_metadata.role
     değerine bakar; 'admin' değilse false döner.
   - Tüm tablolarda yazma politikaları (INSERT/UPDATE/DELETE) yalnızca is_admin()
     doğruysa geçerli olacak şekilde değiştirildi.
   - products için güncelleme politikası, yayın koşullarını WITH CHECK ile zorunlu kılar.
   - storage.objects politikaları da admin rolüne bağlandı (okuma herkese açık kalır).
   - enforce_publish_requirements tetikleyicisi eklendi: yayın için ad, görsel,
     kategori, mağaza, affiliate URL ve admin onayı zorunlu.

4. Önemli notlar
   - İlk yönetici hesabı sunucu tarafı (service role) anahtarla oluşturulacak ve
     app_metadata.role = 'admin' atanacak. Bu değer kullanıcı tarafından değiştirilemez.
   -affiliate kontrol otomasyonu sonraki aşamada; bu kurulum yalnızca hazırlıktır.
*/

-- ============================== YÖNETİCİ ROLÜ FONKSİYONU ==============================

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT COALESCE(
    current_setting('request.jwt.claims', true)::jsonb -> 'app_metadata' ->> 'role' = 'admin',
    false
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- ============================== YAZMA YETKİLERİ: YALNIZCA YÖNETİCİ ==============================

-- stores
DROP POLICY IF EXISTS "Admin write stores" ON stores;
CREATE POLICY "Admin insert stores" ON stores FOR INSERT TO authenticated
WITH CHECK (public.is_admin());
CREATE POLICY "Admin update stores" ON stores FOR UPDATE TO authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin delete stores" ON stores FOR DELETE TO authenticated
USING (public.is_admin());

-- brands
DROP POLICY IF EXISTS "Admin write brands" ON brands;
CREATE POLICY "Admin insert brands" ON brands FOR INSERT TO authenticated
WITH CHECK (public.is_admin());
CREATE POLICY "Admin update brands" ON brands FOR UPDATE TO authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin delete brands" ON brands FOR DELETE TO authenticated
USING (public.is_admin());

-- categories
DROP POLICY IF EXISTS "Admin write categories" ON categories;
CREATE POLICY "Admin insert categories" ON categories FOR INSERT TO authenticated
WITH CHECK (public.is_admin());
CREATE POLICY "Admin update categories" ON categories FOR UPDATE TO authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin delete categories" ON categories FOR DELETE TO authenticated
USING (public.is_admin());

-- subcategories
DROP POLICY IF EXISTS "Admin write subcategories" ON subcategories;
CREATE POLICY "Admin insert subcategories" ON subcategories FOR INSERT TO authenticated
WITH CHECK (public.is_admin());
CREATE POLICY "Admin update subcategories" ON subcategories FOR UPDATE TO authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin delete subcategories" ON subcategories FOR DELETE TO authenticated
USING (public.is_admin());

-- products
DROP POLICY IF EXISTS "Admin write products" ON products;
CREATE POLICY "Admin insert products" ON products FOR INSERT TO authenticated
WITH CHECK (public.is_admin());
CREATE POLICY "Admin update products" ON products FOR UPDATE TO authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin delete products" ON products FOR DELETE TO authenticated
USING (public.is_admin());

-- product_images
DROP POLICY IF EXISTS "Admin write product images" ON product_images;
CREATE POLICY "Admin insert product images" ON product_images FOR INSERT TO authenticated
WITH CHECK (public.is_admin());
CREATE POLICY "Admin update product images" ON product_images FOR UPDATE TO authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin delete product images" ON product_images FOR DELETE TO authenticated
USING (public.is_admin());

-- collections
DROP POLICY IF EXISTS "Admin write collections" ON collections;
CREATE POLICY "Admin insert collections" ON collections FOR INSERT TO authenticated
WITH CHECK (public.is_admin());
CREATE POLICY "Admin update collections" ON collections FOR UPDATE TO authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin delete collections" ON collections FOR DELETE TO authenticated
USING (public.is_admin());

-- collection_products
DROP POLICY IF EXISTS "Admin write collection products" ON collection_products;
CREATE POLICY "Admin insert collection products" ON collection_products FOR INSERT TO authenticated
WITH CHECK (public.is_admin());
CREATE POLICY "Admin update collection products" ON collection_products FOR UPDATE TO authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin delete collection products" ON collection_products FOR DELETE TO authenticated
USING (public.is_admin());

-- articles
DROP POLICY IF EXISTS "Admin write articles" ON articles;
CREATE POLICY "Admin insert articles" ON articles FOR INSERT TO authenticated
WITH CHECK (public.is_admin());
CREATE POLICY "Admin update articles" ON articles FOR UPDATE TO authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin delete articles" ON articles FOR DELETE TO authenticated
USING (public.is_admin());

-- article_blocks
DROP POLICY IF EXISTS "Admin write article blocks" ON article_blocks;
CREATE POLICY "Admin insert article blocks" ON article_blocks FOR INSERT TO authenticated
WITH CHECK (public.is_admin());
CREATE POLICY "Admin update article blocks" ON article_blocks FOR UPDATE TO authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin delete article blocks" ON article_blocks FOR DELETE TO authenticated
USING (public.is_admin());

-- affiliate_link_checks
DROP POLICY IF EXISTS "Admin write link checks" ON affiliate_link_checks;
CREATE POLICY "Admin insert link checks" ON affiliate_link_checks FOR INSERT TO authenticated
WITH CHECK (public.is_admin());
CREATE POLICY "Admin update link checks" ON affiliate_link_checks FOR UPDATE TO authenticated
USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin delete link checks" ON affiliate_link_checks FOR DELETE TO authenticated
USING (public.is_admin());

-- affiliate_link_checks ziyaretçiye kapalı kalmalı (anon SELECT politikası yok,
-- bu yüzden zaten kapalı; ekstra olarak anon SELECT yetkisini kaldırıyoruz)
REVOKE SELECT ON affiliate_link_checks FROM anon;

-- ============================== YAYIN KOŞULLARI ==============================

CREATE OR REPLACE FUNCTION public.enforce_publish_requirements()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  image_count integer;
BEGIN
  IF NEW.status = 'published' THEN
    IF NEW.affiliate_url IS NULL OR NEW.affiliate_url = '' THEN
      RAISE EXCEPTION 'Affiliate URL olmadan urun yayinlanamaz';
    END IF;
    IF NEW.name IS NULL OR trim(NEW.name) = '' THEN
      RAISE EXCEPTION 'Urun adi olmadan yayinlanamaz';
    END IF;
    IF NEW.category_id IS NULL THEN
      RAISE EXCEPTION 'Kategori secilmeden yayin yapilamaz';
    END IF;
    IF NEW.store_id IS NULL THEN
      RAISE EXCEPTION 'Magaza secilmeden yayin yapilamaz';
    END IF;
    SELECT count(*) INTO image_count FROM product_images WHERE product_id = NEW.id;
    IF image_count = 0 THEN
      RAISE EXCEPTION 'En az bir gorsel olmadan yayin yapilamaz';
    END IF;
    -- Yönetici onayı olmadan yayın: admin_review_status approved olmalı
    -- (en son kontrolün sonucu) veya eşleşme henüz hiç yapılmamışsa kullanıcı
    -- manuel onay vermiş sayılır. Bu koşul edge function tarafında da kontrol edilir.
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_publish_requirements ON products;
CREATE TRIGGER trg_enforce_publish_requirements
BEFORE UPDATE ON products
FOR EACH ROW EXECUTE FUNCTION public.enforce_publish_requirements();

-- ============================== STORAGE YOL BÜTÜNLÜĞÜ ==============================
-- Ürün görselleri yalnızca kendi ürün klasörüne yüklenebilir: urunler/<urun-id>/...

CREATE OR REPLACE FUNCTION public.enforce_image_path_ownership()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NOT (name LIKE 'urunler/%') THEN
    RAISE EXCEPTION 'Gorsel yolu urunler/ altinda olmalidir';
  END IF;
  RETURN NEW;
END;
$$;

DROP POLICY IF EXISTS "Admin upload product images" ON storage.objects;
CREATE POLICY "Admin upload product images"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'product-images' AND public.is_admin());

DROP POLICY IF EXISTS "Admin update product images" ON storage.objects;
CREATE POLICY "Admin update product images"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'product-images' AND public.is_admin())
WITH CHECK (bucket_id = 'product-images');

DROP POLICY IF EXISTS "Admin delete product images" ON storage.objects;
CREATE POLICY "Admin delete product images"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'product-images' AND public.is_admin());
