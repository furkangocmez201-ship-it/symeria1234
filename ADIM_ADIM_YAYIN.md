# SYMERIA — Adım Adım Yayın Rehberi

Bu rehber siteyi internete çıkarmak için yapılacak işleri sırayla anlatır. Her adımın sonunda **Kontrol** satırı var;
orada doğru gittiğinizi anlarsınız.

## Önce: kim neyi yapıyor

- **Hazırlık (tamamlandı):** Kod, veritabanı dosyaları, testler ve bu rehber hazır.
- **Sizin yapmanız gerekenler:** GitHub, Supabase ve Netlify hesaplarına giriş; proje oluşturma; gizli anahtarları
  Netlify'a girme; yönetici şifresi; gerçek ürün ve affiliate bağlantıları.
- **Güvenlik:** Şifrelerinizi ve gizli anahtarlarınızı bana, bu sohbete ya da GitHub'a yazmayın. Hepsini kendi
  bilgisayarınızda ve ilgili panelde girin.
- **Ücret:** Bu rehberdeki tüm adımlar ücretsiz planlarla yapılabilir. Alan adı satın almak (isteğe bağlı) ücretlidir;
  onayınız olmadan yapılmaz. Başlangıçta Netlify'ın verdiği ücretsiz adres (`...netlify.app`) yeterlidir.

Terminal komutları için bilgisayarınızda **Node.js 20** ve **Git** kurulu olmalıdır. Windows'ta **Git Bash** kullanın.

---

## Adım 1 — GitHub'a yükleme

1. github.com'a girin. Sağ üstte **+ → New repository** seçin.
2. Repository name: `symeria`. **Private** (özel) seçin.
   **"Add a README", ".gitignore" ve "license" seçeneklerini İŞARETLEMEYİN.** → **Create repository**.
3. Bu sohbetten `symeria-repo.bundle` dosyasını bilgisayarınıza indirin.
4. Dosyanın olduğu klasörde terminali açın ve şunları çalıştırın (`KULLANICI_ADINIZ` yerine kendi GitHub kullanıcı adınızı yazın):

```bash
git clone symeria-repo.bundle symeria
cd symeria
git remote set-url origin https://github.com/KULLANICI_ADINIZ/symeria.git
git push -u origin main
```

5. Git giriş isteyecek. Tarayıcı penceresiyle ya da bilgisayarınızda kayıtlı kimlik bilgisiyle giriş yapın.
   Şifre ya da token'ı bana göndermeyin.
6. (İsteğe bağlı) Commit'teki adı kendi adınızla değiştirmek için: `git config user.name "Adınız"`,
   `git config user.email "GitHub e-postanız"`, sonra `git commit --amend --reset-author --no-edit` ve `git push -f`.

**Kontrol:** GitHub'da `symeria` deposunu açtığınızda `app`, `lib`, `supabase`, `tests` klasörlerini ve
`KURULUM.md` dosyasını görmelisiniz.

---

## Adım 2 — Supabase projesi oluşturma

1. supabase.com'a girin ve giriş yapın (GitHub hesabınızla olabilir).
2. **New project** seçin:
   - Name: `symeria`
   - Database password: güçlü bir şifre üretin ve bir şifre yöneticisine kaydedin. Kaybederseniz veritabanına bağlanamazsınız.
   - Region: hedef kitlenize yakın bölge.
3. **Create project** deyin ve birkaç dakika bekleyin.

Ücretsiz planda proje bir süre kullanılmazsa duraklatılabilir. Düzenli kullanım için plan yükseltmek gerekebilir;
bu ücretli olduğu için onayınızı alırım.

**Kontrol:** Dashboard'da proje "Active / Healthy" görünüyor.

---

## Adım 3 — Anahtarları bulma

Supabase panelinde **Settings → API Keys** (veya **Project Settings → API**) sayfasına gidin. Üç değere ihtiyacınız var:

- **Project URL:** `https://xxxx.supabase.co` biçiminde.
- **Anon (publishable) anahtarı.**
- **service_role (secret) anahtarı.** Bu gizlidir.

Önemli: Sayfada **"Legacy API Keys"** sekmesinde `anon` ve `service_role` anahtarları varsa **bunları kullanın**.
Uygulama bu anahtar türüyle çalışacak şekilde yazıldı. Yalnızca `sb_publishable_...` ve `sb_secret_...` anahtarları
görünüyorsa, onları kullanın ama **Adım 10'daki canlı testi mutlaka çalıştırın**. Anonim vitrin okuması başarısız olursa
bana bildirin; istemci ayarını birlikte düzelteceğiz.

