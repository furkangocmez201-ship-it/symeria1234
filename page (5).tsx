'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Loader2, PlusCircle, Trash2 } from 'lucide-react';

interface Row { id: string; title: string; slug: string; is_published: boolean }

export default function CollectionsAdminPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.from('collections').select('id, title, slug, is_published').order('sort_order');
    if (err) setError(err.message); else { setError(null); setRows(data ?? []); }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function toggle(row: Row) {
    const { data, error: err } = await supabase.from('collections').update({ is_published: !row.is_published }).eq('id', row.id).select('id');
    if (err || !data?.length) setError(err?.message ?? 'Güncellenemedi.'); else load();
  }

  async function remove(row: Row) {
    if (!window.confirm(`"${row.title}" koleksiyonu silinsin mi?`)) return;
    const { data, error: err } = await supabase.from('collections').delete().eq('id', row.id).select('id');
    if (err || !data?.length) setError(err?.message ?? 'Silinemedi.'); else load();
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="mb-1 font-display text-3xl">Koleksiyonlar</h1>
          <p className="text-sm text-muted-foreground">Ürün seçkileri: oluşturun, sıralayın, yayınlayın.</p>
        </div>
        <Link href="/admin/koleksiyonlar/yeni"><Button className="gap-2"><PlusCircle className="h-4 w-4" /> Yeni koleksiyon</Button></Link>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      {loading ? <Loader2 className="h-6 w-6 animate-spin text-primary" /> : (
        <Card>
          <CardContent className="divide-y p-0">
            {rows.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">Henüz koleksiyon yok.</p>}
            {rows.map((r) => (
              <div key={r.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <Link href={`/admin/koleksiyonlar/${r.id}`} className="block truncate text-sm font-medium hover:underline">{r.title}</Link>
                  <p className="truncate text-xs text-muted-foreground">/{r.slug}</p>
                </div>
                <span className={`text-xs ${r.is_published ? 'text-green-700' : 'text-muted-foreground'}`}>{r.is_published ? 'Yayında' : 'Taslak'}</span>
                <Button variant="outline" size="sm" onClick={() => toggle(r)}>{r.is_published ? 'Yayından al' : 'Yayınla'}</Button>
                <Button variant="ghost" size="icon" onClick={() => remove(r)} aria-label="Sil"><Trash2 className="h-4 w-4 text-destructive" /></Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
