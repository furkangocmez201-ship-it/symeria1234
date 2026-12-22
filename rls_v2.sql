\pset tuples_only on
\pset format unaligned
\set ADMIN '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","app_metadata":{"role":"admin"}}'
\set USER '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated","app_metadata":{}}'
\set ANON '{"role":"anon"}'

SET ROLE service_role;
SELECT id AS cat_id FROM categories WHERE slug='giyim' LIMIT 1 \gset
INSERT INTO stores (name, domain) VALUES ('Test Magaza','magaza-test.com') RETURNING id \gset st_
RESET ROLE;

-- R1: yonetici taslak urunu RETURNING OLMADAN ekler (uygulama artik bu kalibi kullanir) -> basarili
SET ROLE authenticated; SELECT set_config('request.jwt.claims', :'ADMIN', false);
\echo 'R1 admin insert draft (no returning) -> INSERT 0 1 beklenir'
INSERT INTO products (id, name, slug, current_price, store_id, category_id, status) VALUES (gen_random_uuid(), 'Canta A', 'canta-a', 1500, :'st_id', :'cat_id', 'draft');
\echo 'R2 admin taslak urunu gorur -> 1 beklenir'
SELECT count(*) FROM products WHERE slug='canta-a';
\echo 'R3 admin taslak urunu update eder ve doner -> 1 beklenir'
UPDATE products SET current_price = 1450 WHERE slug='canta-a' RETURNING id;
\echo 'R4 admin taslaga gorsel ekler (urunler/ yolu) -> basarili beklenir'
INSERT INTO product_images (product_id, storage_path, url, sort_order) SELECT id, 'urunler/'||id||'/a.jpg', 'https://x/a.jpg', 0 FROM products WHERE slug='canta-a' RETURNING id;
\echo 'R5 admin storage: urunler/ disi yol -> RED beklenir'
INSERT INTO storage.objects (bucket_id, name) VALUES ('product-images','rastgele/x.jpg');
\echo 'R6 admin storage: urunler/ yolu -> basarili beklenir'
INSERT INTO storage.objects (bucket_id, name) VALUES ('product-images','urunler/abc/x.jpg');
RESET ROLE;

-- R7: normal kullanici yazamaz -> RED
SET ROLE authenticated; SELECT set_config('request.jwt.claims', :'USER', false);
\echo 'R7 normal kullanici urun ekler -> RED beklenir'
INSERT INTO products (name, slug, current_price, store_id, category_id, status) VALUES ('Hack','hack-1',1,:'st_id',:'cat_id','draft');
\echo 'R7b normal kullanici urun okur -> 0 beklenir'
SELECT count(*) FROM products;
RESET ROLE;

-- R8: ziyaretci taslagi goremez, yazamaz
SET ROLE anon; SELECT set_config('request.jwt.claims', :'ANON', false);
\echo 'R8 ziyaretci products -> 0 beklenir'
SELECT count(*) FROM products;
\echo 'R8b ziyaretci product_clicks okuyamaz -> RED beklenir'
SELECT count(*) FROM product_clicks;
\echo 'R8c ziyaretci product_clicks yazamaz -> RED beklenir'
INSERT INTO product_clicks (product_id) SELECT id FROM products LIMIT 1;
RESET ROLE;

-- R9: store_mismatch kaydi kabul edilir
SET ROLE service_role;
\echo 'R9 servis store_mismatch kaydi -> basarili beklenir'
INSERT INTO affiliate_link_checks (product_id, checked_url, link_status, admin_review_status) SELECT id,'https://magaza-test.com/x','store_mismatch','pending' FROM products WHERE slug='canta-a';
\echo 'R9b servis accessible kaydi -> basarili beklenir'
INSERT INTO affiliate_link_checks (product_id, checked_url, link_status, match_status, admin_review_status) SELECT id,'https://magaza-test.com/x','accessible','uncertain','pending' FROM products WHERE slug='canta-a';
\echo 'R9c servis gecersiz link_status -> RED beklenir'
INSERT INTO affiliate_link_checks (product_id, checked_url, link_status, admin_review_status) SELECT id,'https://magaza-test.com/x','foo','pending' FROM products WHERE slug='canta-a';
\echo 'R9d servis click kaydi -> basarili beklenir'
INSERT INTO product_clicks (product_id, locale) SELECT id, 'tr' FROM products WHERE slug='canta-a';
RESET ROLE;

