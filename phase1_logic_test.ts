/**
 * Faz 1 mantık testleri (veritabanı gerektirmez).
 * Çalıştırma: npx tsx tests/phase1_logic_test.ts
 */
import { summarizeImpact, fetchAffectedProducts, IMPACT_COLUMN } from '../lib/admin/delete-impact';
import { buildCollectionRpcArgs, buildArticleRpcArgs } from '../lib/admin/save-payloads';

let pass = 0, fail = 0;
function check(name: string, cond: boolean, detail?: unknown) {
  if (cond) { pass++; console.log('  ok  ', name); }
  else { fail++; console.log('  FAIL', name, detail !== undefined ? JSON.stringify(detail) : ''); }
}
const P = (id: string, status: string) => ({ id, name: 'Ürün ' + id, status });

// --- Silme etkisi özeti ---
{
  const s = summarizeImpact('store', [P('1', 'published'), P('2', 'published'), P('3', 'draft')]);
  check('mağaza: 3 ürün, 2 yayında, 2 ürün yayından kalkar', s.total === 3 && s.published === 2 && s.willLeaveLive === 2, s);
  const c = summarizeImpact('category', [P('1', 'published')]);
  check('kategori: yayındaki ürün yayından kalkar', c.willLeaveLive === 1, c);
  const b = summarizeImpact('brand', [P('1', 'published'), P('2', 'draft')]);
  check('marka: yayın durumu değişmez (willLeaveLive=0)', b.willLeaveLive === 0 && b.published === 1, b);
  check('marka: "durum değişmez" açıklaması var', b.consequences.some((x) => x.includes('değişmez')), b.consequences);
  const sub = summarizeImpact('subcategory', [P('1', 'published')]);
  check('alt kategori: yayın durumu değişmez', sub.willLeaveLive === 0, sub);
  const none = summarizeImpact('store', []);
  check('ürün yoksa: etkisiz mesajı', none.total === 0 && none.consequences[0].includes('etkilemez'), none);
  const inact = summarizeImpact('store', [P('1', 'inactive'), P('2', 'in_review')]);
  check('yayında olmayan ürün: onay gerektirmez', inact.willLeaveLive === 0, inact);
}

