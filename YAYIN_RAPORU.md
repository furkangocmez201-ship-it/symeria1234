# SYMERIA — Yayın Raporu (v3.1)

Tarih: 2026-12-20
Kaynak: `symeria-v3-faz1.zip`. `faz1.patch` bu sürümde zaten uygulanmış durumdaydı.

## 1. Sonuç

Teknik olarak yayına hazır. Build, tip denetimi, veritabanı testleri, REST üzerinden uçtan uca smoke testi
ve güvenlik kontrolleri geçti. Canlıya çıkmak için size ait işler kaldı (Bölüm 4).

## 2. Bu sürümde değişenler

Uygulama kodu, migration dosyaları, Edge Function'lar ve bileşenler yüklenen sürümle aynıdır. Değişenler:

- `tsconfig.json`: `tests/` klasörü TypeScript projesinden hariç tutuldu. Deno'ya özgü `edge_logic_test.ts`
  tip denetiminde hata veriyor ve `next build` yayını engelliyordu.
- `tests/site_smoke.sh`: Türkçe sayfada kategori adı beklentisi, belgelenen İngilizce yedek politikasına
  (istenen dil → İngilizce → temel ad) hizalandı. Tohum verisinde İngilizce çeviriler mevcut.
- `tests/README.md`: her testin çalıştırma komutu, sınırları ve hangi ortamda çalışacağı.
- `tests/phase1_staging.sql`: yalnızca yorum satırları (doğrulama geçmişi düzeltildi).
- `KURULUM.md`: 10 migration'ın tam sırası, canlıya alma adımları ve geri alma notları (önceki sürüm yalnızca 7'sini listeliyordu).
- `DEVAM_NOTLARI.md`: güncel durum (önceki "TypeScript hatasız" notu yanlıştı).
- `FAZ1_SONUC_RAPORU.md`: güncelleme notu eklendi (SQL doğrulaması artık yapıldı).
- `.gitignore`: Supabase CLI yerel durum dosyası eklendi.
- `YAYIN_RAPORU.md`: bu dosya.

Pakete alınmayanlar: `node_modules`, `.next`, `tsconfig.tsbuildinfo` (derleme artefaktı),
`supabase/functions-deploy-state.json` (yerel CLI durumu; proje kimliği içeriyordu) ve `faz1.patch`
(zaten uygulanmış).

## 3. Doğrulama sonuçları

| Kontrol | Sonuç |
|---|---|
| Temiz kurulum (`npm ci`) | Başarılı |
| Tip denetimi (`tsc --noEmit`) | 0 hata |
| Lint | Hata yok; önceden var olan 1 uyarı (`translation-editor.tsx`, işlevi etkilemiyor) |
| Üretim build'i | Başarılı, 98 statik sayfa gerçek REST verisiyle üretildi |
| Veritabanı migration'ları | 10 dosya sırayla hatasız uygulandı |
| `phase1_staging.sql` | 26/26 PASS (temiz veritabanında) |
| `rls_v2.sql` | Beklenen 6 ret hatası dahil tüm senaryolar beklenen sonucu verdi |
| Faz 1 öncesi şema (kırmızı kontrol) | Görsel sıralaması ürünü yayından düşürüyordu; anonim kullanıcı `affiliate_url` okuyabiliyordu. Faz 1 sonrası ikisi de düzeldi |
| `phase1_logic_test.ts` | 21/21 |
| `edge_logic_test.ts` (tsx ve Deno) | 19/19 IP testi ve diğer çıktılar doğru |
| Edge Function'lar (`deno check`) | 3/3 |
| `site_smoke.sh` (`next start` + REST) | 51/51 |
| Affiliate adresi sızıntısı | 0 (ana sayfa, TR ana sayfa, ürün sayfaları, koleksiyon, dergi, sitemap, robots) |
| `/go` yönlendirmesi | Yayındaki ürün affiliate adresine 302; taslak ürün ana sayfaya; tıklama kaydı yazılıyor |
| Mobil uyumluluk | Viewport etiketi mevcut (yalnızca HTML düzeyinde; görsel test yapılmadı) |
| `npm audit` (üretim bağımlılıkları) | 0 kritik, 1 yüksek (postcss; düzeltmesi Next 16 gerektiriyor), 8 orta |

