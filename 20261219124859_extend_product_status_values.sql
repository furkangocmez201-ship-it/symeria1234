/*
# Ürün durumlarına "Onay Bekliyor" ve "Reddedildi" ekle

1. Değişikliğin özeti
   Onay sistemi ürün durumlarını genişletir: yönetici onayı bekleyen ürünler
   'pending_approval', reddedilenler 'rejected' durumunda saklanır.
   Mevcut CHECK kısıtı yalnızca 4 duruma izin veriyordu; bu kurulum kısıtı
   6 duruma çıkarır. Mevcut veriler etkilenmez.

2. Güvenlik
   - Politika değişikliği yok. Yalnızca durum kısıtı genişletilir.
*/

ALTER TABLE products DROP CONSTRAINT products_status_check;
ALTER TABLE products ADD CONSTRAINT products_status_check
CHECK (status IN ('draft','in_review','pending_approval','published','inactive','rejected'));
