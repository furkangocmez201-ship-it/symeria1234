-- SYMERIA Faz 1: staging doğrulama betiği (kendi kendini denetler)
--
-- ÇALIŞTIRMA: YALNIZCA staging / boş test veritabanında, süper kullanıcı ile:
--     psql "$STAGING_DB_URL" -v ON_ERROR_STOP=1 -f tests/phase1_staging.sql
-- Betik tek işlem içinde çalışır ve sonunda ROLLBACK yapar; kalıcı veri bırakmaz.
-- CANLI veritabanında ÇALIŞTIRMAYIN.
--
-- Önkoşul: 7 eski migration + 3 Faz 1 migration'ı uygulanmış olmalı (sıra: ...100000, ...100100, ...100200).
-- "ÖNCE" kontrolü: Faz 1 migration'ları OLMADAN çalıştırırsanız betik ilk Faz 1 fonksiyonunda
-- (product_is_public) hata verip durur; yani eski şema bu testleri geçemez. Faz 1 migration'larından
-- SONRA tüm testler PASS olmalıdır.
-- Doğrulama geçmişi: 2026-12-20 tarihinde PostgreSQL 16 + Supabase benzeri yerel ortamda 26/26 PASS.
-- Yine de canlıya geçmeden önce gerçek staging projesinde bir kez çalıştırın.

\set ON_ERROR_STOP on
\pset tuples_only on
\pset format unaligned

BEGIN;

CREATE TEMP TABLE t_ids (k text PRIMARY KEY, v uuid);
CREATE TEMP TABLE t_results (name text, passed boolean);
GRANT ALL ON t_ids, t_results TO PUBLIC;

CREATE FUNCTION pg_temp.ok(n text, c boolean) RETURNS void LANGUAGE sql AS
$$ INSERT INTO t_results VALUES (n, COALESCE(c, false)) $$;

CREATE FUNCTION pg_temp.mk_pub(p_slug text, p_store uuid, p_cat uuid, p_brand uuid) RETURNS uuid
LANGUAGE plpgsql AS $$
DECLARE pid uuid;
BEGIN
  INSERT INTO products (name, slug, current_price, store_id, category_id, brand_id, status, affiliate_url)
  VALUES ('F1 ' || p_slug, p_slug, 100, p_store, p_cat, p_brand, 'draft', 'https://f1-test-magaza.com/' || p_slug)
  RETURNING id INTO pid;
  INSERT INTO product_images (product_id, storage_path, url, sort_order)
  VALUES (pid, 'urunler/' || pid || '/a.jpg', 'https://x/a.jpg', 0),
         (pid, 'urunler/' || pid || '/b.jpg', 'https://x/b.jpg', 1);
  INSERT INTO affiliate_link_checks (product_id, checked_url, link_status, match_status, admin_review_status)
  VALUES (pid, 'https://f1-test-magaza.com/' || p_slug, 'accessible', 'match', 'approved');
  UPDATE products SET status = 'published', published_at = now() WHERE id = pid;
  RETURN pid;
END $$;

-- ---------------------------------------------------------------- hazırlık
DO $$
DECLARE v_cat uuid; v_st uuid; v_br uuid; v_p uuid;
BEGIN
  SELECT id INTO v_cat FROM categories ORDER BY sort_order LIMIT 1;
  IF v_cat IS NULL THEN RAISE EXCEPTION 'Test için en az bir kategori gerekir (tohum verisi).'; END IF;
  INSERT INTO stores (name, domain) VALUES ('F1 Test Magaza', 'f1-test-magaza.com') RETURNING id INTO v_st;
  INSERT INTO brands (name) VALUES ('F1 Test Marka') RETURNING id INTO v_br;
  v_p := pg_temp.mk_pub('f1-urun-ana', v_st, v_cat, v_br);
  INSERT INTO t_ids VALUES ('cat', v_cat), ('st', v_st), ('br', v_br), ('p_pub', v_p);
  PERFORM pg_temp.ok('H0 hazırlık: ürün yayında', (SELECT status FROM products WHERE id = v_p) = 'published');
END $$;