// --- Etkilenen ürün sorgusu (sahte istemci) ---
function fakeClient(rows: unknown[], err: { message: string } | null = null) {
  const calls: Record<string, unknown[]> = {};
  const q: any = {
    select: (...a: unknown[]) => { calls.select = a; return q; },
    eq: (...a: unknown[]) => { calls.eq = a; return q; },
    or: (...a: unknown[]) => { calls.or = a; return q; },
    order: (...a: unknown[]) => { calls.order = a; return q; },
    limit: (...a: unknown[]) => { calls.limit = a; return Promise.resolve({ data: rows, error: err }); },
  };
  return { calls, client: { from: (t: string) => { calls.from = [t]; return q; } } };
}
(async () => {
  {
    const f = fakeClient([P('1', 'published')]);
    const r = await fetchAffectedProducts(f.client, 'store', 'S1');
    check('mağaza sorgusu store_id ile', f.calls.from?.[0] === 'products' && f.calls.eq?.[0] === IMPACT_COLUMN.store && f.calls.eq?.[1] === 'S1', f.calls);
    check('sonuç dizisi döner', r.products.length === 1 && r.truncated === false, r);
  }
  {
    const f = fakeClient([]);
    await fetchAffectedProducts(f.client, 'brand', 'B1');
    check('marka sorgusu brand_id ile', f.calls.eq?.[0] === 'brand_id', f.calls);
  }
  {
    const f = fakeClient([]);
    await fetchAffectedProducts(f.client, 'category', 'C1', { subcategoryIds: ['a', 'b'] });
    check('kategori + alt kategoriler .or() ile', String(f.calls.or?.[0]) === 'category_id.eq.C1,subcategory_id.in.(a,b)' && !f.calls.eq, f.calls);
  }
  {
    const f = fakeClient([]);
    await fetchAffectedProducts(f.client, 'category', 'C1');
    check('alt kategorisiz kategori: category_id ile', f.calls.eq?.[0] === 'category_id', f.calls);
  }
  {
    const f = fakeClient([], { message: 'izin yok' });
    let threw = false;
    try { await fetchAffectedProducts(f.client, 'store', 'S1'); } catch (e) { threw = (e as Error).message === 'izin yok'; }
    check('sorgu hatası istisna fırlatır (silme engellenir)', threw);
  }
  {
    const many = Array.from({ length: 1000 }, (_, i) => P(String(i), 'draft'));
    const r = await fetchAffectedProducts(fakeClient(many).client, 'store', 'S1');
    check('1000 sonuç → truncated=true', r.truncated === true);
  }

  // --- Koleksiyon RPC bağımsız değişkenleri ---
  {
    const a = buildCollectionRpcArgs({ id: 'c1', isNew: true, title: 'T', slug: 't', description: null, cover: null, published: false, productIds: ['p2', 'p1'] });
    check('koleksiyon: p_create=true ve ürün sırası korunur', a.p_create === true && a.p_product_ids.join() === 'p2,p1' && a.p_id === 'c1', a);
    const b = buildCollectionRpcArgs({ id: 'c1', isNew: false, title: 'T', slug: 't', description: 'd', cover: 'u', published: true, productIds: [] });
    check('koleksiyon: boş ürün listesi → boş dizi (null değil)', Array.isArray(b.p_product_ids) && b.p_product_ids.length === 0 && b.p_create === false, b);
  }

  // --- Dergi RPC bağımsız değişkenleri ---
  {
    const blocks = [
      { id: 'b1', block_type: 'heading', content: '  Başlık  ', image_url: 'x', product_id: 'p' },
      { id: 'b2', block_type: 'image', content: 'yok say', image_url: ' https://i/a.jpg ', product_id: 'p' },
      { id: 'b3', block_type: 'product', content: 'yok say', image_url: 'x', product_id: 'p9' },
      { id: 'b4', block_type: 'paragraph', content: '   ', image_url: '', product_id: '' },
    ];
    const a = buildArticleRpcArgs({
      articleId: 'a1', title: ' T ', slug: ' s ', excerpt: ' ', cover: '', category: ' Stil ', status: 'published',
      blocks, removed: ['r1', 'r1', 'r2'], activeLocale: 'en', blockTranslations: {}, textTypes: ['heading', 'paragraph'],
    });
    check('dergi: alanlar kırpılır, boşlar null olur', a.p_title === 'T' && a.p_slug === 's' && a.p_excerpt === null && a.p_cover_image_url === null && a.p_article_category === 'Stil', a);
    check('dergi: blok alanları türe göre temizlenir', a.p_blocks[0].content === 'Başlık' && a.p_blocks[0].image_url === null && a.p_blocks[0].product_id === null
      && a.p_blocks[1].image_url === 'https://i/a.jpg' && a.p_blocks[1].content === null
      && a.p_blocks[2].product_id === 'p9' && a.p_blocks[2].content === null
      && a.p_blocks[3].content === null, a.p_blocks);
    check('dergi: silinen bloklar tekilleştirilir', a.p_removed.join() === 'r1,r2', a.p_removed);
    check('dergi: İngilizce kayıtta çeviri listesi boş', a.p_translations.length === 0 && a.p_locale === 'en');
    const t = buildArticleRpcArgs({
      articleId: 'a1', title: 'T', slug: 's', excerpt: '', cover: '', category: '', status: 'draft',
      blocks, removed: [], activeLocale: 'de', blockTranslations: { b1: ' Überschrift ', b4: '  ' }, textTypes: ['heading', 'paragraph'],
    });
    check('dergi: yalnızca metin blokları için çeviri; boş çeviri null (silinir)',
      t.p_translations.length === 2 && t.p_translations[0].block_id === 'b1' && t.p_translations[0].content === 'Überschrift'
      && t.p_translations[1].block_id === 'b4' && t.p_translations[1].content === null, t.p_translations);
  }

  console.log(`\nFaz 1 mantık testleri: ${pass} başarılı, ${fail} başarısız`);
  process.exit(fail ? 1 : 0);
})();
