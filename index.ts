import { createClient } from 'npm:@supabase/supabase-js@2.58.0';

/**
 * Yönetici ürün görseli yükleme ve silme.
 * - Dosya türü hem MIME hem gerçek içerik (dosya imzası) ile doğrulanır.
 * - Yol: urunler/<urun-id>/<uuid>.<uzanti>. Silme yalnızca bu ürünün klasöründe yapılır.
 */

const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_SIZE = 5 * 1024 * 1024;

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

function detectMime(bytes: Uint8Array): string | null {
  const starts = (sig: number[], offset = 0) => sig.every((b, i) => bytes[offset + i] === b);
  if (starts([0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (starts([0x89, 0x50, 0x4e, 0x47])) return 'image/png';
  // WebP: "RIFF" ... "WEBP"
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) return 'image/webp';
  return null;
}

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

    const form = await req.formData();
    const productId = String(form.get('product_id') ?? '');
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(productId)) {
      return json(req, { error: 'Geçerli product_id gerekli.' }, 400);
    }
    const { data: product, error: productErr } = await admin.from('products').select('id').eq('id', productId).maybeSingle();
    if (productErr || !product) return json(req, { error: 'Ürün bulunamadı.' }, 404);

    if (form.get('action') === 'delete') {
      const deletePath = String(form.get('delete_path') ?? '');
      if (!deletePath.startsWith(`urunler/${productId}/`)) {
        return json(req, { error: 'Bu ürünün klasörü dışındaki dosya silinemez.' }, 400);
      }
      const { error } = await admin.storage.from('product-images').remove([deletePath]);
      if (error) return json(req, { error: error.message }, 500);
      return json(req, { ok: true }, 200);
    }

    const file = form.get('file');
    if (!(file instanceof File)) return json(req, { error: 'Dosya gerekli.' }, 400);
    if (file.size > MAX_SIZE) return json(req, { error: 'Dosya 5 MB sınırını aşıyor.' }, 400);
    if (!ALLOWED_MIME.includes(file.type)) {
      return json(req, { error: 'Yalnızca JPG, PNG ve WebP dosyaları yüklenebilir.' }, 400);
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const realMime = detectMime(bytes);
    if (!realMime || realMime !== file.type) {
      return json(req, { error: 'Dosya içeriği bildirilen türle uyuşmuyor.' }, 400);
    }

    const ext = realMime === 'image/jpeg' ? 'jpg' : realMime === 'image/png' ? 'png' : 'webp';
    const path = `urunler/${productId}/${crypto.randomUUID()}.${ext}`;
    const { error: uploadErr } = await admin.storage.from('product-images').upload(path, bytes, { contentType: realMime });
    if (uploadErr) return json(req, { error: `Yükleme başarısız: ${uploadErr.message}` }, 500);

    const { data: urlData } = admin.storage.from('product-images').getPublicUrl(path);
    return json(req, { ok: true, path, url: urlData.publicUrl }, 200);
  } catch (err) {
    return json(req, { error: err instanceof Error ? err.message : 'Bilinmeyen hata' }, 500);
  }
});
