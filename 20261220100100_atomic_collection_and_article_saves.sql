/*
# Faz 1 / Düzeltme 4: Koleksiyon ve dergi kayıtlarını atomik yap

1. Sorun
   - Koleksiyon kaydı istemciden 3-4 ayrı istekle yapılıyordu: koleksiyon satırı,
     ardından collection_products SİLİNİP yeniden ekleniyordu. Araya hata girerse
     koleksiyon ürünsüz kalıyordu (veri kaybı); yeni koleksiyonda satır oluşup ürünler
     eklenemezse yarım kayıt kalıyordu.
   - Dergi yazısı kaydı da ayrı isteklerle yapılıyordu: yazı satırı, silinen bloklar,
     blok upsert'i, çeviriler. Yayındaki bir yazıda "bloklar silindi ama yenileri
     yazılamadı" ara durumu oluşabiliyordu.

2. Değişiklik
   - public.save_collection(...): koleksiyon satırı + ürün bağlantıları TEK işlemde.
   - public.save_article_content(...): yazı satırı + silinen bloklar + blok upsert +
     (varsa) blok çevirileri TEK işlemde.
   - İki fonksiyon da SECURITY INVOKER'dır: RLS aynen uygulanır. Ek olarak is_admin()
     kontrolü yapılır. anon rolünün çalıştırma yetkisi yoktur.
   - Tek fonksiyon çağrısı tek işlemdir; herhangi bir adım hata verirse tüm kayıt geri alınır.

3. Dağıtım sırası
   Bu migration ADDİTİF'tir (yalnızca yeni fonksiyon ekler); eski arayüz çalışmaya devam eder.
   Yeni yönetim paneli kodu yayınlanmadan ÖNCE uygulanmalıdır.

4. Geri alma
   DROP FUNCTION IF EXISTS public.save_collection(uuid, boolean, text, text, text, text, boolean, uuid[]);
   DROP FUNCTION IF EXISTS public.save_article_content(uuid, text, text, text, text, text, text, jsonb, uuid[], text, jsonb);
*/

