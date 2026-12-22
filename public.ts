import { createClient } from '@supabase/supabase-js';

/**
 * Sunucu tarafı okumalar için anonim istemci (yalnızca herkese açık politikalar).
 * Next 15 fetch önbelleğini varsayılan olarak kapattığı için, vitrin sorguları 5 dakikalık
 * önbellekle yapılır; cache: false ile istek her seferinde taze yapılır (ör. /go yönlendirmesi).
 */
export function publicClient(options: { cache?: boolean } = {}) {
  const useCache = options.cache !== false;
  const cachedFetch: typeof fetch = (input, init) =>
    fetch(input, { ...init, cache: useCache ? undefined : 'no-store', next: useCache ? { revalidate: 300 } : undefined } as RequestInit);
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    global: { fetch: cachedFetch },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
