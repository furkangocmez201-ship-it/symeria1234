import { createClient } from 'npm:@supabase/supabase-js@2.58.0';

/**
 * Yönetici karar işlemleri. Otomatik yayın yoktur; her yayın bir yönetici eylemidir.
 * Tüm güncellemelerin hatası kontrol edilir ve hata yanıtta döndürülür.
 */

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

interface ProductRow { id: string; name: string; status: string; affiliate_url: string | null; category_id: string | null; store_id: string | null }
interface CheckRow { id: string; product_id: string; checked_url: string; link_status: string; match_status: string | null; admin_review_status: string; checked_at: string }

class ActionError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

function check<T>(res: { data: T | null; error: { message: string } | null }, status = 500): NonNullable<T> {
  if (res.error) throw new ActionError(res.error.message, status);
  if (res.data === null || res.data === undefined) throw new ActionError('Kayıt bulunamadı veya güncellenemedi.', 404);
  return res.data as NonNullable<T>;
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

    const body = await req.json().catch(() => ({}));
    const action = typeof body.action === 'string' ? body.action : '';
    const productId = typeof body.product_id === 'string' ? body.product_id : '';
    const checkId = typeof body.check_id === 'string' ? body.check_id : '';
    if (!action || !productId) return json(req, { error: 'action ve product_id gerekli.' }, 400);

    const product = check<ProductRow>(await admin.from('products')
      .select('id, name, status, affiliate_url, category_id, store_id')
      .eq('id', productId).maybeSingle(), 404);

    const setStatus = async (status: string, extra: Record<string, unknown> = {}) =>
      check(await admin.from('products').update({ status, ...extra }).eq('id', productId).select('id').maybeSingle());

    switch (action) {
      case 'approve-review': {
        if (!checkId) throw new ActionError('Onaylanacak bağlantı kontrol kaydı seçilmelidir.');
        const c = check<CheckRow>(await admin.from('affiliate_link_checks').select('*')
          .eq('id', checkId).eq('product_id', productId).maybeSingle(), 404);
        if (c.checked_url !== product.affiliate_url) {
          throw new ActionError('Affiliate bağlantısı kontrolden sonra değişmiş. Yeniden kontrol edin.', 409);
        }
        if (c.link_status !== 'accessible' || c.match_status === 'mismatch') {
          throw new ActionError('Bağlantı erişilebilir olmalı ve ürün eşleşmesi reddedilmemiş olmalı.');
        }
        check(await admin.from('affiliate_link_checks').update({ admin_review_status: 'approved' })
          .eq('id', checkId).select('id').maybeSingle());
        if (product.status !== 'published') await setStatus('pending_approval');
        return json(req, { ok: true, message: 'Kontrol onaylandı. Ürünü yayınlayabilirsiniz.' }, 200);
      }

      case 'reject-review': {
        if (checkId) {
          check(await admin.from('affiliate_link_checks').update({ admin_review_status: 'rejected' })
            .eq('id', checkId).select('id').maybeSingle());
        }
        if (product.status !== 'published') await setStatus('rejected');
        return json(req, { ok: true, message: 'Kontrol reddedildi.' }, 200);
      }

      case 'publish': {
        if (!product.affiliate_url) throw new ActionError('Affiliate URL olmadan yayın yapılamaz.');
        const latest = check<CheckRow>(await admin.from('affiliate_link_checks').select('*')
          .eq('product_id', productId).order('checked_at', { ascending: false }).limit(1).maybeSingle(), 400);
        if (latest.checked_url !== product.affiliate_url) {
          throw new ActionError('Affiliate bağlantısı son kontrolden sonra değişmiş. Yeniden kontrol edin.', 409);
        }
        if (latest.admin_review_status !== 'approved') throw new ActionError('Affiliate kontrolü yönetici tarafından onaylanmamış.');
        if (latest.link_status !== 'accessible' || latest.match_status === 'mismatch') {
          throw new ActionError('Bağlantı veya ürün eşleşmesi yayın koşullarını karşılamıyor.');
        }
        const { count } = await admin.from('product_images').select('id', { count: 'exact', head: true }).eq('product_id', productId);
        if (!count) throw new ActionError('En az bir ürün fotoğrafı gerekli.');
        if (!product.category_id) throw new ActionError('Kategori seçilmeden yayın yapılamaz.');
        if (!product.store_id) throw new ActionError('Mağaza seçilmeden yayın yapılamaz.');
        await setStatus('published', { published_at: new Date().toISOString() });
        return json(req, { ok: true, message: 'Ürün yayınlandı.' }, 200);
      }

      case 'unpublish':
        await setStatus('inactive');
        return json(req, { ok: true, message: 'Ürün yayından kaldırıldı (pasif).' }, 200);

      case 'set-draft':
        await setStatus('draft');
        return json(req, { ok: true, message: 'Ürün taslağa alındı.' }, 200);

      case 'set-in-review':
        await setStatus('in_review');
        return json(req, { ok: true, message: 'Ürün incelemeye alındı.' }, 200);

      default:
        return json(req, { error: 'Bilinmeyen işlem.' }, 400);
    }
  } catch (err) {
    if (err instanceof ActionError) return json(req, { error: err.message }, err.status);
    return json(req, { error: err instanceof Error ? err.message : 'Bilinmeyen hata' }, 500);
  }
});
