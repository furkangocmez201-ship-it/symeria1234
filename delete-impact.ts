/**
 * Mağaza, kategori, alt kategori veya marka silinmeden önce etkilenecek ürünleri bulur ve
 * sonucu özetler.
 *
 * Veritabanı davranışı (migration 20261219121658 + 20261219140000):
 *  - products.store_id / category_id / subcategory_id / brand_id → ON DELETE SET NULL.
 *  - Yayındaki ürünün store_id veya category_id değeri değişirse trigger
 *    (enforce_publish_requirements) ürünü 'in_review' durumuna alır ve published_at'i siler.
 *    Mağazasız veya kategorisiz ürün zaten yayında kalamaz.
 *  - Alt kategori ve marka boşalması yayın durumunu değiştirmez.
 */

export type ImpactKind = 'store' | 'category' | 'subcategory' | 'brand';

export interface AffectedProduct { id: string; name: string; status: string }

export interface ImpactSummary {
  total: number;
  published: number;
  /** Silme sonucunda yayından kalkacak (incelemeye düşecek) ürün sayısı. */
  willLeaveLive: number;
  consequences: string[];
}

export const IMPACT_COLUMN: Record<ImpactKind, string> = {
  store: 'store_id',
  category: 'category_id',
  subcategory: 'subcategory_id',
  brand: 'brand_id',
};

const UNPUBLISH_KINDS: ReadonlySet<ImpactKind> = new Set<ImpactKind>(['store', 'category']);

const FIELD_LABEL: Record<ImpactKind, string> = {
  store: 'mağaza',
  category: 'kategori',
  subcategory: 'alt kategori',
  brand: 'marka',
};

export const IMPACT_FETCH_LIMIT = 1000;

export function summarizeImpact(kind: ImpactKind, products: AffectedProduct[]): ImpactSummary {
  const total = products.length;
  const published = products.filter((p) => p.status === 'published').length;
  const willLeaveLive = UNPUBLISH_KINDS.has(kind) ? published : 0;
  const consequences: string[] = [];
  if (total === 0) {
    consequences.push('Bu kayıtla ilişkili ürün yok; silme hiçbir ürünü etkilemez.');
  } else {
    consequences.push(`${total} ürünün ${FIELD_LABEL[kind]} bilgisi boşalır.`);
    if (willLeaveLive > 0) {
      consequences.push(
        `Yayındaki ${willLeaveLive} ürün ${FIELD_LABEL[kind]}sız kalamayacağı için otomatik olarak "İnceleme Bekliyor" durumuna alınır ve sitede görünmez olur.`,
      );
    } else if (published > 0) {
      consequences.push(`Yayındaki ${published} ürünün yayın durumu değişmez.`);
    }
  }
  return { total, published, willLeaveLive, consequences };
}

interface QueryLike {
  from(table: string): any;
}

/** Etkilenen ürünleri listeler. Hata olursa istisna fırlatır (çağıran silmeyi engellemelidir). */
export async function fetchAffectedProducts(
  client: QueryLike,
  kind: ImpactKind,
  id: string,
  options: { subcategoryIds?: string[] } = {},
): Promise<{ products: AffectedProduct[]; truncated: boolean }> {
  let query = client.from('products').select('id, name, status');
  const subIds = (options.subcategoryIds ?? []).filter(Boolean);
  if (kind === 'category' && subIds.length) {
    // Kategori silinince alt kategorileri de silinir (CASCADE); o alt kategorilerdeki ürünler de etkilenir.
    query = query.or(`category_id.eq.${id},subcategory_id.in.(${subIds.join(',')})`);
  } else {
    query = query.eq(IMPACT_COLUMN[kind], id);
  }
  const { data, error } = await query.order('name').limit(IMPACT_FETCH_LIMIT);
  if (error) throw new Error(error.message ?? 'Etkilenen ürünler alınamadı.');
  const products = ((data ?? []) as AffectedProduct[]).map((p) => ({ id: p.id, name: p.name, status: p.status }));
  return { products, truncated: products.length >= IMPACT_FETCH_LIMIT };
}
