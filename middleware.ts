import { NextResponse, type NextRequest } from 'next/server';
import { isLocale, pickLocaleFromAcceptLanguage } from '@/lib/i18n/config';

/**
 * Dil öneki olmayan vitrin adreslerini (ör. /urunler/x) tarayıcının diline göre
 * dil öneki olan adrese yönlendirir. Yönetim paneli ve /go yönlendirmesi etkilenmez.
 */
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const first = pathname.split('/')[1] ?? '';
  if (isLocale(first)) return NextResponse.next();
  if (pathname.startsWith('/admin') || pathname.startsWith('/go/') || pathname.startsWith('/api')) {
    return NextResponse.next();
  }

  const locale = pickLocaleFromAcceptLanguage(req.headers.get('accept-language'));
  const url = req.nextUrl.clone();
  url.pathname = `/${locale}${pathname === '/' ? '' : pathname}`;
  const response = NextResponse.redirect(url, 307);
  response.headers.set('Vary', 'Accept-Language');
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)'],
};
