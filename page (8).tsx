'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase/client';
import { PRODUCT_STATUS_LABELS } from '@/lib/types';
import { LINK_LABEL, MATCH_LABEL, REVIEW_LABEL } from '@/lib/admin-api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, AlertTriangle } from 'lucide-react';

interface Check {
  id: string; link_status: string; match_status: string | null; match_score: number | null;
  admin_review_status: string; checked_at: string; tracking_warning: string | null;
}
interface Row {
  id: string; name: string; status: string; affiliate_url: string | null;
  stores: { name: string } | null; affiliate_link_checks: Check[];
}

function latest(checks: Check[]): Check | null {
  return [...checks].sort((a, b) => b.checked_at.localeCompare(a.checked_at))[0] ?? null;
}

export default function ReviewPage() {
  const [pending, setPending] = useState<Row[]>([]);
  const [problems, setProblems] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const select = 'id, name, status, affiliate_url, stores(name), affiliate_link_checks(id, link_status, match_status, match_score, admin_review_status, checked_at, tracking_warning)';
      const [inReview, live] = await Promise.all([
        supabase.from('products').select(select).in('status', ['in_review', 'pending_approval', 'rejected']).order('created_at', { ascending: false }),
        supabase.from('products').select(select).eq('status', 'published'),
      ]);
      if (inReview.error || live.error) { setError((inReview.error ?? live.error)?.message ?? 'Veri alınamadı.'); setLoading(false); return; }
      setPending((inReview.data ?? []) as unknown as Row[]);
      setProblems(((live.data ?? []) as unknown as Row[]).filter((p) => {
        const c = latest(p.affiliate_link_checks);
        return !c || c.link_status !== 'accessible' || c.match_status === 'mismatch';
      }));
      setLoading(false);
    })();
  }, []);

  if (loading) return <Loader2 className="h-6 w-6 animate-spin text-primary" />;

  const Table = ({ rows, empty }: { rows: Row[]; empty: string }) => rows.length === 0 ? (
    <p className="py-6 text-center text-sm text-muted-foreground">{empty}</p>
  ) : (
    <div className="divide-y">
      {rows.map((p) => {
        const c = latest(p.affiliate_link_checks);
        return (
          <div key={p.id} className="flex flex-wrap items-center gap-3 py-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{p.name}</p>
              <p className="truncate text-xs text-muted-foreground">{p.stores?.name ?? 'Mağaza yok'} · {PRODUCT_STATUS_LABELS[p.status as keyof typeof PRODUCT_STATUS_LABELS]}</p>
            </div>
            <div className="text-xs text-muted-foreground">
              {c ? (
                <>
                  <p>Bağlantı: {LINK_LABEL[c.link_status] ?? c.link_status}</p>
                  <p>Eşleşme: {c.match_status ? MATCH_LABEL[c.match_status] : '—'}{c.match_score !== null ? ` (${c.match_score})` : ''}</p>
                  <p>Onay: {REVIEW_LABEL[c.admin_review_status] ?? c.admin_review_status}</p>
                </>
              ) : <p>Henüz kontrol edilmedi</p>}
            </div>
            <Link href={`/admin/urunler/${p.id}`} className="rounded border px-3 py-1.5 text-sm hover:bg-muted">İncele</Link>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="mb-1 font-display text-3xl">İnceleme ve Bağlantılar</h1>
        <p className="text-sm text-muted-foreground">İnceleme bekleyen ürünler ve yayındaki ürünlerde sorun olabilecek bağlantılar.</p>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Card>
        <CardHeader><CardTitle className="text-base">İnceleme bekleyen ürünler ({pending.length})</CardTitle></CardHeader>
        <CardContent><Table rows={pending} empty="İnceleme bekleyen ürün yok." /></CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <AlertTriangle className="h-4 w-4 text-amber-600" /> Yayındaki ürünlerde dikkat gerektiren bağlantılar ({problems.length})
          </CardTitle>
        </CardHeader>
        <CardContent><Table rows={problems} empty="Yayındaki tüm bağlantılar son kontrolde sorunsuz." /></CardContent>
      </Card>
    </div>
  );
}
