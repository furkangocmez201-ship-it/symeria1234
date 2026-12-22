/*
# Ziyaretçi (anon) yazma yetkilerini kaldır

1. Değişikliğin özeti
   Supabase varsayılan olarak anon rolüne tablolarda yazma izni veriyor olabilir.
   SYMERIA'da ziyaretçi yalnızca okur; hiçbir tabloya yazamaz. RLS zaten yazmaları
   engelliyor, ama bu kurulum en az yetki ilkesini uygular.

2. Güvenlik
   - anon rolünden INSERT/UPDATE/DELETE yetkileri geri alınır.
   - Okuma (SELECT) yetkisi aynen kalır.
*/

REVOKE INSERT, UPDATE, DELETE ON
  stores, brands, categories, subcategories, products, product_images,
  collections, collection_products, articles, article_blocks, affiliate_link_checks
FROM anon;