-- ---------------------------------------------------------------- T1: görsel sırası
DO $$
DECLARE v_p uuid; s1 text; s2 text; s3 text; s4 text; v_img uuid;
BEGIN
  SELECT v INTO v_p FROM t_ids WHERE k = 'p_pub';
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","app_metadata":{"role":"admin"}}', true);
  UPDATE product_images SET sort_order = sort_order + 10 WHERE product_id = v_p;   -- yalnızca sıralama
  RESET ROLE;
  SELECT status INTO s1 FROM products WHERE id = v_p;
  PERFORM pg_temp.ok('T1a sıralama değişince ürün YAYINDA kalır', s1 = 'published');

  SELECT id INTO v_img FROM product_images WHERE product_id = v_p ORDER BY sort_order LIMIT 1;
  UPDATE product_images SET url = 'https://x/degisti.jpg' WHERE id = v_img;         -- içerik değişti
  SELECT status INTO s2 FROM products WHERE id = v_p;
  PERFORM pg_temp.ok('T1b görsel adresi değişince ürün incelemeye düşer (eski davranış korunur)', s2 = 'in_review');

  UPDATE products SET status = 'published', published_at = now() WHERE id = v_p;
  INSERT INTO product_images (product_id, storage_path, url, sort_order) VALUES (v_p, 'urunler/' || v_p || '/c.jpg', 'https://x/c.jpg', 5);
  SELECT status INTO s3 FROM products WHERE id = v_p;
  PERFORM pg_temp.ok('T1c yeni görsel eklenince ürün incelemeye düşer (eski davranış korunur)', s3 = 'in_review');

  UPDATE products SET status = 'published', published_at = now() WHERE id = v_p;
  DELETE FROM product_images WHERE product_id = v_p AND storage_path LIKE '%/c.jpg';
  SELECT status INTO s4 FROM products WHERE id = v_p;
  PERFORM pg_temp.ok('T1d görsel silinince ürün incelemeye düşer (eski davranış korunur)', s4 = 'in_review');

  UPDATE products SET status = 'published', published_at = now() WHERE id = v_p;   -- sonraki testler için
END $$;

-- ---------------------------------------------------------------- T2: silme etkileri
DO $$
DECLARE v_cat uuid; v_br uuid; v_st2 uuid; v_cat2 uuid; v_pa uuid; v_pb uuid; v_pc uuid; r record;
BEGIN
  SELECT v INTO v_cat FROM t_ids WHERE k = 'cat';
  SELECT v INTO v_br FROM t_ids WHERE k = 'br';
  INSERT INTO stores (name, domain) VALUES ('F1 Test Magaza 2', 'f1-test-magaza-2.com') RETURNING id INTO v_st2;
  INSERT INTO categories (name, slug, sort_order) VALUES ('F1 Test Kategori', 'f1-test-kategori', 999) RETURNING id INTO v_cat2;

  -- marka: ürün yayında kalır, marka boşalır
  v_pa := pg_temp.mk_pub('f1-marka-testi', v_st2, v_cat, v_br);
  DELETE FROM brands WHERE id = v_br;
  SELECT status, brand_id INTO r FROM products WHERE id = v_pa;
  PERFORM pg_temp.ok('T2a marka silinince ürün yayında kalır, brand_id boşalır', r.status = 'published' AND r.brand_id IS NULL);

  -- mağaza: ürün incelemeye düşer
  v_pb := pg_temp.mk_pub('f1-magaza-testi', v_st2, v_cat, NULL);
  DELETE FROM stores WHERE id = v_st2;
  SELECT status, store_id INTO r FROM products WHERE id = v_pb;
  PERFORM pg_temp.ok('T2b mağaza silinince yayındaki ürün incelemeye düşer, store_id boşalır', r.status = 'in_review' AND r.store_id IS NULL);

  -- kategori: ürün incelemeye düşer
  SELECT v INTO v_st2 FROM t_ids WHERE k = 'st';
  v_pc := pg_temp.mk_pub('f1-kategori-testi', v_st2, v_cat2, NULL);
  DELETE FROM categories WHERE id = v_cat2;
  SELECT status, category_id INTO r FROM products WHERE id = v_pc;
  PERFORM pg_temp.ok('T2c kategori silinince yayındaki ürün incelemeye düşer, category_id boşalır', r.status = 'in_review' AND r.category_id IS NULL);
END $$;