Doğrulama, Supabase'in kendisinde değil, PostgreSQL 16 ve PostgREST 12.2.8 ile kurulan yerel bir
ortamda yapıldı. Bu ortam Supabase'in rol, varsayılan yetki ve `auth.jwt()` davranışını taklit eder.

## 4. Sizin yapacaklarınız (yayın öncesi)

Bu bölümün adım adım, hesaplara bağlı hali `ADIM_ADIM_YAYIN.md` dosyasındadır.

1. **Staging:** Migration 1–10'u uygulayın, `tests/phase1_staging.sql` (26 PASS) ve temiz bir veritabanında
   `tests/rls_v2.sql` çalıştırın.
2. **Netlify:** Ortam değişkenlerini tanımlayın. `SUPABASE_SERVICE_ROLE_KEY` zorunludur; yoksa affiliate
   bağlantıları çalışmaz. İlk build logunda Next.js çalışma zamanı uyarılarını kontrol edin.
3. **Canlı veritabanı:** Önce migration 8 ve 9'u uygulayın, yeni kodu yayınlayın, `/go` ve ürün sayfasını
   doğrulayın, sonra **en son** migration 10'u uygulayın. Ayrıntılar `KURULUM.md` §5'tedir.
4. **Yasal metinler:** Şirket adı, adres ve e-postayı Yönetim > Site ve SEO Ayarları'ndan girin; metinleri
   hukuk danışmanına inceletin (özellikle KVKK bölümü).
5. **Kategori çevirileri:** Her kullanılan kategoriye İngilizce çeviri girin. Çevirisi olmayan kategori
   (örneğin mevcut veride "Giyim") İngilizce sayfada Türkçe görünür.
6. **Affiliate kontrolü:** Her mağazadan birkaç gerçek bağlantıyı "Bağlantıyı kontrol et" ile test edin;
   program şartlarını kontrol edin.
7. **Çeviriler:** Arayüz metinlerini ve ürün çevirilerini ana dil kontrolünden geçirin.
8. **Supabase Auth:** Herkese açık kaydı kapatmanız önerilir.
9. **Cihaz kontrolü:** Gerçek telefon ve masaüstünde görsel kontrol yapın.

## 5. Bilinen sınırlar

- Yayındaki bir ürüne görsel **eklemek veya silmek** ürünü hâlâ incelemeye alır. Yalnızca sıralama değişikliği
  düzeltildi.
- Dergi yazısında `published_at`, her kaydedişte yenilenir (eski davranış korundu).
- `product_is_public()` RLS içinde satır başına çalışır; katalog büyürse performans gözden geçirilmelidir.
- Vitrin en fazla 300 ürün yükler; sayfalama yoktur.
- Affiliate kontrolü bağlantıya bir GET isteği gönderir; bazı ağlarda bu tıklama olarak sayılabilir.
- Tarayıcı üzerinden uçtan uca test yoktur.
- Supabase Auth JWT üretimi, Storage API, Edge Function çalışma zamanı ve Netlify canlı ortamı test edilmedi.
- Google Fonts ile build sandbox'ta yapılamadı; font yükleyicisi yerel dosyalarla doğrulandı. Teslim edilen
  kodda Google Fonts kalmıştır.

## 6. Geri alma

Her migration dosyasının başlık yorumunda geri alma komutları vardır. Uygulama için bir önceki Netlify
yayınına dönülebilir. Migration 10 geri alınırsa eski `/go` ve ürün sayfası kodu da geri alınmalıdır.
