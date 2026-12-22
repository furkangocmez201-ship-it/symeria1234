import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Yalnızca SUNUCUDA (route handler, server component) kullanılır.
 * SUPABASE_SERVICE_ROLE_KEY bir NEXT_PUBLIC_ değişkeni değildir; istemci paketine girmez.
 * Bu dosya hiçbir 'use client' dosyasından içe aktarılmamalıdır.
 *
 * Anahtar tanımlı değilse null döner; çağıran taraf güvenli şekilde başarısız olmalıdır.
 */
export function serviceClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }) },
  });
}
