# SYMERIA — Faz 1 notları (kontrollü düzeltmeler)

Kapsam: yalnızca aşağıdaki 4 düzeltme. Çalışan özellikler korunmuştur; eski migration dosyalarına dokunulmamıştır.

## Yapılan değişiklikler

| # | Düzeltme | Dosyalar |
|---|---|---|
| 1 | Görsel sırası değişince ürün yayından düşmesin | YENİ `supabase/migrations/20261220100000_fix_unpublish_on_image_reorder.sql` |
| 2 | Mağaza / kategori / alt kategori / marka silmeden önce etkilenen ürünleri göster ve onay iste | YENİ `lib/admin/delete-impact.ts`, YENİ `components/admin/delete-impact-dialog.tsx`; DEĞİŞTİ `app/(admin)/admin/(panel)/magazalar/page.tsx`, `markalar/page.tsx`, `kategoriler/page.tsx` |
| 3 | `affiliate_url` anonim okunamasın; `/go` ve tıklama takibi çalışsın | YENİ `supabase/migrations/20261220100200_lock_affiliate_url_from_anon.sql`, YENİ `lib/supabase/service.ts`; DEĞİŞTİ `app/(site)/go/[slug]/route.ts`, `lib/data/storefront.ts` |
| 4 | Koleksiyon ve dergi kayıtları tek veritabanı işleminde | YENİ `supabase/migrations/20261220100100_atomic_collection_and_article_saves.sql`, YENİ `lib/admin/save-payloads.ts`; DEĞİŞTİ `components/admin/collection-editor.tsx`, `components/admin/article-editor.tsx` |
| — | Testler | YENİ `tests/phase1_logic_test.ts`, YENİ `tests/phase1_staging.sql` |

## DAĞITIM SIRASI (önemli — canlıda yalnızca açık onayla)

Önce STAGING'de, sonra (onayla) canlıda, aynı sırayla:

1. Netlify'da `SUPABASE_SERVICE_ROLE_KEY` tanımlı olduğunu doğrula (artık `/go` için ZORUNLU).
2. Migration `20261220100000` ve `20261220100100` uygula (eklemeli; eski arayüzü bozmaz).
3. Yeni uygulama kodunu yayınla (yönetim paneli yeni RPC'leri kullanır; `/go` servis anahtarıyla okur).
4. `/go/<yayındaki-ürün-slug>` ve ürün sayfasının çalıştığını, bir koleksiyon/dergi kaydının çalıştığını doğrula.
5. EN SON migration `20261220100200` uygula (eski kodla uyumsuzdur: anon artık `affiliate_url` seçemez).
6. `tests/phase1_staging.sql` betiğini staging'de çalıştır (tüm satırlar PASS olmalı).

Sıra bozulursa: 5. adım 3'ten önce yapılırsa ürün sayfaları ve `/go` hata verir; 3. adım 2'den önce yapılırsa koleksiyon/dergi kaydı hata verir. Geri alma komutları her migration'ın başlık yorumundadır.

## Bilinen kısıtlar / gözlemler (bu fazda DÜZELTİLMEDİ)

- Yayındaki bir üründe görsel **eklemek veya silmek** hâlâ ürünü incelemeye alır (yalnızca sıralama değişikliği düzeltildi). Bu, mevcut güvenlik kuralıdır.
- Dergi kaydında `published_at`, yayında her kaydedişte yenilenir (eski davranış aynen korundu).
- Supabase Auth'ta herkese açık kayıt (sign-up) açıksa kapatılması önerilir; bu fazda hiçbir Supabase ayarı değiştirilmedi.
- `product_is_public()` yardımcı fonksiyonu RLS içinde satır başına çalışır; katalog büyürse (binlerce ürün) performans gözden geçirilmelidir.
- `anon` artık `products` için yalnızca listelenen sütunları okuyabilir; ileride vitrinde yeni bir ürün sütunu gösterilecekse `GRANT SELECT (sütun) ON products TO anon` gerekir.

## Sonraya bırakılan öneriler (SIRADAKİ GELİŞTİRME LİSTESİ — şimdilik UYGULANMADI)

5. Eski `trg_enforce_affiliate_publish` temizliği, temel indeksler, `updated_at` trigger'ı.
6. `app/not-found.tsx`, `app/error.tsx`, favicon ve varsayılan OG görseli (`public/`).
7. `KURULUM.md` başlığı (v2→v3) ve `.gitignore` içinde `.env*` kuralı.
(Faz 2 ve sonrası: kullanıcı onayı olmadan başlanmaz.)
