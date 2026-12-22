# SYMERIA v3 — Proje Durumu

## Güncel durum (2026-12-20, yayın hazırlığı)
- Düzeltildi: `tsconfig.json` `tests/` klasörünü dahil ediyordu (`edge_logic_test.ts` Deno kodu); bu yüzden `next build` tip denetiminde düşüyordu. Artık hariç tutuluyor.
- Eski "TypeScript: hatasız" notu, teslim edilen ağaç için yanlıştı; yukarıdaki düzeltmeyle hatasız.
- Doğrulananlar: typecheck, lint, production build (yerel font değiştirmesiyle), smoke 51/51, RLS, Faz 1 staging 26/26, mantık testleri, Deno edge testi, üç Edge Function `deno check`.
- Ayrıntılar ve kalan manuel işler: `YAYIN_RAPORU.md`.

## Bu sürümde tamamlananlar
- Next.js 15.5.31 + React 19.1 (önceki 13.5.11). Next çekirdeğindeki kritik açıklar kapatıldı; `npm audit`: 0 kritik, 1 yüksek (Next'in içine gömülü `postcss`, düzeltmesi Next 16 gerektiriyor), 8 orta.
- Kullanılmayan 35 shadcn bileşeni ve 25'ten fazla bağımlılık kaldırıldı.
- Dinamik sayfa parametreleri (`params`) Next 15'in Promise yapısına uyarlandı.
- Yasal sayfalar: gizlilik, kullanım koşulları, çerez, affiliate açıklaması, iletişim (EN ve TR; diğer dillerde İngilizce yedek metin).
- Ayarlar: yasal ad/adres, ana sayfa görseli, SEO açıklaması.
- Mağazalar: düzenleme ve ek alan adları (`extra_domains`).
- Vitrin: "daha fazla göster" (24'er), hreflang'li sitemap, ISR önbelleği (5 dk).
- Lint derleme sırasında zorunlu (hata varsa derleme durur).

## Doğrulananlar
- TypeScript: hatasız. Lint: hatasız (1 uyarı).
- Production build (gerçek PostgREST verisiyle): başarılı.
- `tests/site_smoke.sh`: 51/51 kontrol geçti (vitrin, 4 dilde çeviri, fiyat biçimi, JSON-LD, /go yönlendirmesi ve tıklama kaydı, yasal sayfalar, sitemap, robots, yönetim girişi).
- `tests/rls_v2.sql`: 15 senaryo; API düzeyinde yetki kontrolleri (ziyaretçi yazamaz, normal kullanıcı yazamaz, yönetici yazar ve okur).
- Affiliate kontrol mantığı birim testleri: IP sınıflandırması 19/19.

## Doğrulanmayan (dürüstçe)
- Tarayıcıda yönetim paneli akışları (ürün formu, görsel yükleme, yayın butonları) ekranda çalıştırılmadı; kod, tip denetimi ve API düzeyinde doğrulandı.
- Canlı Supabase, gerçek Auth token'ları, dağıtılmış Edge Functions.
- Gerçek affiliate bağlantılarıyla kontrol (mağazalar ve ağlar farklı davranır).
- Google Fonts (sandbox'ta indirilemedi; Netlify'da normalde sorun olmaz).

## Açık kalan işler
1. **Yasal metinlerin hukuki incelemesi (zorunlu).** Metinler taslaktır; şirket adı, adres ve e-posta Yönetim > Site ve SEO Ayarları'ndan girilmelidir.
2. **Arayüz çevirilerinin ana dil kontrolü.** 10 dildeki arayüz metinleri hazırlandı; yerel bir uzmanla gözden geçirilmeli.
3. **Ürün içerikleri**: çeviriler her ürün için elle girilmeli (otomatik çeviri yok).
4. **Next 16 geçişi** (gömülü `postcss` açığı için; isteğe bağlı, orta öncelik).
5. **Sayfalama**: vitrin en fazla 300 ürün yüklüyor; 300'ü aşınca sunucu tarafı sayfalama gerekir.
6. **Medya kütüphanesi salt okunur**; dergi kapak görseli URL ile giriliyor.
7. **Affiliate kontrolü** bağlantıya bir GET isteği gönderir; bazı ağlarda tıklama olarak sayılabilir. Program şartlarınızı kontrol edin.
8. **Alt kategori adları** çevrilmiyor (vitrin alt kategori göstermiyor, bu yüzden şu an sorun değil).
9. **ESLint uyarısı**: `components/admin/translation-editor.tsx` içinde bir `useEffect` bağımlılık uyarısı — işlevi etkilemiyor.
10. **Tarayıcı E2E testleri** yok; `tests/README.md` içinde öneri var.
