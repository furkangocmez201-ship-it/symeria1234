#!/bin/bash
# Yayın sonrası kontrol: canlı site adresini ve (varsa) Supabase'in herkese açık uç noktalarını sınar.
# Gizli anahtar (service_role) bu betiğe verilmez; yalnızca herkese açık adresler ve anon anahtar kullanılır.
#
# Kullanım:
#   bash tests/live_check.sh https://siteniz.netlify.app
#
# İsteğe bağlı ortam değişkenleri:
#   SAMPLE_SLUG=urun-slug                       yayındaki bir ürünün slug'ı (affiliate yönlendirme testi)
#   SUPABASE_URL=https://xxxx.supabase.co       Supabase proje adresi (anonim erişim testi)
#   SUPABASE_ANON_KEY=...                       Supabase anon (public) anahtarı

B="${1:-}"
if [ -z "$B" ]; then echo "Kullanım: bash tests/live_check.sh https://adres"; exit 2; fi
B="${B%/}"
OK=0; FAIL=0; SKIP=0
ok(){ echo "[ OK ] $1"; OK=$((OK+1)); }
bad(){ echo "[HATA] $1"; FAIL=$((FAIL+1)); }
skip(){ echo "[ATLA] $1"; SKIP=$((SKIP+1)); }
chk(){ if [ "$2" = "1" ]; then ok "$1"; else bad "$1"; fi; }
body(){ curl -s -m 30 "$1"; }
code(){ curl -s -o /dev/null -m 30 -w "%{http_code}" "$1"; }
redir(){ curl -s -o /dev/null -m 30 -w "%{redirect_url}" "$1"; }

echo "Hedef: $B"
case "$B" in https://*|http://localhost*|http://127.0.0.1*) ok "adres https (veya yerel)";; *) bad "adres https değil: $B";; esac

# 1) Kök yönlendirme ve dil sayfaları
loc=$(redir "$B/"); chk "kök adres /en'e yönlendiriyor ($loc)" "$([[ $loc == */en ]] && echo 1 || echo 0)"
c=$(code "$B/en"); chk "/en sayfası açılıyor (HTTP $c)" "$([ "$c" = 200 ] && echo 1 || echo 0)"
H=$(body "$B/en"); echo "$H" | grep -q '<html lang="en"' && chk "/en html lang=en" 1 || chk "/en html lang=en" 0
c=$(code "$B/tr"); chk "/tr sayfası açılıyor (HTTP $c)" "$([ "$c" = 200 ] && echo 1 || echo 0)"
c=$(code "$B/en/yok-boyle-bir-sayfa"); chk "bilinmeyen sayfa 404 dönüyor (HTTP $c)" "$([ "$c" = 404 ] && echo 1 || echo 0)"

# 2) Arama motorları: sitemap, robots, yanlış adres kontrolü
S=$(body "$B/sitemap.xml"); c=$(code "$B/sitemap.xml")
chk "sitemap.xml açılıyor (HTTP $c)" "$([ "$c" = 200 ] && echo 1 || echo 0)"
echo "$S" | grep -qiE 'localhost|127\.0\.0\.1' && bad "sitemap yerel adres içeriyor: Netlify'da NEXT_PUBLIC_SITE_URL doğru ayarlanmamış" || ok "sitemap yerel adres içermiyor"
R=$(body "$B/robots.txt")
echo "$R" | grep -q "Disallow: /admin" && chk "robots: /admin engelli" 1 || chk "robots: /admin engelli" 0
echo "$R" | grep -q "Disallow: /go" && chk "robots: /go engelli" 1 || chk "robots: /go engelli" 0
echo "$H" | grep -qiE 'content="[^"]*(localhost|127\.0\.0\.1)' && bad "ana sayfa yerel adres içeriyor" || ok "ana sayfa yerel adres içermiyor"

# 3) Yönetim paneli girişi açılıyor mu
c=$(code "$B/admin/giris"); chk "yönetim giriş sayfası açılıyor (HTTP $c)" "$([ "$c" = 200 ] && echo 1 || echo 0)"