Bu değerleri bana, bu sohbete ya da GitHub'a yazmayın. Bir sonraki adımda yalnızca Netlify'a gireceksiniz.

**Kontrol:** Project URL, anon anahtar ve service_role/secret anahtar değerlerine sahipsiniz (kopyalamadınız, sadece sayfada gördünüz).

---

## Adım 4 — Veritabanını kurma (10 migration)

Proje klasöründe (GitHub'dan indirdiğiniz `symeria` klasörü) terminalde sırayla çalıştırın:

```bash
npx supabase login
npx supabase link --project-ref PROJE_REF
npx supabase db push
```

- `PROJE_REF`: Supabase'de **Project Settings → General → Reference ID** değeri.
- `link` komutu veritabanı şifrenizi isteyecek (Adım 2'de kaydettiğiniz).
- `db push` komutu uygulanacak migration listesini gösterir; **y** yazıp Enter'a basın.

Yeni (boş) bir projede 10 dosya tek seferde ve sırayla uygulanır. Sıra önemlidir ama `db push` bunu kendisi halleder.
Demo ürün yüklenmez; canlı veritabanına test verisi girilmez.

**Kontrol:** Supabase'de **Table Editor → categories** tablosunda 5 kategori görünüyor (Giyim, Çantalar, Ayakkabılar,
Takılar, Aksesuarlar). **products** tablosu boş olmalı.

---

## Adım 5 — Edge Functions (yönetim paneli işlemleri)

```bash
npx supabase functions deploy admin-products
npx supabase functions deploy admin-review
npx supabase functions deploy check-affiliate-link
```

**Kontrol:** Supabase'de **Edge Functions** sayfasında üç fonksiyon da görünüyor.

---

## Adım 6 — Netlify'a bağlama ve ilk yayın

1. netlify.com'a girin ve GitHub hesabınızla giriş yapın.
2. **Add new site → Import an existing project → GitHub** seçin, `symeria` deposunu işaretleyin.
   İlk kez ise Netlify GitHub erişimi isteyecek; onaylayın.
3. Build ayarları `netlify.toml` dosyasından otomatik gelir (Build command: `npx next build`, Publish: `.next`).
   Bunları değiştirmeyin.
4. **Environment variables** bölümüne şu değişkenleri ekleyin (Site configuration → Environment variables):

| Değişken | Değer | Not |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Adım 3'teki Project URL | |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Anon (publishable) anahtar | |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role (secret) anahtar | **"Contains secret values" kutusunu işaretleyin** |
| `NEXT_PUBLIC_SITE_URL` | Şimdilik herhangi bir adres; 6.6'da değiştireceksiniz | |

5. **Deploy** deyin. Build loglarında hata olmamalı.
6. Netlify size bir adres verir (örn. `https://symeria-xyz.netlify.app`). Bu adresi
   `NEXT_PUBLIC_SITE_URL` değişkenine yazın. Ardından **Deploys → Trigger deploy → Clear cache and deploy site**.
   Bu adım önemli: `NEXT_PUBLIC_` değerleri yapı sırasında siteye gömülür; değiştirdikten sonra yeniden yayın gerekir.

**Kontrol:** Netlify adresini açtığınızda ana sayfa görünüyor. Vitrin ilk başta boştur; bu normaldir.
`/en` ve `/tr` adresleri açılıyor.

---

## Adım 7 — Supabase'e site adresini tanıtma ve kayıtları kapatma

Terminalde (proje klasöründe):

```bash
npx supabase secrets set APP_ORIGIN=https://SITE_ADRESINIZ.netlify.app
```

Supabase panelinde:

- **Authentication → URL Configuration → Site URL:** site adresinizi yazın.
- **Authentication → Sign In / Providers → Email:** "Allow new users to sign up" seçeneğini **kapatın**.
  Yönetici hesabını bir sonraki adımda siz oluşturacaksınız; kimsenin kendi kendine kayıt olmasına gerek yok.

**Kontrol:** `npx supabase secrets list` komutunda `APP_ORIGIN` görünüyor (değeri gösterilmez).

---

## Adım 8 — Yönetici hesabı

1. Supabase'de **Authentication → Users → Add user → Create new user**: e-postanızı ve güçlü bir şifre yazın.
   **Auto Confirm User** kutusunu işaretleyin.
2. **SQL Editor → New query** ekranında şunu çalıştırın (e-postayı kendinizinkiyle değiştirin):

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
where email = 'SIZIN@EPOSTANIZ';
```

3. Site adresinizde `/admin/giris` sayfasına gidin ve giriş yapın. Rol değişikliğinin geçerli olması için daha önce
   açık bir oturumunuz varsa önce çıkış yapıp tekrar girin.

**Kontrol:** Yönetim panelinde ürünler, kategoriler, mağazalar ve diğer sayfalar açılıyor.

---

## Adım 9 — İçeriği girme (sizin işiniz)

Sırayla:

1. **Kategoriler:** Kullanacağınız her kategoriye İngilizce çeviri ekleyin. Çeviri yoksa İngilizce sayfada Türkçe görünür.
2. **Mağazalar:** Her mağaza için ad ve alan adını girin (affiliate yönlendirmesi bu alan adına gider).
3. **Ürünler:** Görsel, İngilizce ad ve açıklama, fiyat, mağaza, kategori ve affiliate bağlantısını girin.
   Kaydedin → **"Bağlantıyı kontrol et"** → sonucu inceleyin → **"Kontrolü onayla"** → **"Ürünü yayınla"**.
   Onaylanmayan ürün yayınlanamaz; bu bilerek böyle yapıldı.
4. **Yasal sayfalar:** Yönetim → Site ve SEO Ayarları'ndan şirket adı, adres ve e-postayı girin. Metinleri
   bir hukuk danışmanına kontrol ettirin.

---

## Adım 10 — Yayın sonrası testler

Bilgisayarınızda proje klasöründe (Git Bash ile):

```bash
SAMPLE_SLUG=yayindaki-urun-slug SUPABASE_URL=https://xxxx.supabase.co SUPABASE_ANON_KEY=anon-anahtariniz \
  bash tests/live_check.sh https://SITE_ADRESINIZ.netlify.app
```

- `SAMPLE_SLUG`: yayındaki bir ürünün adres kısmı (ürün sayfasının URL'sinin son parçası). Yoksa bu değişkeni yazmayın;
  affiliate testi atlanır ve sonradan çalıştırabilirsiniz.
- `SUPABASE_URL` ve `SUPABASE_ANON_KEY`: anonim erişim testi için. Anon anahtar herkese açık bir anahtardır; yine de
  bu sohbete yazmayın.

Beklenen sonuç: `SONUÇ: ... başarılı, 0 hata`. Hata varsa Adım 11'e bakın.

Ayrıca elle şunları deneyin:

- Bir ürün sayfasında **"View at store"** düğmesine tıklayın: mağazanın sitesi yeni sekmede açılmalı.
- Supabase'de **Table Editor → product_clicks** tablosunda yeni bir kayıt oluşmalı.

---

## Adım 11 — Sorun giderme

| Belirti | Olası neden | Ne yapmalı |
|---|---|---|
| Sitemap'te `localhost` görünüyor | `NEXT_PUBLIC_SITE_URL` yanlış | Değişkeni düzeltin, "Clear cache and deploy" yapın |
| "/go" ana sayfaya yönleniyor | `SUPABASE_SERVICE_ROLE_KEY` eksik ya da ürün yayında değil | Değişkeni kontrol edin; ürünün yayında olduğunu doğrulayın |
| Vitrin boş | Henüz yayınlanmış ürün yok | Normal; Adım 9'u tamamlayın |
| Yönetim panelinde "Yetkilendirme" veya "Yönetici yetkisi" hatası | Rol atanmadı ya da `APP_ORIGIN` eksik | Adım 8'i tekrarlayın, çıkış-giriş yapın; Adım 7'yi kontrol edin |
| Anonim vitrin okuma testi başarısız | Anahtar türü uyumsuzluğu | Bana bildirin (Adım 3'teki not) |
| Netlify build hatası | Kod ya da ortam değişkeni | Build logunun son 30 satırını bana gönderin (anahtar değerleri olmadan) |

---

## Ücret ve onay gerektiren konular

- **Alan adı** (örn. symeria.com): ücretlidir. Onayınızı almadan satın alınmaz.
- **Supabase veya Netlify ücretli planları:** yalnızca ücretsiz limitler aşılırsa gerekir; onayınızı alırım.

## Yapılmayacaklar

- Demo veriler (`tests/seed_demo.sql`) canlıya yüklenmez. Bu dosya ve `tests/site_smoke.sh` yalnızca yerel test içindir.
