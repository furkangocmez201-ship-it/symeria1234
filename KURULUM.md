# SYMERIA v3.1 — Kurulum ve Yayın Rehberi

Bu sürüm mevcut Next.js 15.5 + React 19 + TypeScript + Tailwind + Supabase altyapısı üzerindedir.
Node.js 20 gerekir (`netlify.toml` bunu ayarlar).

**Önemli:** Aşağıdaki sırayı izleyin. Veritabanı değişikliklerini önce **staging** Supabase projesinde deneyin.
Canlı veritabanında yalnızca açık onayla işlem yapın.

## 1. Veritabanı migration'ları

Migration dosyalarını **tarih sırasıyla** uygulayın (SQL Editor veya `supabase db push`). Toplam 10 dosya:

1. `20261219121658_create_catalog_core_tables.sql`
2. `20261219121711_setup_product_images_storage.sql`
3. `20261219121727_revoke_anon_write_privileges.sql`
4. `20261219123347_harden_admin_rls_and_publish_rules.sql`
5. `20261219124859_extend_product_status_values.sql`
6. `20261219140000_enforce_manual_affiliate_approval.sql`
7. `20261219150000_v2_admin_read_i18n_clicks.sql`
8. `20261220100000_fix_unpublish_on_image_reorder.sql` — Faz 1 (eklemeli)
9. `20261220100100_atomic_collection_and_article_saves.sql` — Faz 1 (eklemeli)
10. `20261220100200_lock_affiliate_url_from_anon.sql` — Faz 1 (**en son**; eski kodla uyumsuzdur)

Yeni (boş) bir Supabase projesinde 10 dosya `npx supabase db push` ile tek seferde ve sırayla uygulanır; aşağıdaki canlı sıra yalnızca içinde canlı veri bulunan bir projede geçerlidir. Adım adım yol için `ADIM_ADIM_YAYIN.md` dosyasına bakın.

Canlıda hangilerinin uygulandığını Supabase CLI ile uygulandıysa `supabase_migrations.schema_migrations`
tablosundan, değilse SQL Editor'den kontrol edin. Zaten uygulanmış olanları atlayın. Her migration dosyasının
başındaki yorumda geri alma komutları yazılıdır.

## 2. Yönetici hesabı

1. Supabase Auth'ta kullanıcıyı oluşturun (e-posta + şifre).
2. SQL Editor'da yönetici rolünü atayın:

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
where email = 'sizin@eposta.com';
```

Yönetici rolü `app_metadata` içinde tutulur; kullanıcılar bunu kendileri değiştiremez.
Herkese açık kayıt (sign-up) açıksa Supabase Auth ayarlarından kapatmanız önerilir.

## 3. Edge Functions

```bash
npx supabase functions deploy admin-products
npx supabase functions deploy admin-review
npx supabase functions deploy check-affiliate-link
npx supabase secrets set APP_ORIGIN=https://YONETIM-PANELI-ADRESI
```

`APP_ORIGIN` ayarlanmazsa yönetim panelinden yapılan çağrılar tarayıcı tarafından engellenir.

## 4. Netlify ortam değişkenleri

| Değişken | Açıklama |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase proje adresi |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anonim anahtarı |
| `NEXT_PUBLIC_SITE_URL` | Canlı site adresi (sitemap, hreflang, canonical için) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Zorunlu.** Yalnızca sunucu; `NEXT_PUBLIC_` öneki OLMAMALI. `/go` affiliate yönlendirmesi ve tıklama kaydı bu anahtarla çalışır; tanımlı değilse affiliate bağlantıları çalışmaz. |

Build komutu `npx next build` olarak `netlify.toml` içinde tanımlıdır.

## 5. Canlıya alma sırası

1. **Staging:** migration 1–10'u uygulayın; ardından `tests/phase1_staging.sql` (26 PASS bekleniyor) ve `tests/rls_v2.sql` çalıştırın.
2. **Netlify:** `SUPABASE_SERVICE_ROLE_KEY` dahil ortam değişkenlerini tanımlayın.
3. **Canlı veritabanı:** migration 8 ve 9'u uygulayın (eklemeli; eski kodla çalışır).
4. **Canlı kod:** yeni sürümü Netlify'a yayınlayın; build logunda hata olmadığını kontrol edin.
5. **Doğrulama:** `/go/<yayındaki-ürün-slug>` adresi affiliate sitesine yönlendirmeli; ürün sayfası ve bir koleksiyon/dergi kaydı çalışmalı.
6. **Canlı veritabanı:** migration 10'u **en son** uygulayın.
7. **Doğrulama:** anonim REST isteğiyle `products?select=affiliate_url` 401/403 dönmeli; vitrin çalışmaya devam etmeli.

## 6. Yayın öncesi içerik kontrolü

- **Yasal metinler:** `/tr/yasal/*` ve `/en/yasal/*` taslaktır. Şirket adı, adres ve e-posta Yönetim > Site ve SEO Ayarları'ndan girilmeli; metinler bir hukuk danışmanınca gözden geçirilmelidir (özellikle KVKK ve kişisel veri aktarımı bölümleri).
- **Kategoriler:** Kullanılacak her kategori için İngilizce çeviri girin. Çevirisi olmayan kategori, İngilizce sayfada temel (Türkçe) adıyla görünür (örn. "Giyim").
- **Mağazalar:** Alan adlarını doğru girin. Affiliate yönlendirmesi bu alan adına gelmelidir. Ek alan adı gerekiyorsa `extra_domains` alanını kullanın.
- **Ürünler:** Affiliate bağlantısını girip kaydedin → "Bağlantıyı kontrol et" → sonucu inceleyin → "Kontrolü onayla" → "Ürünü yayınla". Her mağazadan en az birkaç gerçek bağlantıyı kontrol edin.
- **Çeviriler:** Arayüz çevirileri ve ürün çevirileri ana dil kontrolünden geçmelidir. Ürün çevirileri otomatik değildir.
- **Görsel hakları:** Mağaza fotoğraflarının kullanım hakkını kontrol edin; kendi çekimlerinizi tercih edin.
- **Affiliate programları:** Her ağın şartlarını ve tıklama/kontrol kurallarını inceleyin.

## 7. Yerel kontroller

```bash
npm ci
npm run typecheck
npm run lint
npm run build      # Google Fonts erişimi gerektirir
```

Testlerin çalıştırılması için `tests/README.md` dosyasına bakın. `tests/` klasörü TypeScript projesinin dışındadır
(Deno ve SQL dosyaları içerir); bu nedenle derleme bu klasöre takılmaz.

## 8. Geri alma

Her migration'ın geri alma komutu başlık yorumundadır. Uygulama için bir önceki Netlify yayınına dönülebilir.
Migration 10 geri alınırsa eski `/go` ve ürün sayfası kodu da geri alınmalıdır.
