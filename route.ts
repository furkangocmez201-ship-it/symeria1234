import { NextResponse, type NextRequest } from 'next/server';
import { serviceClient } from '@/lib/supabase/service';
import { DEFAULT_LOCALE, isLocale } from '@/lib/i18n/config';

export const dynamic = 'force-dynamic';

/**
 * Affiliate çıkış yönlendirmesi: yalnızca yayındaki ürünler için çalışır.
 *
 * Güvenlik: products.affiliate_url anonim kullanıcıya kapalıdır (migration
 * 20261220100200). Bu nedenle adres, yalnızca sunucuda, SUPABASE_SERVICE_ROLE_KEY ile okunur;
 * anahtar istemciye gönderilmez. Anahtar tanımlı değilse yönlendirme yapılmaz (güvenli
 * şekilde başarısız olur) ve sunucu günlüğüne açık bir hata yazılır.
 *
 * Tıklama sayısı product_clicks tablosuna yazılır (IP veya kimlik bilgisi saklanmaz).
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const p = await params;
  const fallback = NextResponse.redirect(new URL(`/${DEFAULT_LOCALE}`, req.url), 302);

  const admin = serviceClient();
  if (!admin) {
    console.error('/go: SUPABASE_SERVICE_ROLE_KEY tanımlı değil; affiliate yönlendirmesi yapılamıyor.');
    return fallback;
  }

  const { data: product, error } = await admin
    .from('products')
    .select('id, affiliate_url')
    .eq('slug', p.slug)
    .eq('status', 'published')
    .maybeSingle();
  if (error) console.error('/go: ürün okunamadı:', error.message);

  const target = typeof product?.affiliate_url === 'string' ? product.affiliate_url.trim() : '';
  if (!product || !target) return fallback;
  try {
    if (new URL(target).protocol !== 'https:') return fallback;
  } catch {
    return fallback;
  }

  const localeParam = req.nextUrl.searchParams.get('l');
  const locale = localeParam && isLocale(localeParam) ? localeParam : null;
  try {
    await admin.from('product_clicks').insert({ product_id: product.id, locale });
  } catch {
    // Tıklama kaydı başarısız olsa bile ziyaretçi mağazaya yönlendirilir.
  }

  return NextResponse.redirect(target, 302);
}