-- ---------------------------------------------------------------- T3: affiliate_url erişimi
DO $$
DECLARE v_p uuid; n int; blocked_aff boolean := false; blocked_star boolean := false; blocked_purl boolean := false;
        pub_rows int; img_rows int; is_pub boolean; admin_aff text; user_rows int; svc_aff text;
BEGIN
  SELECT v INTO v_p FROM t_ids WHERE k = 'p_pub';

  -- ziyaretçi (anon)
  SET LOCAL ROLE anon;
  PERFORM set_config('request.jwt.claims', '{"role":"anon"}', true);
  BEGIN PERFORM affiliate_url FROM products LIMIT 1;
  EXCEPTION WHEN insufficient_privilege THEN blocked_aff := true; END;
  BEGIN PERFORM * FROM products LIMIT 1;
  EXCEPTION WHEN insufficient_privilege THEN blocked_star := true; END;
  BEGIN PERFORM product_url FROM products LIMIT 1;
  EXCEPTION WHEN insufficient_privilege THEN blocked_purl := true; END;
  SELECT count(*) INTO pub_rows FROM (SELECT id, name, slug, status, current_price FROM products WHERE id = v_p) q;
  SELECT count(*) INTO img_rows FROM product_images WHERE product_id = v_p;
  SELECT public.product_is_public(v_p) INTO is_pub;
  RESET ROLE;
  PERFORM pg_temp.ok('T3a anon affiliate_url SEÇEMEZ (permission denied)', blocked_aff);
  PERFORM pg_temp.ok('T3b anon SELECT * ÇALIŞMAZ (affiliate_url dahil olduğu için)', blocked_star);
  PERFORM pg_temp.ok('T3c anon product_url SEÇEMEZ', blocked_purl);
  PERFORM pg_temp.ok('T3d anon vitrin sütunlarıyla yayındaki ürünü OKUYABİLİR', pub_rows = 1);
  PERFORM pg_temp.ok('T3e anon yayındaki ürünün görsellerini OKUYABİLİR', img_rows >= 1);
  PERFORM pg_temp.ok('T3f product_is_public() yayındaki ürün için true', is_pub);

  -- giriş yapmış ama yönetici olmayan kullanıcı
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated","app_metadata":{}}', true);
  SELECT count(*) INTO user_rows FROM products WHERE id = v_p;
  RESET ROLE;
  PERFORM pg_temp.ok('T3g yönetici olmayan kullanıcı ürün satırını GÖRMEZ (affiliate_url sızmaz)', user_rows = 0);

  -- yönetici
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","app_metadata":{"role":"admin"}}', true);
  SELECT affiliate_url INTO admin_aff FROM products WHERE id = v_p;
  RESET ROLE;
  PERFORM pg_temp.ok('T3h yönetici affiliate_url OKUYABİLİR', admin_aff LIKE 'https://f1-test-magaza.com/%');

  -- servis rolü (/go ve Edge Function)
  SET LOCAL ROLE service_role;
  SELECT affiliate_url INTO svc_aff FROM products WHERE id = v_p AND status = 'published';
  RESET ROLE;
  PERFORM pg_temp.ok('T3i servis rolü affiliate_url OKUYABİLİR (/go için)', svc_aff LIKE 'https://f1-test-magaza.com/%');
END $$;

-- ---------------------------------------------------------------- T4: koleksiyon atomikliği
DO $$
DECLARE v_p uuid; v_p2 uuid; v_cat uuid; v_st uuid; c uuid := gen_random_uuid(); n int; first_id uuid; t text;
        fk_blocked boolean := false; nonadmin_blocked boolean := false; anon_blocked boolean := false; nf_blocked boolean := false;