CREATE OR REPLACE FUNCTION public.save_collection(
  p_id uuid,
  p_create boolean,
  p_title text,
  p_slug text,
  p_description text,
  p_cover_image_url text,
  p_is_published boolean,
  p_product_ids uuid[]
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Yönetici yetkisi gerekli.' USING ERRCODE = '42501';
  END IF;
  IF p_id IS NULL THEN
    RAISE EXCEPTION 'Koleksiyon kimliği gerekli.' USING ERRCODE = '22023';
  END IF;

  IF p_create THEN
    INSERT INTO public.collections (id, title, slug, description, cover_image_url, is_published)
    VALUES (p_id, p_title, p_slug, p_description, p_cover_image_url, p_is_published);
  ELSE
    UPDATE public.collections
       SET title = p_title,
           slug = p_slug,
           description = p_description,
           cover_image_url = p_cover_image_url,
           is_published = p_is_published
     WHERE id = p_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Koleksiyon bulunamadı veya güncellenemedi.' USING ERRCODE = 'P0002';
    END IF;
  END IF;

  DELETE FROM public.collection_products WHERE collection_id = p_id;

  -- Tekrarlayan ürünler tek kayda indirilir; sıra ilk görülme sırasına göre 0'dan başlar.
  INSERT INTO public.collection_products (collection_id, product_id, sort_order)
  SELECT p_id, x.pid, (row_number() OVER (ORDER BY x.first_pos) - 1)::integer
  FROM (
    SELECT t.pid, min(t.pos) AS first_pos
    FROM unnest(COALESCE(p_product_ids, ARRAY[]::uuid[])) WITH ORDINALITY AS t(pid, pos)
    WHERE t.pid IS NOT NULL
    GROUP BY t.pid
  ) x;

  RETURN p_id;
END;
$$;

REVOKE ALL ON FUNCTION public.save_collection(uuid, boolean, text, text, text, text, boolean, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_collection(uuid, boolean, text, text, text, text, boolean, uuid[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.save_article_content(
  p_article_id uuid,
  p_title text,
  p_slug text,
  p_excerpt text,
  p_cover_image_url text,
  p_article_category text,
  p_status text,
  p_blocks jsonb,
  p_removed uuid[],
  p_locale text,
  p_translations jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Yönetici yetkisi gerekli.' USING ERRCODE = '42501';
  END IF;

  UPDATE public.articles
     SET title = p_title,
         slug = p_slug,
         excerpt = p_excerpt,
         cover_image_url = p_cover_image_url,
         article_category = p_article_category,
         status = p_status,
         published_at = CASE WHEN p_status = 'published' THEN now() ELSE NULL END
   WHERE id = p_article_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Yazı bulunamadı veya güncellenemedi.' USING ERRCODE = 'P0002';
  END IF;

  -- Başka bir yazıya ait blok kimliği üzerine yazılamaz.
  IF EXISTS (
    SELECT 1
    FROM jsonb_array_elements(COALESCE(p_blocks, '[]'::jsonb)) AS j(val)
    JOIN public.article_blocks ab ON ab.id = (j.val ->> 'id')::uuid
    WHERE ab.article_id <> p_article_id
  ) THEN
    RAISE EXCEPTION 'Blok kimliği başka bir yazıya ait.' USING ERRCODE = '22023';
  END IF;

  IF COALESCE(array_length(p_removed, 1), 0) > 0 THEN
    DELETE FROM public.article_blocks
     WHERE article_id = p_article_id AND id = ANY (p_removed);
  END IF;

  INSERT INTO public.article_blocks (id, article_id, block_type, content, image_url, product_id, sort_order)
  SELECT (b.val ->> 'id')::uuid,
         p_article_id,
         b.val ->> 'block_type',
         b.val ->> 'content',
         b.val ->> 'image_url',
         NULLIF(b.val ->> 'product_id', '')::uuid,
         (b.ord - 1)::integer
  FROM jsonb_array_elements(COALESCE(p_blocks, '[]'::jsonb)) WITH ORDINALITY AS b(val, ord)
  ON CONFLICT (id) DO UPDATE
    SET block_type = EXCLUDED.block_type,
        content = EXCLUDED.content,
        image_url = EXCLUDED.image_url,
        product_id = EXCLUDED.product_id,
        sort_order = EXCLUDED.sort_order;

  -- Çeviriler: İngilizce metin bloğun kendisinde tutulur; diğer diller çeviri tablosunda.
  IF p_locale IS NOT NULL AND p_locale <> 'en' THEN
    INSERT INTO public.article_block_translations (block_id, locale, content)
    SELECT (t.val ->> 'block_id')::uuid, p_locale, btrim(t.val ->> 'content')
    FROM jsonb_array_elements(COALESCE(p_translations, '[]'::jsonb)) AS t(val)
    WHERE NULLIF(btrim(t.val ->> 'content'), '') IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM public.article_blocks ab
        WHERE ab.id = (t.val ->> 'block_id')::uuid AND ab.article_id = p_article_id
      )
    ON CONFLICT (block_id, locale) DO UPDATE SET content = EXCLUDED.content;

    DELETE FROM public.article_block_translations tr
    USING (
      SELECT (t.val ->> 'block_id')::uuid AS bid
      FROM jsonb_array_elements(COALESCE(p_translations, '[]'::jsonb)) AS t(val)
      WHERE NULLIF(btrim(t.val ->> 'content'), '') IS NULL
    ) d
    WHERE tr.block_id = d.bid AND tr.locale = p_locale;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.save_article_content(uuid, text, text, text, text, text, text, jsonb, uuid[], text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_article_content(uuid, text, text, text, text, text, text, jsonb, uuid[], text, jsonb) TO authenticated;
