INSERT INTO stores (name, domain) VALUES ('Atelier North','atelier-north.example'), ('Maison Sud','maison-sud.example');

DO $$
DECLARE
  st_north uuid := (SELECT id FROM stores WHERE domain='atelier-north.example');
  st_sud   uuid := (SELECT id FROM stores WHERE domain='maison-sud.example');
  c_cant uuid := (SELECT id FROM categories WHERE slug='cantalar');
  c_tak  uuid := (SELECT id FROM categories WHERE slug='takilar');
  c_aks  uuid := (SELECT id FROM categories WHERE slug='aksesuarlar');
  c_ayk  uuid := (SELECT id FROM categories WHERE slug='ayakkabilar');
  pid uuid; r record;
  items jsonb := '[
    {"name":"Leather Shoulder Bag Black","slug":"leather-shoulder-bag-black","price":2450,"old":2890,"color":"Black","tags":["leather","everyday"],"feat":true,"store":"n","cat":"c_cant","img":2},
    {"name":"Structured Tote Tan","slug":"structured-tote-tan","price":1890,"old":null,"color":"Tan","tags":["tote","work"],"feat":false,"store":"s","cat":"c_cant","img":1},
    {"name":"Gold Hoop Earrings","slug":"gold-hoop-earrings","price":640,"old":null,"color":"Gold","tags":["jewelry"],"feat":false,"store":"n","cat":"c_tak","img":1},
    {"name":"Wool Winter Scarf Red","slug":"wool-winter-scarf-red","price":780,"old":null,"color":"Red","tags":["scarf","winter"],"feat":false,"store":"s","cat":"c_aks","img":1},
    {"name":"Suede Ankle Boots Brown","slug":"suede-ankle-boots-brown","price":3200,"old":3600,"color":"Brown","tags":["boots"],"feat":true,"store":"s","cat":"c_ayk","img":1}
  ]';
  it jsonb;
  cats jsonb := jsonb_build_object('c_cant',c_cant,'c_tak',c_tak,'c_aks',c_aks,'c_ayk',c_ayk);
  i int;
BEGIN
  FOR it IN SELECT * FROM jsonb_array_elements(items) LOOP
    pid := gen_random_uuid();
    INSERT INTO products (id, name, slug, description, current_price, old_price, currency, store_id, category_id, color, tags, is_featured, affiliate_url, status)
    VALUES (pid, it->>'name', it->>'slug', 'Hand-picked piece with a clean silhouette, made to be worn every day.',
      (it->>'price')::numeric, NULLIF(it->>'old','null')::numeric, 'TRY',
      CASE WHEN it->>'store'='n' THEN st_north ELSE st_sud END,
      (cats->>(it->>'cat'))::uuid, it->>'color', ARRAY(SELECT jsonb_array_elements_text(it->'tags')), (it->>'feat')::boolean,
      'https://' || CASE WHEN it->>'store'='n' THEN 'atelier-north.example' ELSE 'maison-sud.example' END || '/p/' || (it->>'slug'), 'draft');
    FOR i IN 0..(it->>'img')::int - 1 LOOP
      INSERT INTO product_images (product_id, storage_path, url, sort_order)
      VALUES (pid, 'urunler/'||pid||'/'||i||'.jpg', 'https://images.example.com/'||(it->>'slug')||'-'||i||'.jpg', i);
    END LOOP;
    INSERT INTO affiliate_link_checks (product_id, checked_url, link_status, match_status, match_score, admin_review_status)
    VALUES (pid, (SELECT affiliate_url FROM products WHERE id=pid), 'accessible', 'match', 88, 'approved');
    UPDATE products SET status='published', published_at=now() - (random()*20 || ' days')::interval WHERE id=pid;
  END LOOP;

  -- Taslak ürün: ziyaretçiye görünmemeli
  pid := gen_random_uuid();
  INSERT INTO products (id, name, slug, current_price, store_id, category_id, color, affiliate_url, status)
  VALUES (pid, 'Draft Leather Belt', 'draft-leather-belt', 540, st_north, c_aks, 'Black', 'https://atelier-north.example/p/belt', 'draft');
END $$;

