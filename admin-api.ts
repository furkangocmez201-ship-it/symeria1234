import { supabase } from '@/lib/supabase/client';

/** Yönetici Edge Function çağrısı: oturum token'ı ile, hata durumunda Türkçe mesajla istisna fırlatır. */
export async function callEdge<T = Record<string, unknown>>(name: string, body: FormData | Record<string, unknown>): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('Oturum bulunamadı. Lütfen yeniden giriş yapın.');

  const isForm = body instanceof FormData;
  const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/${name}`, {
    method: 'POST',
    headers: isForm ? { Authorization: `Bearer ${token}` } : { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: isForm ? body : JSON.stringify(body),
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok || json.ok === false || typeof json.error === 'string') {
    throw new Error(typeof json.error === 'string' ? json.error : `İşlem başarısız (${res.status})`);
  }
  return json as T;
}

export const STATUS_LABEL: Record<string, string> = {
  draft: 'Taslak',
  in_review: 'İnceleme bekliyor',
  pending_approval: 'Yayın onayı bekliyor',
  published: 'Yayında',
  inactive: 'Pasif',
  rejected: 'Reddedildi',
};

export const LINK_LABEL: Record<string, string> = {
  accessible: 'Erişilebilir',
  broken: 'Kırık bağlantı',
  blocked: 'Mağaza engelledi (403/429)',
  error: 'Kontrol hatası',
  store_mismatch: 'Mağaza uyuşmuyor',
};

export const MATCH_LABEL: Record<string, string> = {
  match: 'Eşleşiyor',
  mismatch: 'Uyuşmuyor',
  uncertain: 'Belirsiz',
};

export const REVIEW_LABEL: Record<string, string> = {
  pending: 'Bekliyor',
  approved: 'Onaylandı',
  rejected: 'Reddedildi',
};
