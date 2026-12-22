import { createClient } from 'npm:@supabase/supabase-js@2.58.0';

/**
 * Affiliate bağlantı kontrolü (yalnızca yönetici).
 * - Yönlendirme zinciri her adımda özel ağ/IP kontrolünden geçer (IPv4 ve IPv6).
 * - Affiliate bağlantısına tek bir GET isteği gönderilir; sayfa aynı yanıttan okunur.
 * - Mağaza alan adı, yönlendirme sonrası hedefle karşılaştırılır (store_mismatch).
 * - Görsel benzerliği kullanılmaz; eşleşme ürün adı, fiyat ve ürün kodu ile hesaplanır.
 * - Yayındaki veya pasif bir ürünün durumu kontrol tarafından değiştirilmez.
 */

const TIMEOUT_MS = 10_000;
const MAX_BODY_BYTES = 2_000_000;
const MAX_REDIRECTS = 8;
const USER_AGENT = 'Mozilla/5.0 (compatible; SYMERIA-LinkChecker/2.0)';

function corsFor(req: Request): Record<string, string> {
  const allowed = Deno.env.get('APP_ORIGIN') ?? '';
  const origin = req.headers.get('Origin') ?? '';
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
    Vary: 'Origin',
  };
  if (allowed && origin === allowed) headers['Access-Control-Allow-Origin'] = allowed;
  return headers;
}

function json(req: Request, body: Record<string, unknown>, status: number) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsFor(req), 'Content-Type': 'application/json' } });
}

