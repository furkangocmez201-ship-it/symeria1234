'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase/client';
import { PRODUCT_STATUS_LABELS } from '@/lib/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Package, Clock, CheckCircle2, PlusCircle, MousePointerClick, AlertTriangle } from 'lucide-react';

const STATUSES = ['draft', 'in_review', 'pending_approval', 'published', 'inactive', 'rejected'] as const;

export default function AdminOverviewPage() {
  const [counts, setCounts] = useState<Record<string, number> | null>(null);
  const [clicks, setClicks] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const results = await Promise.all(
        STATUSES.map((s) => supabase.from('products').select('id', { count: 'exact', head: true }).eq('status', s)),
      );
      const failed = results.find((r) => r.error);
      if (failed?.error) { setError(failed.error.message); return; }
      const map: Record<string, number> = {};
      STATUSES.forEach((s, i) => { map[s] = results[i].count ?? 0; });
      setCounts(map);
      const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      const { count } = await supabase.from('product_clicks').select('id', { count: 'exact', head: true }).gte('clicked_at', since);
      setClicks(count ?? 0);
    })();
  }, []);

  if (error) return <p className="text-sm text-destructive">Veri alınamadı: {error}</p>;
  if (!counts) return <p className="text-sm text-muted-foreground">Yükleniyor…</p>;

  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const cards = [
    { label: 'Toplam ürün', value: total, icon: Package, href: '/admin/urunler' },
    { label: 'Taslak', value: counts.draft, icon: PlusCircle, href: '/admin/urunler' },
    { label: 'İnceleme / onay bekleyen', value: counts.in_review + counts.pending_approval, icon: Clock, href: '/admin/manuel-inceleme' },
    { label: 'Yayında', value: counts.published, icon: CheckCircle2, href: '/admin/urunler' },
  ];

  return (
    <div>
      <h1 className="mb-1 font-display text-3xl">Genel Bakış</h1>
      <p className="mb-6 text-sm text-muted-foreground">Katalog durumu ve yayın akışı</p>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {cards.map((c) => (
          <Link key={c.label} href={c.href}>
            <Card className="h-full transition-colors hover:border-primary/40">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <c.icon className="h-3.5 w-3.5" /> {c.label}
                </CardTitle>
              </CardHeader>
              <CardContent><p className="font-display text-4xl">{c.value}</p></CardContent>
            </Card>
          </Link>
        ))}
      </div>
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <MousePointerClick className="h-3.5 w-3.5" /> Mağaza yönlendirmeleri (son 30 gün)
            </CardTitle>
          </CardHeader>
          <CardContent><p className="font-display text-4xl">{clicks ?? '…'}</p></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <AlertTriangle className="h-3.5 w-3.5" /> Durumlar
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm">
            <ul className="space-y-1">
              {STATUSES.map((s) => (
                <li key={s} className="flex justify-between"><span>{PRODUCT_STATUS_LABELS[s]}</span><span className="font-medium">{counts[s]}</span></li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
      {total === 0 && (
        <div className="mt-8 rounded-lg border border-dashed p-8 text-center">
          <p className="mb-4 text-sm text-muted-foreground">Henüz ürün eklenmemiş.</p>
          <Link href="/admin/urunler/yeni"><Button className="gap-2"><PlusCircle className="h-4 w-4" /> İlk Ürünü Ekle</Button></Link>
        </div>
      )}
    </div>
  );
}