BEGIN
  SELECT v INTO v_p FROM t_ids WHERE k = 'p_pub';
  SELECT v INTO v_cat FROM t_ids WHERE k = 'cat';
  SELECT v INTO v_st FROM t_ids WHERE k = 'st';
  v_p2 := pg_temp.mk_pub('f1-urun-ikinci', v_st, v_cat, NULL);

  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","app_metadata":{"role":"admin"}}', true);
  PERFORM public.save_collection(c, true, 'F1 Koleksiyon', 'f1-koleksiyon', NULL, NULL, false, ARRAY[v_p, v_p2]);
  RESET ROLE;
  SELECT count(*) INTO n FROM collection_products WHERE collection_id = c;
  PERFORM pg_temp.ok('T4a yeni koleksiyon: satır + 2 ürün tek çağrıda oluşur', n = 2 AND EXISTS (SELECT 1 FROM collections WHERE id = c));

  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","app_metadata":{"role":"admin"}}', true);
  PERFORM public.save_collection(c, false, 'F1 Koleksiyon v2', 'f1-koleksiyon', 'aciklama', NULL, true, ARRAY[v_p2, v_p, v_p2]);
  RESET ROLE;
  SELECT count(*) INTO n FROM collection_products WHERE collection_id = c;
  SELECT product_id INTO first_id FROM collection_products WHERE collection_id = c ORDER BY sort_order LIMIT 1;
  PERFORM pg_temp.ok('T4b güncelleme: tekrarlayan ürün tekilleşir, sıra korunur', n = 2 AND first_id = v_p2);

  -- hata ortası: var olmayan ürün → TÜM işlem geri alınmalı
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","app_metadata":{"role":"admin"}}', true);
  BEGIN
    PERFORM public.save_collection(c, false, 'F1 BOZUK BASLIK', 'f1-koleksiyon', NULL, NULL, false, ARRAY[v_p, gen_random_uuid()]);
  EXCEPTION WHEN foreign_key_violation THEN fk_blocked := true; END;
  RESET ROLE;
  SELECT title INTO t FROM collections WHERE id = c;
  SELECT count(*) INTO n FROM collection_products WHERE collection_id = c;
  SELECT product_id INTO first_id FROM collection_products WHERE collection_id = c ORDER BY sort_order LIMIT 1;
  PERFORM pg_temp.ok('T4c hata durumunda koleksiyon DEĞİŞMEZ (başlık, ürün sayısı ve sıra aynı)', fk_blocked AND t = 'F1 Koleksiyon v2' AND n = 2 AND first_id = v_p2);

  -- yetkisiz çağrılar
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated","app_metadata":{}}', true);
  BEGIN PERFORM public.save_collection(c, false, 'Hack', 'f1-koleksiyon', NULL, NULL, false, ARRAY[]::uuid[]);
  EXCEPTION WHEN insufficient_privilege THEN nonadmin_blocked := true; END;
  RESET ROLE;
  SET LOCAL ROLE anon;
  PERFORM set_config('request.jwt.claims', '{"role":"anon"}', true);
  BEGIN PERFORM public.save_collection(c, false, 'Hack', 'f1-koleksiyon', NULL, NULL, false, ARRAY[]::uuid[]);
  EXCEPTION WHEN insufficient_privilege THEN anon_blocked := true; END;
  RESET ROLE;
  SELECT count(*) INTO n FROM collection_products WHERE collection_id = c;
  PERFORM pg_temp.ok('T4d yönetici olmayan kullanıcı save_collection ÇAĞIRAMAZ', nonadmin_blocked AND n = 2);
  PERFORM pg_temp.ok('T4e ziyaretçi (anon) save_collection ÇAĞIRAMAZ', anon_blocked);

  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","app_metadata":{"role":"admin"}}', true);
  BEGIN PERFORM public.save_collection(gen_random_uuid(), false, 'Yok', 'f1-yok', NULL, NULL, false, ARRAY[]::uuid[]);
  EXCEPTION WHEN no_data_found THEN nf_blocked := true; END;
  RESET ROLE;
  PERFORM pg_temp.ok('T4f var olmayan koleksiyonu güncelleme hata verir', nf_blocked);
END $$;

-- ---------------------------------------------------------------- T5: dergi atomikliği
DO $$
DECLARE a1 uuid := gen_random_uuid(); a2 uuid := gen_random_uuid();
        b1 uuid := gen_random_uuid(); b2 uuid := gen_random_uuid(); b3 uuid := gen_random_uuid(); bx uuid := gen_random_uuid();
        t text; c text; n int; bad_blocked boolean := false; hijack_blocked boolean := false; tr text;