// ============================== IP ve alan adı güvenliği ==============================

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
async function resolveType(host: string, type: 'A' | 'AAAA'): Promise<string[]> {
  const res = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=${type}`, {
    headers: { Accept: 'application/dns-json' },
  });
  if (!res.ok) throw new Error('DNS sorgusu başarısız.');
  const data = await res.json();
  const wanted = type === 'A' ? 1 : 28;
  return ((data.Answer ?? []) as { type: number; data: string }[]).filter((a) => a.type === wanted).map((a) => a.data);
}

async function assertPublicDestination(url: URL): Promise<void> {
  if (url.protocol !== 'https:' || url.username || url.password || (url.port && url.port !== '443')) {
    throw new Error('Yalnızca standart HTTPS adreslerine izin verilir.');
  }
  const host = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal') ||
      /^[0-9.]+$/.test(host) || host.includes(':')) {
    throw new Error('IP veya dahili ağ adresine erişim engellendi.');
  }
  const results = await Promise.allSettled([resolveType(host, 'A'), resolveType(host, 'AAAA')]);
  if (results.every((r) => r.status === 'rejected')) throw new Error('Alan adı DNS üzerinden doğrulanamadı.');
  const records = results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
  if (!records.length) throw new Error('Alan adı için DNS kaydı bulunamadı.');
  if (records.some((ip) => !isPublicIp(ip))) {
    throw new Error('Alan adı özel veya ayrılmış bir adrese çözülüyor; erişim engellendi.');
  }
}

function normalizeDomain(d: string): string {
  return d.trim().replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/.*$/, '').toLowerCase();
}

function safeHost(url: string): string {
  try { return normalizeDomain(new URL(url).hostname); } catch { return ''; }
}

// ============================== HTTP ==============================

function decodeBody(bytes: Uint8Array, contentType: string | null): string {
  let charset = (contentType ?? '').match(/charset=([^;\s]+)/i)?.[1];
  if (!charset) {
    const sniff = new TextDecoder('latin1').decode(bytes.subarray(0, 2048));
    charset = sniff.match(/charset=["']?([a-z0-9_-]+)/i)?.[1];
  }
  try {
    return new TextDecoder((charset ?? 'utf-8').replace(/['"]/g, '')).decode(bytes);
  } catch {
    return new TextDecoder('utf-8').decode(bytes);
  }
}

async function fetchOnce(url: string): Promise<{ status: number; location: string | null; body: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: 'GET',
      redirect: 'manual',
      signal: controller.signal,
      headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,application/xhtml+xml' },
    });
    const location = res.headers.get('location');
    if (res.status < 200 || res.status >= 300) {
      await res.body?.cancel().catch(() => undefined);
      return { status: res.status, location, body: '' };
    }
    const reader = res.body?.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    if (reader) {
      while (total < MAX_BODY_BYTES) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        total += value.length;
      }
      await reader.cancel().catch(() => undefined);
    }
    const size = Math.min(total, MAX_BODY_BYTES);
    const merged = new Uint8Array(size);
    let offset = 0;
    for (const c of chunks) {
      const take = Math.min(c.length, size - offset);
      merged.set(c.subarray(0, take), offset);
      offset += take;
      if (offset >= size) break;
    }
    return { status: res.status, location, body: decodeBody(merged, res.headers.get('content-type')) };
  } finally {
    clearTimeout(timer);
  }
}

interface Hop { url: string; status: number }
interface Trace { chain: Hop[]; finalUrl: string; finalStatus: number; body: string; error?: string }

async function traceRedirects(start: string): Promise<Trace> {
  const chain: Hop[] = [];
  let current = start;
  const seen = new Set<string>();
  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    try {
      await assertPublicDestination(new URL(current));
    } catch (err) {
      return { chain, finalUrl: current, finalStatus: 0, body: '', error: err instanceof Error ? err.message : 'Bağlantı hatası' };
    }
    if (seen.has(current)) return { chain, finalUrl: current, finalStatus: 0, body: '', error: 'Yönlendirme döngüsü tespit edildi.' };
    seen.add(current);

    let res: Awaited<ReturnType<typeof fetchOnce>>;
    try {
      res = await fetchOnce(current);
    } catch (err) {
      const timeout = err instanceof Error && err.name === 'AbortError';
      return { chain, finalUrl: current, finalStatus: 0, body: '', error: timeout ? 'Zaman aşımı' : 'Bağlantı hatası' };
    }
    chain.push({ url: current, status: res.status });

    if ([301, 302, 303, 307, 308].includes(res.status)) {
      if (!res.location) return { chain, finalUrl: current, finalStatus: res.status, body: '' };
      current = new URL(res.location, current).toString();
      continue;
    }
    return { chain, finalUrl: current, finalStatus: res.status, body: res.body };
  }
  return { chain, finalUrl: current, finalStatus: 0, body: '', error: 'Maksimum yönlendirme sayısı aşıldı.' };
}

/** robots.txt: mağaza tüm sayfaları tarama dışı bırakmışsa sayfa içeriği hiç okunmaz. */
async function robotsAllowScraping(finalUrl: string): Promise<boolean> {
  try {
    const robotsUrl = new URL('/robots.txt', finalUrl).toString();
    await assertPublicDestination(new URL(robotsUrl));
    const r = await fetchOnce(robotsUrl);
    if (r.status !== 200) return true;
    let applies = false;
    let disallowAll = false;
    for (const raw of r.body.split(/\r?\n/)) {
      const line = raw.split('#')[0].trim();
      if (!line) continue;
      const idx = line.indexOf(':');
      if (idx < 0) continue;
      const key = line.slice(0, idx).trim().toLowerCase();
      const value = line.slice(idx + 1).trim();
      if (key === 'user-agent') applies = value === '*' || value.toLowerCase().includes('symeria');
      else if (key === 'disallow' && applies && value === '/') disallowAll = true;
    }
    return !disallowAll;
  } catch {
    return true;
  }
}

// ============================== Sayfa verisi ==============================

interface StoreData {
  name: string | null;
  imageUrl: string | null;
  price: number | null;
  productId: string | null;
  source: 'schema.org' | 'meta' | 'none';
}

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

const AFFILIATE_PARAM_PATTERNS = [/^aff/i, /^utm_/i, /^ref/i, /^sub/i, /^cid/i, /^sid/i, /^clickid/i, /^gclid/i, /^ttclid/i, /^source/i, /^partner/i, /^deep/i, /^tag$/i, /^irgid/i, /^pid$/i];

function affiliateParams(url: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of new URL(url).searchParams.entries()) {
    if (AFFILIATE_PARAM_PATTERNS.some((p) => p.test(k))) out[k] = v;
  }
  return out;
}

// ============================== Ana işlev ==============================

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsFor(req) });
  if (req.method !== 'POST') return json(req, { error: 'Yalnızca POST desteklenir.' }, 405);

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return json(req, { error: 'Yetkilendirme gerekli.' }, 401);

    const url = Deno.env.get('SUPABASE_URL')!;
    const userClient = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData } = await userClient.auth.getUser();
    if (!userData.user || userData.user.app_metadata?.role !== 'admin') {
      return json(req, { error: 'Yönetici yetkisi gerekli.' }, 403);
    }

    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const body = await req.json().catch(() => null);
    const productId = typeof body?.product_id === 'string' ? body.product_id : '';
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(productId)) {
      return json(req, { error: 'Geçerli product_id gerekli.' }, 400);
    }

    const { data: product, error: prodErr } = await admin
      .from('products')
      .select('id, name, status, current_price, affiliate_url, stores(domain, extra_domains)')
      .eq('id', productId)
      .maybeSingle();
    if (prodErr || !product) return json(req, { error: 'Ürün bulunamadı.' }, 404);
    if (!product.affiliate_url) return json(req, { error: 'Ürünün affiliate bağlantısı yok.' }, 400);

    const affiliateUrl: string = product.affiliate_url;
    try {
      if (new URL(affiliateUrl).protocol !== 'https:') return json(req, { error: 'Bağlantı https olmalı.' }, 400);
    } catch {
      return json(req, { error: 'Geçersiz URL biçimi.' }, 400);
    }

    const trace = await traceRedirects(affiliateUrl);
    const finalHost = safeHost(trace.finalUrl);
    const store = product.stores as { domain?: string; extra_domains?: string[] } | null;
    const expected = [store?.domain, ...(store?.extra_domains ?? [])].filter((d): d is string => Boolean(d)).map(normalizeDomain);

    let linkStatus: 'accessible' | 'broken' | 'blocked' | 'error' | 'store_mismatch';
    if (trace.error) linkStatus = 'error';
    else if (trace.finalStatus === 404 || trace.finalStatus === 410) linkStatus = 'broken';
    else if (trace.finalStatus === 403 || trace.finalStatus === 429) linkStatus = 'blocked';
    else if (trace.finalStatus >= 200 && trace.finalStatus < 300) {
      const onStore = expected.length === 0 || expected.some((d) => finalHost === d || finalHost.endsWith(`.${d}`));
      linkStatus = onStore ? 'accessible' : 'store_mismatch';
    } else linkStatus = 'error';

    const originalParams = affiliateParams(affiliateUrl);
    const finalParams = affiliateParams(trace.finalUrl);
    const missing = Object.keys(originalParams).filter((k) => !(k in finalParams));
    const preserved = Object.keys(originalParams).length === 0 ? null : missing.length === 0;
    const trackingWarning = missing.length
      ? `Bazı takip parametreleri yönlendirme sırasında görünmüyor: ${missing.join(', ')}. Bu affiliate ağının takip yöntemine bağlı olabilir; bağlantı tek başına bozuk sayılmaz.`
      : null;

    let matchScore: number | null = null;
    let matchStatus: 'match' | 'mismatch' | 'uncertain' = 'uncertain';
    let matchDetails: Record<string, unknown>;

    if (linkStatus === 'accessible' && trace.body) {
      if (!(await robotsAllowScraping(trace.finalUrl))) {
        matchDetails = { reason: 'Mağazanın robots.txt dosyası sayfa taramasını yasaklıyor; eşleşme yapılmadı.' };
      } else {
        const storeData = extractProductData(trace.body);
        const result = scoreMatch(product.name, product.current_price, storeData);
        matchScore = result.score;
        matchStatus = result.verdict;
        matchDetails = result.details;
      }
    } else {
      matchDetails = { reason: linkStatus === 'accessible' ? 'Sayfa içeriği alınamadı.' : 'Bağlantı mağaza sayfasına ulaşmadı.' };
    }
    if (trace.error) matchDetails = { ...matchDetails, error: trace.error };

    const { data: check, error: checkErr } = await admin
      .from('affiliate_link_checks')
      .insert({
        product_id: productId,
        checked_url: affiliateUrl,
        http_status: trace.finalStatus || null,
        final_url: trace.finalUrl,
        redirect_chain: trace.chain,
        link_status: linkStatus,
        tracking_params_preserved: preserved,
        tracking_warning: trackingWarning,
        match_score: matchScore,
        match_status: matchStatus,
        match_details: matchDetails,
        admin_review_status: 'pending',
      })
      .select('*')
      .maybeSingle();
    if (checkErr) return json(req, { error: `Kontrol kaydedilemedi: ${checkErr.message}` }, 500);

    // Yayındaki ve pasif ürünlerin durumu burada değiştirilmez.
    if (!['published', 'inactive'].includes(product.status)) {
      const next = linkStatus === 'accessible' && matchStatus === 'match' ? 'pending_approval' : 'in_review';
      const { error: upErr } = await admin.from('products').update({ status: next }).eq('id', productId);
      if (upErr) return json(req, { error: `Ürün durumu güncellenemedi: ${upErr.message}` }, 500);
    }

    return json(req, { ok: true, check }, 200);
  } catch (err) {
    return json(req, { error: err instanceof Error ? err.message : 'Bilinmeyen hata' }, 500);
  }
});