INSERT INTO product_translations (product_id, locale, name, description)
SELECT id,'tr','Siyah Deri Omuz Çantası','Temiz siluetiyle özenle seçilmiş, her gün kullanılabilecek bir parça.' FROM products WHERE slug='leather-shoulder-bag-black';
INSERT INTO product_translations (product_id, locale, name, description)
SELECT id,'de','Schwarze Ledertasche','Ein sorgfältig ausgewähltes Stück mit klarer Silhouette für den Alltag.' FROM products WHERE slug='leather-shoulder-bag-black';
INSERT INTO product_translations (product_id, locale, name) SELECT id,'tr','Yapılandırılmış Tan Tote' FROM products WHERE slug='structured-tote-tan';
INSERT INTO product_translations (product_id, locale, name) SELECT id,'tr','Altın Halka Küpe' FROM products WHERE slug='gold-hoop-earrings';

INSERT INTO category_translations (category_id, locale, name) SELECT id,'en','Bags' FROM categories WHERE slug='cantalar';
INSERT INTO category_translations (category_id, locale, name) SELECT id,'de','Taschen' FROM categories WHERE slug='cantalar';
INSERT INTO category_translations (category_id, locale, name) SELECT id,'en','Jewelry' FROM categories WHERE slug='takilar';
INSERT INTO category_translations (category_id, locale, name) SELECT id,'en','Accessories' FROM categories WHERE slug='aksesuarlar';
INSERT INTO category_translations (category_id, locale, name) SELECT id,'en','Shoes' FROM categories WHERE slug='ayakkabilar';

INSERT INTO collections (title, slug, description, is_published, sort_order) VALUES ('Summer Edit','summer-edit','Pieces for long days and warm evenings.', true, 1);
INSERT INTO collection_translations (collection_id, locale, title, description)
SELECT id,'tr','Yaz Seçkisi','Uzun günler ve sıcak akşamlar için parçalar.' FROM collections WHERE slug='summer-edit';
INSERT INTO collection_products (collection_id, product_id, sort_order)
SELECT (SELECT id FROM collections WHERE slug='summer-edit'), id, row_number() OVER (ORDER BY name) - 1
FROM products WHERE slug IN ('leather-shoulder-bag-black','gold-hoop-earrings','suede-ankle-boots-brown');

INSERT INTO articles (title, slug, excerpt, article_category, status, published_at)
VALUES ('How to choose an everyday bag','everyday-bag-guide','Shape, size and leather: three things to check first.','Style guide','published', now() - interval '3 days');
INSERT INTO articles (title, slug, status) VALUES ('Unpublished draft','draft-article','draft');
INSERT INTO article_translations (article_id, locale, title, excerpt)
SELECT id,'tr','Her gün için çanta nasıl seçilir','Şekil, boyut ve deri: önce bu üç şeye bakın.' FROM articles WHERE slug='everyday-bag-guide';
INSERT INTO article_blocks (article_id, block_type, content, sort_order)
SELECT id,'heading','Start with the shape',0 FROM articles WHERE slug='everyday-bag-guide';
INSERT INTO article_blocks (article_id, block_type, content, sort_order)
SELECT id,'paragraph','A structured silhouette keeps its form and carries more with less effort.',1 FROM articles WHERE slug='everyday-bag-guide';
INSERT INTO article_blocks (article_id, block_type, product_id, sort_order)
SELECT a.id,'product',p.id,2 FROM articles a, products p WHERE a.slug='everyday-bag-guide' AND p.slug='leather-shoulder-bag-black';
INSERT INTO article_blocks (article_id, block_type, image_url, sort_order)
SELECT id,'image','https://images.example.com/editorial-1.jpg',3 FROM articles WHERE slug='everyday-bag-guide';
INSERT INTO article_block_translations (block_id, locale, content)
SELECT b.id,'tr','Yapılandırılmış bir siluet, daha az çabayla daha fazlasını taşır.' FROM article_blocks b JOIN articles a ON a.id=b.article_id
WHERE a.slug='everyday-bag-guide' AND b.block_type='paragraph';

UPDATE site_settings SET value = '{"brand_name":"SYMERIA","contact_email":"hello@symeria.example","legal_name":"SYMERIA Test Ltd.","legal_address":"Samsun, Türkiye","seo_description":"Hand-picked bags, jewelry and accessories from trusted stores."}'::jsonb WHERE key='general';
