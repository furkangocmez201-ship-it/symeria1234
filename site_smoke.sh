# Yerel test için: uygulama B=http://localhost:3125 adresinde çalışmalıdır (next start).
#!/bin/bash
B=http://localhost:3125
ok(){ echo "[ OK ] $1"; }; bad(){ echo "[HATA] $1"; }
chk(){ if [ "$2" = "1" ]; then ok "$1"; else bad "$1"; fi; }
body(){ curl -s "$1"; }
code(){ curl -s -o /dev/null -w "%{http_code}" "$1"; }

c=$(code $B/); loc=$(curl -s -o /dev/null -w "%{redirect_url}" $B/); chk "kok yonlendirme /en ($c -> $loc)" "$([[ $loc == */en ]] && echo 1 || echo 0)"
H=$(body $B/en); echo "$H" | grep -q '<html lang="en"' && chk "html lang=en" 1 || chk "html lang=en" 0
echo "$H" | grep -q "Leather Shoulder Bag Black" && chk "vitrin: ingilizce urun adi" 1 || chk "vitrin: ingilizce urun adi" 0
echo "$H" | grep -q "Draft Leather Belt" && bad "taslak urun ziyaretciye GORUNUYOR" || ok "taslak urun ziyaretciden gizli"
n=$(echo "$H" | grep -o '/en/urunler/[a-z0-9-]*' | sort -u | wc -l); chk "vitrinde benzersiz urun baglantisi (bulunan $n)" "$([ $n -eq 5 ] && echo 1 || echo 0)"
echo "$H" | grep -q 'Discover your signature style' && chk "marka slogani (en)" 1 || chk "marka slogani (en)" 0
echo "$H" | grep -qi 'hreflang="tr"' && chk "hreflang alternates" 1 || chk "hreflang alternates" 0
echo "$H" | grep -q 'Hand-picked bags, jewelry and accessories from trusted stores' && chk "SEO aciklama (ayarlardan)" 1 || chk "SEO aciklama (ayarlardan)" 0
chk "daha fazla butonu: 5 urunde gizli (5 urun < 24)" "$([ $(echo "$H" | grep -o 'type="button"[^>]*>Show more' | wc -l) -eq 0 ] && echo 1 || echo 0)"

T=$(body $B/tr); echo "$T" | grep -q 'Siyah Deri Omuz Çantası' && chk "tr: ceviri urun adi" 1 || chk "tr: ceviri urun adi" 0
echo "$T" | grep -q 'Bags' && chk "tr: kategori TR cevirisi yok -> EN ceviri (Bags)" 1 || chk "tr: kategori EN yedek (Bags)" 0
echo "$T" | grep -q 'Yaz Seçkisi' ; echo "$(body $B/tr/koleksiyonlar)" | grep -q 'Yaz Seçkisi' && chk "tr: koleksiyon cevirisi" 1 || chk "tr: koleksiyon cevirisi" 0
echo "$T" | grep -q 'Shoes' && chk "tr: kategori TR cevirisi yok -> EN ceviri (Shoes)" 1 || chk "tr: kategori EN yedek (Shoes)" 0
echo "$T" | grep -q 'Keşfet' && chk "tr: arayuz metni" 1 || chk "tr: arayuz metni" 0
D=$(body $B/de); echo "$D" | grep -q 'Schwarze Ledertasche' && chk "de: ceviri urun adi" 1 || chk "de: ceviri urun adi" 0
echo "$D" | grep -q 'Taschen' && chk "de: kategori cevirisi" 1 || chk "de: kategori cevirisi" 0
echo "$D" | grep -q 'Entdecken' && chk "de: arayuz metni" 1 || chk "de: arayuz metni" 0
S=$(body $B/sv); echo "$S" | grep -q 'Upptäck din stil' && chk "sv: arayuz metni" 1 || chk "sv: arayuz metni" 0
L=$(body $B/fr); echo "$L" | grep -q "Découvrir votre style" ; echo "$L" | grep -q '<html lang="fr"' && chk "fr: lang" 1 || chk "fr: lang" 0

P=$(body $B/en/urunler/leather-shoulder-bag-black)
chk "urun sayfasi 200" "$([ "$(code $B/en/urunler/leather-shoulder-bag-black)" = 200 ] && echo 1 || echo 0)"
echo "$P" | grep -o '[^>]*2,450[^<]*' | head -2; echo "$P" | grep -q '2,450.00' && chk "fiyat bicimi (en): 2,450.00" 1 || chk "fiyat bicimi (en)" 0
echo "$P" | grep -q '2,890.00' && chk "onceki fiyat (2,890.00)" 1 || chk "onceki fiyat" 0
echo "$P" | grep -q 'Atelier North' && chk "magaza adi gorunuyor" 1 || chk "magaza adi" 0
echo "$P" | grep -q '"@type":"Product"' && chk "JSON-LD Product" 1 || chk "JSON-LD Product" 0
echo "$P" | grep -q 'rel="sponsored nofollow noopener noreferrer"' && chk "affiliate rel nitelikleri" 1 || chk "affiliate rel" 0
echo "$P" | grep -q 'href="/go/leather-shoulder-bag-black' && chk "affiliate baglantisi /go uzerinden" 1 || chk "affiliate /go" 0
echo "$P" | grep -q 'affiliate-links\|iş ortaklığı\|affiliate links' ; echo "$P" | grep -q 'Affiliate\|affiliate' && chk "affiliate aciklamasi (urun sayfasi)" 1 || chk "affiliate aciklamasi" 0
chk "taslak urun sayfasi 404" "$([ "$(code $B/en/urunler/draft-leather-belt)" = 404 ] && echo 1 || echo 0)"
chk "yonetilmeyen dil 404" "$([ "$(code $B/xx/urunler/x)" != 200 ] && echo 1 || echo 0)"

