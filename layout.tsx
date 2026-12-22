'use client';

import { useEffect, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAdminAuth } from '@/lib/admin-auth';
import { Button } from '@/components/ui/button';
import {
  LayoutDashboard, Package, PlusCircle, FolderTree, Store, Tag, ClipboardCheck,
  Layers, Newspaper, Image as ImageIcon, Settings, LogOut, Loader2, ExternalLink,
} from 'lucide-react';

const NAV_ITEMS = [
  { href: '/admin', label: 'Genel Bakış', icon: LayoutDashboard },
  { href: '/admin/urunler', label: 'Ürünler', icon: Package },
  { href: '/admin/urunler/yeni', label: 'Yeni Ürün Ekle', icon: PlusCircle },
  { href: '/admin/manuel-inceleme', label: 'İnceleme ve Bağlantılar', icon: ClipboardCheck },
  { href: '/admin/dergi', label: 'Dergi', icon: Newspaper },
  { href: '/admin/koleksiyonlar', label: 'Koleksiyonlar', icon: Layers },
  { href: '/admin/kategoriler', label: 'Kategoriler', icon: FolderTree },
  { href: '/admin/magazalar', label: 'Mağazalar', icon: Store },
  { href: '/admin/markalar', label: 'Markalar', icon: Tag },
  { href: '/admin/medya', label: 'Medya', icon: ImageIcon },
  { href: '/admin/ayarlar', label: 'Site ve SEO Ayarları', icon: Settings },
];

function AdminShell({ children }: { children: ReactNode }) {
  const { user, isAdmin, loading, signOut } = useAdminAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && (!user || !isAdmin)) router.replace('/admin/giris');
  }, [loading, user, isAdmin, router]);

  if (loading || !user || !isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  const isActive = (href: string) =>
    href === '/admin' ? pathname === '/admin' : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <div className="flex min-h-screen flex-col bg-background md:flex-row">
      <aside className="shrink-0 border-b bg-card md:w-60 md:border-b-0 md:border-r">
        <div className="border-b p-4">
          <p className="font-display text-2xl tracking-[0.25em] text-primary">SYMERIA</p>
          <p className="mt-0.5 text-xs text-muted-foreground">Yönetim Paneli</p>
        </div>
        <nav className="grid grid-cols-2 gap-0.5 p-2 md:grid-cols-1">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-2.5 rounded px-3 py-2 text-sm transition-colors ${
                isActive(item.href) ? 'bg-primary text-primary-foreground' : 'text-foreground hover:bg-muted'
              }`}
            >
              <item.icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </Link>
          ))}
          <a href="/tr" target="_blank" rel="noopener" className="flex items-center gap-2.5 rounded px-3 py-2 text-sm text-muted-foreground hover:bg-muted">
            <ExternalLink className="h-4 w-4 shrink-0" />
            <span className="truncate">Siteyi görüntüle</span>
          </a>
        </nav>
        <div className="mt-4 border-t p-4 md:mt-auto">
          <p className="mb-2 truncate text-xs text-muted-foreground">{user.email}</p>
          <Button
            variant="outline"
            size="sm"
            className="w-full gap-2"
            onClick={async () => { await signOut(); router.push('/admin/giris'); }}
          >
            <LogOut className="h-3.5 w-3.5" /> Oturumu Kapat
          </Button>
        </div>
      </aside>
      <main className="flex-1 overflow-x-hidden p-4 md:p-8">{children}</main>
    </div>
  );
}

export default function AdminPanelLayout({ children }: { children: ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
