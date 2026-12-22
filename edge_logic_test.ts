function isPublicIPv4(ip: string): boolean {
  const p = ip.split('.').map(Number);
  if (p.length !== 4 || p.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;
  const [a, b] = p;
  return !(
    a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) ||
    (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19)) ||
    (a === 198 && b === 51) || (a === 203 && b === 0)
  );
}

function isPublicIPv6(ip: string): boolean {
  const s = ip.toLowerCase();
  if (s === '::' || s === '::1') return false;
  if (s.startsWith('::ffff:')) {
    const v4 = s.slice(7);
    return v4.includes('.') ? isPublicIPv4(v4) : false;
  }
  const first = parseInt(s.split(':')[0] || '0', 16);
  if (Number.isNaN(first)) return false;
  if ((first & 0xfe00) === 0xfc00) return false; // fc00::/7 yerel
  if ((first & 0xffc0) === 0xfe80) return false; // fe80::/10 bağlantı-yerel
  if ((first & 0xff00) === 0xff00) return false; // ff00::/8 çok yayın
  if (s.startsWith('2001:db8')) return false; // belgelendirme adresi
  return true;
}

function isPublicIp(ip: string): boolean {
  return ip.includes(':') ? isPublicIPv6(ip) : isPublicIPv4(ip);
}

/** DNS çözümlemesi Cloudflare'in DNS-over-HTTPS servisiyle yapılır; çalışma ortamı kısıtlarından bağımsızdır. */

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').trim();
}

function parsePrice(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) && v > 0 ? v : null;
  if (typeof v !== 'string') return null;
  let s = v.replace(/[^\d.,]/g, '');
  if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(/,/g, '');
  const n = Number(s);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function extractProductData(html: string): StoreData {
  const scripts = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
  for (const raw of scripts) {
    let parsed: unknown;
    try { parsed = JSON.parse(raw); } catch { continue; }
    const nodes: Record<string, unknown>[] = [];
    const walk = (v: unknown) => {
      if (Array.isArray(v)) v.forEach(walk);
      else if (v && typeof v === 'object') {
        const o = v as Record<string, unknown>;
        nodes.push(o);
        if (o['@graph']) walk(o['@graph']);
      }
    };
    walk(parsed);
    for (const obj of nodes) {
      const type = obj['@type'];
      const isProduct = type === 'Product' || (Array.isArray(type) && type.includes('Product'));
      if (!isProduct) continue;
      const image = obj.image;
      const imgCandidate = typeof image === 'string' ? image
        : Array.isArray(image) ? (typeof image[0] === 'string' ? image[0] : (image[0] as { url?: string })?.url)
        : (image as { url?: string } | undefined)?.url;
      const offersRaw = obj.offers;
      const offers = (Array.isArray(offersRaw) ? offersRaw[0] : offersRaw) as Record<string, unknown> | undefined;
      const sku = obj.sku ?? obj.productID ?? obj.gtin13 ?? obj.mpn;
      return {
        name: typeof obj.name === 'string' ? decodeEntities(obj.name) : null,
        imageUrl: typeof imgCandidate === 'string' ? imgCandidate : null,
        price: parsePrice(offers?.price ?? offers?.lowPrice),
        productId: sku !== undefined && sku !== null && String(sku).trim() !== '' ? String(sku) : null,
        source: 'schema.org',
      };
    }
  }
  const meta = (prop: string) =>
    html.match(new RegExp(`<meta[^>]*property=["']${prop}["'][^>]*content=["']([^"']+)["']`, 'i')) ??
    html.match(new RegExp(`<meta[^>]*content=["']([^"']+)["'][^>]*property=["']${prop}["']`, 'i'));
  const ogTitle = meta('og:title');
  const titleTag = html.match(/<title>([^<]+)<\/title>/i);
  const title = ogTitle?.[1] ?? titleTag?.[1];
  if (title) {
    return { name: decodeEntities(title), imageUrl: meta('og:image')?.[1] ?? null, price: null, productId: null, source: 'meta' };
  }
  return { name: null, imageUrl: null, price: null, productId: null, source: 'none' };
}

// ============================== Eşleşme ==============================

function tokens(s: string): string[] {
  return s.toLocaleLowerCase('tr').replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter((t) => t.length > 2);
}