BEGIN
  INSERT INTO articles (id, title, slug, status) VALUES (a1, 'F1 Yazi', 'f1-yazi', 'draft'), (a2, 'F1 Baska Yazi', 'f1-baska-yazi', 'draft');
  INSERT INTO article_blocks (id, article_id, block_type, content, sort_order) VALUES
    (b1, a1, 'heading', 'A', 0), (b2, a1, 'paragraph', 'B', 1), (bx, a2, 'paragraph', 'BASKA', 0);

  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","app_metadata":{"role":"admin"}}', true);
  PERFORM public.save_article_content(a1, 'F1 Yazi v2', 'f1-yazi', NULL, NULL, NULL, 'draft',
    jsonb_build_array(
      jsonb_build_object('id', b1, 'block_type', 'heading', 'content', 'A2', 'image_url', NULL::text, 'product_id', NULL::text),
      jsonb_build_object('id', b3, 'block_type', 'paragraph', 'content', 'C', 'image_url', NULL::text, 'product_id', NULL::text)),
    ARRAY[b2], 'tr',
    jsonb_build_array(jsonb_build_object('block_id', b1, 'content', 'Baslik TR')));
  RESET ROLE;
  SELECT title INTO t FROM articles WHERE id = a1;
  SELECT content INTO c FROM article_blocks WHERE id = b1;
  SELECT content INTO tr FROM article_block_translations WHERE block_id = b1 AND locale = 'tr';
  PERFORM pg_temp.ok('T5a başarılı kayıt: yazı, blok güncelleme, silme, ekleme ve çeviri birlikte uygulanır',
    t = 'F1 Yazi v2' AND c = 'A2' AND tr = 'Baslik TR'
    AND NOT EXISTS (SELECT 1 FROM article_blocks WHERE id = b2) AND EXISTS (SELECT 1 FROM article_blocks WHERE id = b3));

  -- hata ortası: geçersiz blok türü → hiçbir şey değişmemeli (b3 silinmemeli, başlık değişmemeli)
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","app_metadata":{"role":"admin"}}', true);
  BEGIN
    PERFORM public.save_article_content(a1, 'F1 BOZUK', 'f1-yazi', NULL, NULL, NULL, 'draft',
      jsonb_build_array(jsonb_build_object('id', b1, 'block_type', 'gecersiz', 'content', 'X', 'image_url', NULL::text, 'product_id', NULL::text)),
      ARRAY[b3], 'en', '[]'::jsonb);
  EXCEPTION WHEN check_violation THEN bad_blocked := true; END;
  RESET ROLE;
  SELECT title INTO t FROM articles WHERE id = a1;
  PERFORM pg_temp.ok('T5b hata durumunda yazı DEĞİŞMEZ (başlık aynı, silinecek blok yerinde)',
    bad_blocked AND t = 'F1 Yazi v2' AND EXISTS (SELECT 1 FROM article_blocks WHERE id = b3));

  -- başka yazının blok kimliği
  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated","app_metadata":{"role":"admin"}}', true);
  BEGIN
    PERFORM public.save_article_content(a1, 'F1 Yazi v3', 'f1-yazi', NULL, NULL, NULL, 'draft',
      jsonb_build_array(jsonb_build_object('id', bx, 'block_type', 'paragraph', 'content', 'ELE GECIRILDI', 'image_url', NULL::text, 'product_id', NULL::text)),
      ARRAY[]::uuid[], 'en', '[]'::jsonb);
  EXCEPTION WHEN invalid_parameter_value THEN hijack_blocked := true; END;
  RESET ROLE;
  SELECT content INTO c FROM article_blocks WHERE id = bx;
  PERFORM pg_temp.ok('T5c başka yazının bloğu üzerine yazılamaz', hijack_blocked AND c = 'BASKA');
END $$;

-- ---------------------------------------------------------------- sonuç
\echo ===== SONUÇLAR =====
SELECT (CASE WHEN passed THEN 'PASS  ' ELSE 'FAIL  ' END) || name FROM t_results;
DO $$
DECLARE f int;
BEGIN
  SELECT count(*) INTO f FROM t_results WHERE NOT passed;
  IF f > 0 THEN RAISE EXCEPTION '% test BAŞARISIZ (yukarıdaki FAIL satırlarına bakın).', f; END IF;
  RAISE NOTICE 'TÜM TESTLER GEÇTİ (%).', (SELECT count(*) FROM t_results);
END $$;

ROLLBACK;
