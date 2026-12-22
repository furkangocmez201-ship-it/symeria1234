export type ProductStatus = 'draft' | 'in_review' | 'pending_approval' | 'published' | 'inactive' | 'rejected';

export type LinkStatus = 'unchecked' | 'checking' | 'accessible' | 'broken' | 'store_mismatch' | 'blocked' | 'manual_review' | 'error';

export type MatchStatus = 'match' | 'mismatch' | 'uncertain';

export type AdminReviewStatus = 'pending' | 'approved' | 'rejected';

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sort_order: number;
}

export interface Subcategory {
  id: string;
  category_id: string;
  name: string;
  slug: string;
  sort_order: number;
}

export interface Store {
  id: string;
  name: string;
  domain: string;
  is_active: boolean;
}

export interface Brand {
  id: string;
  name: string;
}

export interface ProductImage {
  id: string;
  product_id: string;
  storage_path: string;
  url: string;
  sort_order: number;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  brand_id: string | null;
  store_id: string | null;
  category_id: string | null;
  subcategory_id: string | null;
  current_price: number;
  old_price: number | null;
  currency: string;
  color: string | null;
  size_variant: string | null;
  product_url: string | null;
  affiliate_url: string | null;
  status: ProductStatus;
  is_featured: boolean;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  // joined
  brands?: { name: string } | null;
  stores?: { name: string; domain: string } | null;
  categories?: { name: string; slug: string } | null;
  subcategories?: { name: string; slug: string } | null;
  product_images?: ProductImage[];
}

export interface AffiliateLinkCheck {
  id: string;
  product_id: string;
  checked_url: string;
  http_status: number | null;
  final_url: string | null;
  redirect_chain: { url: string; status: number }[] | null;
  link_status: LinkStatus;
  tracking_params_preserved: boolean | null;
  tracking_warning: string | null;
  match_score: number | null;
  match_status: MatchStatus | null;
  match_details: Record<string, unknown> | null;
  admin_review_status: AdminReviewStatus;
  checked_at: string;
}

export interface Collection {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  cover_image_url: string | null;
  is_published: boolean;
  sort_order: number;
}

export interface Article {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  cover_image_url: string | null;
  article_category: string | null;
  status: 'draft' | 'published';
  published_at: string | null;
}

export const PRODUCT_STATUS_LABELS: Record<ProductStatus, string> = {
  draft: 'Taslak',
  in_review: 'İnceleme Bekliyor',
  pending_approval: 'Onay Bekliyor',
  published: 'Yayında',
  inactive: 'Pasif',
  rejected: 'Reddedildi',
};

export const LINK_STATUS_LABELS: Record<LinkStatus, string> = {
  unchecked: 'Kontrol Edilmedi',
  checking: 'Kontrol Ediliyor',
  accessible: 'Erişilebilir',
  broken: 'Bozuk',
  store_mismatch: 'Mağaza Uyuşmazlığı',
  blocked: 'Otomatik Kontrol Engellendi',
  manual_review: 'Manuel İnceleme Gerekli',
  error: 'Hata',
};

export const MATCH_STATUS_LABELS: Record<MatchStatus, string> = {
  match: 'Yüksek Eşleşme',
  mismatch: 'Düşük Eşleşme',
  uncertain: 'Belirsiz',
};