function nameSimilarity(a: string, b: string): number {
  const A = new Set(tokens(a));
  const B = new Set(tokens(b));
  if (!A.size || !B.size) return 0;
  let common = 0;
  for (const t of A) if (B.has(t)) common++;
  return common / Math.max(A.size, B.size);
}

function scoreMatch(adminName: string, adminPrice: number | null, store: StoreData) {
  const nameSim = store.name ? nameSimilarity(adminName, store.name) : 0;
  const priceOk = adminPrice !== null && store.price !== null
    ? Math.abs(adminPrice - store.price) / Math.max(adminPrice, 0.01) < 0.15
    : null;
  let score = nameSim * 70;
  if (priceOk === true) score += 20;
  else if (priceOk === false) score -= 15;
  if (store.productId) score += 10;
  score = Math.max(0, Math.min(100, Math.round(score)));

  let verdict: 'match' | 'mismatch' | 'uncertain';
  if (!store.name && store.price === null) verdict = 'uncertain';
  else if (store.name && nameSim < 0.2 && priceOk === false) verdict = 'mismatch';
  else if (score >= 70) verdict = 'match';
  else verdict = 'uncertain';

  return {
    score,
    verdict,
    details: {
      name_similarity: Math.round(nameSim * 100),
      price_consistent: priceOk,
      product_id_present: store.productId !== null,
      store_name: store.name,
      store_price: store.price,
      extraction_source: store.source,
      image_comparison: 'devre dışı',
    },
  };
}


const cases: [string, boolean][] = [
  ['8.8.8.8', true], ['10.1.2.3', false], ['127.0.0.1', false], ['169.254.1.1', false],
  ['172.20.0.1', false], ['192.168.1.1', false], ['100.64.0.1', false], ['203.0.113.5', false],
  ['2606:4700::1111', true], ['2a00:1450:4001::200e', true], ['::1', false], ['::', false],
  ['fc00::1', false], ['fd12:3456::1', false], ['fe80::1', false], ['ff02::1', false],
  ['::ffff:10.0.0.1', false], ['::ffff:8.8.8.8', true], ['2001:db8::1', false],
];
let fail = 0;
for (const [ip, want] of cases) {
  const got = isPublicIp(ip);
  if (got !== want) { fail++; console.log('IP HATA', ip, 'beklenen', want, 'gelen', got); }
}
console.log('IP testleri:', cases.length - fail, '/', cases.length, 'basarili');

// Eşleşme: aynı ürün, farklı başlık sırası
const same = scoreMatch('Leather Shoulder Bag Black', 1500, { name: 'Black Leather Shoulder Bag', imageUrl: null, price: 1499, productId: 'SKU-1', source: 'schema.org' });
const other = scoreMatch('Leather Shoulder Bag Black', 1500, { name: 'Wool Winter Scarf Red', imageUrl: null, price: 300, productId: null, source: 'meta' });
const priceOnly = scoreMatch('Leather Shoulder Bag Black', 1500, { name: 'Wool Winter Scarf Red', imageUrl: null, price: 1500, productId: null, source: 'meta' });
const empty = scoreMatch('Leather Shoulder Bag', 1500, { name: null, imageUrl: null, price: null, productId: null, source: 'none' });
console.log('ayni urun ->', same.verdict, same.score);
console.log('farkli urun (fiyat tutmuyor) ->', other.verdict, other.score);
console.log('farkli isim, fiyat tutuyor ->', priceOnly.verdict, priceOnly.score);
console.log('veri yok ->', empty.verdict, empty.score);
const extracted = extractProductData('<script type="application/ld+json">{"@graph":[{"@type":"WebPage"},{"@type":"Product","name":"Black &amp; Gold Bag","sku":"ABC-9","offers":{"price":"1.499,00"}}]}</script>');
console.log('JSON-LD cikarim ->', JSON.stringify(extracted));
const fallback = extractProductData('<html><head><meta property="og:title" content="Tote Bag"><title>x</title></head></html>');
console.log('og:title yedek ->', JSON.stringify(fallback));
const dec = decodeEntities('A &amp; B &#39;c&#39;');
console.log('entity ->', dec);
if (fail) Deno.exit(1);
