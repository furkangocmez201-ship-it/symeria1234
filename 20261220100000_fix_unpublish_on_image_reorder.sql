/*
# Faz 1 / Düzeltme 1: Görsel sırası değişince ürün yayından düşmesin

1. Sorun
   20261219140000 içindeki trg_unpublish_product_on_image_change, product_images
   üzerindeki HER güncellemede çalışıyordu. Yönetici bir ürünün fotoğraflarını
   yalnızca yeniden sıraladığında (sort_order güncellemesi) yayındaki ürün
   sessizce 'in_review' durumuna düşüyordu.

2. Değişiklik
   - Tetikleyici ikiye ayrılır:
     * INSERT / DELETE: eskisi gibi (görsel eklenir veya silinirse ürün incelemeye alınır).
     * UPDATE: yalnızca url, storage_path veya product_id GERÇEKTEN değiştiğinde.
       sort_order güncellemesi artık ürünün durumuna dokunmaz.
   - Fonksiyon, product_id değişirse hem eski hem yeni ürünü ele alır.

3. Güvenlik / uyumluluk
   - Fonksiyon SECURITY DEFINER ve search_path sabit kalır (öncekiyle aynı).
   - Yeni tablo yok, veri değişmez. Eski migration dosyalarına dokunulmaz.

4. Geri alma (rollback)
   DROP TRIGGER IF EXISTS trg_unpublish_product_on_image_update ON public.product_images;
   DROP TRIGGER IF EXISTS trg_unpublish_product_on_image_change ON public.product_images;
   CREATE TRIGGER trg_unpublish_product_on_image_change
     AFTER INSERT OR UPDATE OR DELETE ON public.product_images
     FOR EACH ROW EXECUTE FUNCTION public.unpublish_product_on_image_change();
   (fonksiyonun eski gövdesi 20261219140000 dosyasındadır)
*/

CREATE OR REPLACE FUNCTION public.unpublish_product_on_image_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  affected uuid[];
BEGIN
  IF TG_OP = 'INSERT' THEN
    affected := ARRAY[NEW.product_id];
  ELSIF TG_OP = 'DELETE' THEN
    affected := ARRAY[OLD.product_id];
  ELSE
    affected := ARRAY[OLD.product_id, NEW.product_id];
  END IF;

  UPDATE public.products
     SET status = 'in_review',
         published_at = NULL
   WHERE id = ANY (affected)
     AND status = 'published';

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_unpublish_product_on_image_change ON public.product_images;
DROP TRIGGER IF EXISTS trg_unpublish_product_on_image_update ON public.product_images;

-- Görsel eklenir veya silinirse: eskisi gibi incelemeye al.
CREATE TRIGGER trg_unpublish_product_on_image_change
AFTER INSERT OR DELETE ON public.product_images
FOR EACH ROW EXECUTE FUNCTION public.unpublish_product_on_image_change();

-- Görsel güncellenirse: yalnızca içerik/sahiplik değiştiyse (sıralama değil).
CREATE TRIGGER trg_unpublish_product_on_image_update
AFTER UPDATE ON public.product_images
FOR EACH ROW
WHEN (
  OLD.url IS DISTINCT FROM NEW.url
  OR OLD.storage_path IS DISTINCT FROM NEW.storage_path
  OR OLD.product_id IS DISTINCT FROM NEW.product_id
)
EXECUTE FUNCTION public.unpublish_product_on_image_change();