# 4) Affiliate adresi sızıntısı: alan adı ve alan adı kolonu hiçbir genel sayfada olmamalı
echo "$H" | grep -q 'affiliate_url' && bad "ana sayfa HTML'inde 'affiliate_url' alanı görünüyor" || ok "ana sayfada 'affiliate_url' alanı yok"

# 5) Supabase herkese açık uç noktaları (anon anahtarla)
if [ -n "${SUPABASE_URL:-}" ] && [ -n "${SUPABASE_ANON_KEY:-}" ]; then
  SU="${SUPABASE_URL%/}"
  h=(-H "apikey: $SUPABASE_ANON_KEY" -H "Authorization: Bearer $SUPABASE_ANON_KEY")
  c=$(curl -s -o /dev/null -m 30 -w "%{http_code}" "${h[@]}" "$SU/rest/v1/products?select=slug&limit=1")
  chk "anonim vitrin okuması çalışıyor (HTTP $c)" "$([ "$c" = 200 ] && echo 1 || echo 0)"
  c=$(curl -s -o /dev/null -m 30 -w "%{http_code}" "${h[@]}" "$SU/rest/v1/products?select=affiliate_url&limit=1")
  chk "anonim affiliate_url okuması ENGELLİ (HTTP $c)" "$([ "$c" = 401 ] || [ "$c" = 403 ] && echo 1 || echo 0)"
  c=$(curl -s -o /dev/null -m 30 -w "%{http_code}" "${h[@]}" "$SU/rest/v1/product_clicks?select=id&limit=1")
  chk "anonim tıklama kayıtları okuması ENGELLİ (HTTP $c)" "$([ "$c" = 401 ] || [ "$c" = 403 ] && echo 1 || echo 0)"
else
  skip "Supabase anonim erişim testi (SUPABASE_URL ve SUPABASE_ANON_KEY verilmedi)"
fi

# 6) Affiliate yönlendirme (yayında bir ürün gerektirir)
if [ -n "${SAMPLE_SLUG:-}" ]; then
  P="$B/en/urunler/$SAMPLE_SLUG"
  c=$(code "$P"); chk "ürün sayfası açılıyor: $SAMPLE_SLUG (HTTP $c)" "$([ "$c" = 200 ] && echo 1 || echo 0)"
  PH=$(body "$P")
  echo "$PH" | grep -q "/go/$SAMPLE_SLUG" && chk "ürün sayfasında 'mağazada gör' bağlantısı /go üzerinden" 1 || chk "ürün sayfasında /go bağlantısı" 0
  gloc=$(redir "$B/go/$SAMPLE_SLUG")
  case "$gloc" in
    "")          bad "/go/$SAMPLE_SLUG yönlendirmiyor" ;;
    "$B"*)       bad "/go/$SAMPLE_SLUG iç adrese yönleniyor: ürün yayında değil ya da Netlify'da SUPABASE_SERVICE_ROLE_KEY eksik" ;;
    *)           ok "/go/$SAMPLE_SLUG mağaza adresine yönlendiriyor" ;;
  esac
  if [ -n "$gloc" ] && [[ "$gloc" != "$B"* ]]; then
    AFF_HOST=$(echo "$gloc" | sed -E 's#^https?://([^/]+).*#\1#')
    echo "$H$PH" | grep -q "$AFF_HOST" && bad "mağaza alan adı ($AFF_HOST) sayfalarda görünüyor: affiliate adresi sızmış olabilir" || ok "mağaza alan adı ($AFF_HOST) genel sayfalarda görünmüyor"
  fi
  gbad=$(redir "$B/go/bu-slug-yok-xyz")
  case "$gbad" in "$B"*) ok "olmayan ürün /go adresi ana sayfaya yönleniyor";; *) bad "olmayan ürün /go adresi beklenmeyen yere yönleniyor: $gbad";; esac
else
  skip "affiliate yönlendirme testi (SAMPLE_SLUG verilmedi; yayında bir ürün olduğunda tekrar çalıştırın)"
fi

echo
echo "SONUÇ: $OK başarılı, $FAIL hata, $SKIP atlandı"
[ "$FAIL" -eq 0 ] && exit 0 || exit 1
