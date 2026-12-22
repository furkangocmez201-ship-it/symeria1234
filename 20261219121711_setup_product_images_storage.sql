/*
# Görsel depolama alanı (product-images bucket) ve erişim kuralları

1. Değişikliğin özeti
   Ürün fotoğraflarının kalıcı olarak saklanacağı depolama alanı kurulur.
   Yükleme yolu organizasyonu: urunler/<urun-kimligi>/... şeklindedir.

2. Güvenlik
   - "product-images" bucket'ı herkese açık OKUMA için ayarlanır (ziyaretçiler
     ürün fotoğraflarını görebilir).
   - Yükleme (INSERT), değiştirme (UPDATE) ve silme (DELETE) yalnızca oturum
     açmış yöneticiye (authenticated) izinlidir. Ziyaretçi dosya yükleyemez.
*/

INSERT INTO storage.buckets (id, name, public)
VALUES ('product-images', 'product-images', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public read product images storage" ON storage.objects;
CREATE POLICY "Public read product images storage"
ON storage.objects FOR SELECT
TO anon, authenticated
USING (bucket_id = 'product-images');

DROP POLICY IF EXISTS "Admin upload product images" ON storage.objects;
CREATE POLICY "Admin upload product images"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'product-images');

DROP POLICY IF EXISTS "Admin update product images" ON storage.objects;
CREATE POLICY "Admin update product images"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'product-images')
WITH CHECK (bucket_id = 'product-images');

DROP POLICY IF EXISTS "Admin delete product images" ON storage.objects;
CREATE POLICY "Admin delete product images"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'product-images');
