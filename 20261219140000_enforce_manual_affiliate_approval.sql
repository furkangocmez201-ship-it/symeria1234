-- SYMERIA: yayın için güncel affiliate kontrolü + açık yönetici onayı zorunlu.
-- Mevcut tablolara/kayıtlara dokunmaz; yalnızca yayın kuralını sıkılaştırır.

CREATE OR REPLACE FUNCTION public.enforce_publish_requirements()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  image_count integer;
  latest_check record;
BEGIN
  -- Yayındaki ürünün kimliği veya affiliate hedefi değişirse yeniden incelemeye al.
  IF TG_OP = 'UPDATE' AND OLD.status = 'published' AND (
    NEW.affiliate_url IS DISTINCT FROM OLD.affiliate_url OR
    NEW.product_url IS DISTINCT FROM OLD.product_url OR
    NEW.store_id IS DISTINCT FROM OLD.store_id OR
    NEW.category_id IS DISTINCT FROM OLD.category_id OR
    NEW.name IS DISTINCT FROM OLD.name
  ) THEN
    NEW.status := 'in_review';
    NEW.published_at := NULL;
  END IF;

  IF NEW.status = 'published' THEN
    IF NEW.affiliate_url IS NULL OR btrim(NEW.affiliate_url) = '' THEN
      RAISE EXCEPTION 'Affiliate URL olmadan ürün yayınlanamaz';
    END IF;
    IF NEW.name IS NULL OR btrim(NEW.name) = '' THEN
      RAISE EXCEPTION 'Ürün adı zorunludur';
    END IF;
    IF NEW.category_id IS NULL OR NEW.store_id IS NULL THEN
      RAISE EXCEPTION 'Kategori ve mağaza seçilmelidir';
    END IF;

    SELECT count(*) INTO image_count FROM public.product_images WHERE product_id = NEW.id;
    IF image_count = 0 THEN
      RAISE EXCEPTION 'En az bir ürün görseli gereklidir';
    END IF;

    SELECT * INTO latest_check
      FROM public.affiliate_link_checks
      WHERE product_id = NEW.id
      ORDER BY checked_at DESC
      LIMIT 1;

    IF latest_check IS NULL THEN
      RAISE EXCEPTION 'Yayın öncesinde affiliate bağlantısı kontrol edilmelidir';
    END IF;
    IF latest_check.checked_url IS DISTINCT FROM NEW.affiliate_url THEN
      RAISE EXCEPTION 'Affiliate bağlantısı son kontrolden sonra değişmiş; yeniden kontrol edin';
    END IF;
    IF latest_check.link_status <> 'accessible' THEN
      RAISE EXCEPTION 'Affiliate bağlantısı erişilebilir olarak doğrulanmalıdır';
    END IF;
    IF latest_check.match_status = 'mismatch' THEN
      RAISE EXCEPTION 'Ürün ve hedef sayfa eşleşmesi uyuşmuyor';
    END IF;
    IF latest_check.admin_review_status <> 'approved' THEN
      RAISE EXCEPTION 'Affiliate kontrolü yönetici tarafından açıkça onaylanmalıdır';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_publish_requirements ON public.products;
CREATE TRIGGER trg_enforce_publish_requirements
BEFORE INSERT OR UPDATE ON public.products
FOR EACH ROW EXECUTE FUNCTION public.enforce_publish_requirements();

-- Ürünün görseli değişirse eski görsel eşleşmesine dayanarak yayında kalmasın.
CREATE OR REPLACE FUNCTION public.unpublish_product_on_image_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  affected_product uuid;
BEGIN
  affected_product := COALESCE(NEW.product_id, OLD.product_id);
  UPDATE public.products
     SET status = CASE WHEN status = 'published' THEN 'in_review' ELSE status END,
         published_at = CASE WHEN status = 'published' THEN NULL ELSE published_at END
   WHERE id = affected_product AND status = 'published';
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_unpublish_product_on_image_change ON public.product_images;
CREATE TRIGGER trg_unpublish_product_on_image_change
AFTER INSERT OR UPDATE OR DELETE ON public.product_images
FOR EACH ROW EXECUTE FUNCTION public.unpublish_product_on_image_change();
