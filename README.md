# Testler

Bu klasör, yayın öncesi doğrulamaların tekrarlanabilir halidir. `tests/` TypeScript projesinin dışındadır
(`tsconfig.json` içinde hariç tutulur); Next.js derlemesi bu dosyaları kontrol etmez.

| Dosya | Ne doğrular | Nasıl çalışır |
|---|---|---|
| `phase1_logic_test.ts` | Silme etkisi özeti, koleksiyon/dergi RPC parametreleri (veritabanı gerektirmez) | `npx --yes tsx tests/phase1_logic_test.ts` — 21 test |
| `edge_logic_test.ts` | Affiliate kontrol mantığı: IPv4/IPv6 özel adres tespiti, eşleşme puanı, JSON-LD çıkarımı | `deno run tests/edge_logic_test.ts` (Deno gerekir) |
| `phase1_staging.sql` | Faz 1 veritabanı davranışları (görsel sırası, silme, anonim sütun yetkisi, atomik kayıt) | `psql -v ON_ERROR_STOP=1 -f tests/phase1_staging.sql` — yalnızca staging; betik ROLLBACK ile biter, 26 PASS bekleniyor |
| `rls_v2.sql` | Supabase RLS politikaları (yönetici, normal kullanıcı, ziyaretçi, servis rolü) | Tüm migration'lar uygulanmış **temiz** bir veritabanında `psql -f tests/rls_v2.sql`. Betik işlem içinde değildir; tekrar çalıştırmadan önce veritabanını sıfırlayın |
| `seed_demo.sql` | Demo katalog (5 yayında ürün, 1 taslak, çeviriler, koleksiyon, dergi) | Yalnızca geliştirme/staging. **Üretimde çalıştırmayın** |
| `site_smoke.sh` | Vitrin, dil, SEO, `/go` yönlendirmesi ve tıklama kaydı, yasal sayfalar, sitemap, robots, yönetim girişi (51 kontrol) | Önce `npx next start -p 3125` ile uygulamayı başlatın, sonra `bash tests/site_smoke.sh`. Demo tohum verisi gerektirir; **canlıda çalıştırmayın** |

## Notlar

- Tarayıcıda uçtan uca (E2E) test paketi bu sürümde yoktur. Yönetim panelindeki tıklama akışları için
  Playwright eklenmesi önerilir; bu yayın için zorunlu değildir.
- Mobil ve masaüstü görünümü yalnızca HTML düzeyinde (viewport etiketi) doğrulanmıştır; gerçek cihazlarda
  görsel kontrol yapılmalıdır.