K=$(body $B/en/koleksiyonlar/summer-edit); c3=$(echo "$K" | grep -o '/en/urunler/[a-z0-9-]*' | sort -u | wc -l); chk "koleksiyon: 3 urun (bulunan $c3)" "$([ $c3 -eq 3 ] && echo 1 || echo 0)"
echo "$(body $B/en/koleksiyonlar)" | grep -q 'Summer Edit' && chk "koleksiyon listesi" 1 || chk "koleksiyon listesi" 0

A=$(body $B/en/dergi/everyday-bag-guide); echo "$A" | grep -q 'Start with the shape' && chk "dergi basligi blogu" 1 || chk "dergi basligi blogu" 0
echo "$A" | grep -q '/en/urunler/leather-shoulder-bag-black' && chk "dergi urun blogu" 1 || chk "dergi urun blogu" 0
echo "$A" | grep -q 'images.example.com/editorial-1' && chk "dergi gorsel blogu" 1 || chk "dergi gorsel blogu" 0
echo "$(body $B/tr/dergi/everyday-bag-guide)" | grep -q 'Yapılandırılmış bir siluet' && chk "dergi blok cevirisi (tr)" 1 || chk "dergi blok cevirisi" 0
chk "taslak yazi 404" "$([ "$(code $B/en/dergi/draft-article)" = 404 ] && echo 1 || echo 0)"
echo "$(body $B/en/dergi)" | grep -q 'How to choose an everyday bag' && chk "dergi listesi (yayinda)" 1 || chk "dergi listesi" 0

G=$(curl -s -o /dev/null -w "%{http_code} %{redirect_url}" "$B/go/leather-shoulder-bag-black?l=tr"); echo "$G" | grep -q '302 https://atelier-north.example/p/leather-shoulder-bag-black' && chk "/go: 302 affiliate adresine" 1 || chk "/go yonlendirme ($G)" 0
G2=$(curl -s -o /dev/null -w "%{http_code} %{redirect_url}" "$B/go/draft-leather-belt"); echo "$G2" | grep -q '302 .*/en$' && chk "/go taslak -> ana sayfa" 1 || chk "/go taslak ($G2)" 0

Y=$(body $B/en/yasal/privacy); echo "$Y" | grep -q 'SYMERIA Test Ltd.' && chk "yasal: sirket adi ayarlardan" 1 || chk "yasal: sirket adi" 0
echo "$Y" | grep -q '\[LEGAL_NAME\]\|\[EMAIL\]' && bad "yasal: yer tutucu kaldi" || ok "yasal: yer tutucu kalmadi"
echo "$Y" | grep -q 'hello@symeria.example' && chk "yasal: e-posta ayarlardan" 1 || chk "yasal: e-posta" 0
echo "$(body $B/de/yasal/privacy)" | grep -q 'Diese Seite ist derzeit nur auf Englisch' && chk "yasal: dil yoksa Ingilizce notu" 1 || chk "yasal: fallback notu" 0
echo "$(body $B/tr/yasal/terms)" | grep -q 'Kullanım koşulları' && chk "yasal: turkce kosullar" 1 || chk "yasal: turkce kosullar" 0
chk "yasal: bilinmeyen sayfa 404" "$([ "$(code $B/en/yasal/yok)" = 404 ] && echo 1 || echo 0)"

SM=$(body $B/sitemap.xml); echo "$SM" | grep -q '/en/urunler/leather-shoulder-bag-black' && chk "sitemap: urun" 1 || chk "sitemap: urun" 0
echo "$SM" | grep -q 'draft-leather-belt' && bad "sitemap taslak iceriyor" || ok "sitemap taslak icermiyor"
n10=$(echo "$SM" | grep -c 'hreflang' ); chk "sitemap hreflang girisi var ($n10)" "$([ $n10 -gt 10 ] && echo 1 || echo 0)"
R=$(body $B/robots.txt); echo "$R" | grep -q 'Disallow: /admin' && chk "robots: admin engelli" 1 || chk "robots" 0

chk "yonetim giris sayfasi 200" "$([ "$(code $B/admin/giris)" = 200 ] && echo 1 || echo 0)"
echo "$(body $B/admin/giris)" | grep -q 'type="password"' && chk "yonetim giris formu SSR HTML'de" 1 || chk "giris formu" 0