-- R10: yonetici kontrol kaydini okur -> 2 beklenir
SET ROLE authenticated; SELECT set_config('request.jwt.claims', :'ADMIN', false);
\echo 'R10 admin affiliate_link_checks -> 2 beklenir'
SELECT count(*) FROM affiliate_link_checks;
\echo 'R10b admin click sayisi -> 1 beklenir'
SELECT count(*) FROM product_clicks;
RESET ROLE;

-- R11: onaysiz yayin RED; onay + gorsel + erisilebilir kontrol ile yayin basarili
SET ROLE service_role;
\echo 'R11a onaysiz yayin -> RED beklenir'
UPDATE products SET affiliate_url='https://magaza-test.com/x', status='published', published_at=now() WHERE slug='canta-a';
\echo 'R11b onayli kontrol ile yayin -> basarili beklenir'
UPDATE affiliate_link_checks SET admin_review_status='approved' WHERE link_status='accessible';
UPDATE products SET affiliate_url='https://magaza-test.com/x', status='published', published_at=now() WHERE slug='canta-a';
RESET ROLE;

-- R12: ziyaretci yayini gorur -> 1 beklenir
SET ROLE anon; SELECT set_config('request.jwt.claims', :'ANON', false);
\echo 'R12 ziyaretci yayinlanan urunu gorur -> 1 beklenir'
SELECT count(*) FROM products;
RESET ROLE;

-- R13: ceviri: admin yazar, ziyaretci yalnizca yayindaki urunun cevirisini gorur
SET ROLE service_role;
INSERT INTO product_translations (product_id, locale, name) SELECT id,'tr','Canta A TR' FROM products WHERE slug='canta-a';
INSERT INTO product_translations (product_id, locale, name) SELECT id,'de','Tasche A DE' FROM products WHERE slug='canta-a';
INSERT INTO products (name, slug, current_price, store_id, category_id, status) VALUES ('Taslak B','taslak-b',10,:'st_id',:'cat_id','draft');
INSERT INTO product_translations (product_id, locale, name) SELECT id,'tr','Taslak B TR' FROM products WHERE slug='taslak-b';
RESET ROLE;
SET ROLE anon; SELECT set_config('request.jwt.claims', :'ANON', false);
\echo 'R13 ziyaretci ceviri sayisi (yayindaki urun icin 2, taslak icin 0 beklenir toplam 2)'
SELECT count(*) FROM product_translations;
RESET ROLE;
SET ROLE authenticated; SELECT set_config('request.jwt.claims', :'ADMIN', false);
\echo 'R13b admin upsert ceviri (on conflict) -> basarili beklenir'
INSERT INTO product_translations (product_id, locale, name) SELECT id,'tr','Canta A TR v2' FROM products WHERE slug='canta-a' ON CONFLICT (product_id, locale) DO UPDATE SET name = EXCLUDED.name;
RESET ROLE;

-- R14: yonetici taslagi silince gercekten silinir
SET ROLE authenticated; SELECT set_config('request.jwt.claims', :'ADMIN', false);
\echo 'R14 admin taslak silme -> DELETE 1 beklenir'
DELETE FROM products WHERE slug='taslak-b';
RESET ROLE;

-- R15: site ayari: ziyaretci okur, yazamaz
SET ROLE anon; SELECT set_config('request.jwt.claims', :'ANON', false);
\echo 'R15 ziyaretci site_settings okur -> 1 beklenir'
SELECT count(*) FROM site_settings;
RESET ROLE;
