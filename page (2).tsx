'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Loader2, PlusCircle, Trash2 } from 'lucide-react';

interface Row { id: string; title: string; slug: string; status: string; published_at: string | null }

export default function JournalAdminPage() {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.from('articles').select('id, title, slug, status, published_at').order('created_at', { ascending: false });
    if (err) setError(err.message); else { setError(null); setRows(data ?? []); }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function create() {
    setCreating(true);
    setError(null);
    const id = crypto.randomUUID();
    const { error: err } = await supabase.from('articles').insert({
      id, title: 'Yeni yazı', slug: `yazi-${Math.random().toString(36).slice(2, 8)}`, status: 'draft',
    });
    if (err) { setError(err.message); setCreating(false); return; }
    router.push(`/admin/dergi/${id}`);
  }

  async function remove(row: Row) {
    if (!window.confirm(`"${row.title}" silinsin mi?`)) return;
    const { data, error: err } = await supabase.from('articles').delete().eq('id', row.id).select('id');
    if (err || !data?.length) setError(err?.message ?? 'Silinemedi.'); else load();
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="mb-1 font-display text-3xl">Dergi</h1>
          <p className="text-sm text-muted-foreground">Stil rehberleri ve editoryal yazılar.</p>
        </div>
        <Button onClick={create} disabled={creating} className="gap-2">
          {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlusCircle className="h-4 w-4" />} Yeni yazı
        </Button>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      {loading ? <Loader2 className="h-6 w-6 animate-spin text-primary" /> : (
        <Card>
          <CardContent className="divide-y p-0">
            {rows.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">Henüz yazı yok.</p>}
            {rows.map((r) => (
              <div key={r.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <Link href={`/admin/dergi/${r.id}`} className="block truncate text-sm font-medium hover:underline">{r.title}</Link>
                  <p className="truncate text-xs text-muted-foreground">/{r.slug}</p>
                </div>
                <span className={`text-xs ${r.status === 'published' ? 'text-green-700' : 'text-muted-foreground'}`}>{r.status === 'published' ? 'Yayında' : 'Taslak'}</span>
                <Button variant="ghost" size="icon" onClick={() => remove(r)} aria-label="Sil"><Trash2 className="h-4 w-4 text-destructive" /></Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
