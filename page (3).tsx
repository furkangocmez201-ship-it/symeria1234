'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase/client';
import { slugify } from '@/lib/utils-extended';
import { TranslationEditor } from '@/components/admin/translation-editor';
import { DeleteImpactDialog } from '@/components/admin/delete-impact-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Trash2, Plus, Loader2, ChevronDown, ChevronUp } from 'lucide-react';

interface Sub { id: string; name: string; slug: string; category_id: string }
interface Cat { id: string; name: string; slug: string; sort_order: number }

export default function CategoriesPage() {
  const [cats, setCats] = useState<Cat[]>([]);
  const [subs, setSubs] = useState<Sub[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newCat, setNewCat] = useState('');
  const [newSub, setNewSub] = useState<Record<string, string>>({});
  const [openId, setOpenId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ table: 'categories' | 'subcategories'; id: string; label: string } | null>(null);

  const load = useCallback(async () => {
    const [c, s] = await Promise.all([
      supabase.from('categories').select('id, name, slug, sort_order').order('sort_order'),
      supabase.from('subcategories').select('id, name, slug, category_id').order('sort_order'),
    ]);
    if (c.error || s.error) setError((c.error ?? s.error)?.message ?? 'Veri alınamadı.');
    else setError(null);
    setCats(c.data ?? []);
    setSubs(s.data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function run(fn: () => Promise<{ error: { message: string } | null }>) {
    setBusy(true);
    setError(null);
    const { error: err } = await fn();
    if (err) setError(err.message);
    await load();
    setBusy(false);
  }

  async function addCategory() {
    const name = newCat.trim();
    if (!name) return;
    const next = (cats.at(-1)?.sort_order ?? 0) + 1;
    await run(async () => {
      const r = await supabase.from('categories').insert({ name, slug: slugify(name), sort_order: next });
      if (!r.error) setNewCat('');
      return r;
    });
  }

  async function addSub(cat: Cat) {
    const name = (newSub[cat.id] ?? '').trim();
    if (!name) return;
    const existing = subs.filter((s) => s.category_id === cat.id).length;
    await run(async () => {
      const r = await supabase.from('subcategories').insert({ category_id: cat.id, name, slug: slugify(name), sort_order: existing + 1 });
      if (!r.error) setNewSub({ ...newSub, [cat.id]: '' });
      return r;
    });
  }

  // Silme, etkilenen ürünler gösterilip onay alındıktan sonra yapılır (DeleteImpactDialog).
  function askRemove(table: 'categories' | 'subcategories', id: string, label: string) {
    setDeleteTarget({ table, id, label });
  }

  async function removeConfirmed() {
    if (!deleteTarget) return;
    const { table, id } = deleteTarget;
    const { data, error: err } = await supabase.from(table).delete().eq('id', id).select('id');
    if (err) throw new Error(err.message);
    if (!data?.length) throw new Error('Silinemedi. Yetkinizi kontrol edin.');
    setDeleteTarget(null);
    setError(null);
    await load();
  }

  if (loading) return <Loader2 className="h-6 w-6 animate-spin text-primary" />;

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="mb-1 font-display text-3xl">Kategoriler</h1>
        <p className="text-sm text-muted-foreground">Ana kategoriler, alt kategoriler ve dil çevirileri.</p>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}

      <Card>
        <CardHeader><CardTitle className="text-base">Yeni ana kategori</CardTitle></CardHeader>
        <CardContent className="flex gap-2">
          <Input value={newCat} onChange={(e) => setNewCat(e.target.value)} placeholder="Örn. Bags" />
          <Button onClick={addCategory} disabled={busy || !newCat.trim()} className="gap-1"><Plus className="h-4 w-4" /> Ekle</Button>
        </CardContent>
      </Card>

      {cats.map((cat) => {
        const open = openId === cat.id;
        const catSubs = subs.filter((s) => s.category_id === cat.id);
        return (
          <Card key={cat.id}>
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
              <CardTitle className="text-base">{cat.name} <span className="text-xs font-normal text-muted-foreground">/{cat.slug}</span></CardTitle>
              <div className="flex gap-1">
                <Button variant="outline" size="sm" onClick={() => setOpenId(open ? null : cat.id)} className="gap-1">
                  {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />} Çeviriler
                </Button>
                <Button variant="ghost" size="icon" onClick={() => askRemove('categories', cat.id, cat.name)} disabled={busy} aria-label="Kategoriyi sil">
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {open && (
                <div className="rounded border p-4">
                  <TranslationEditor table="category_translations" parentColumn="category_id" parentId={cat.id} fields={[{ key: 'name', label: 'Kategori adı', required: true }]} />
                </div>
              )}
              <div className="space-y-2">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Alt kategoriler</p>
                {catSubs.map((s) => (
                  <div key={s.id} className="flex items-center justify-between rounded border px-3 py-2 text-sm">
                    <span>{s.name}</span>
                    <Button variant="ghost" size="icon" onClick={() => askRemove('subcategories', s.id, s.name)} disabled={busy} aria-label="Alt kategoriyi sil">
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  </div>
                ))}
                <div className="flex gap-2">
                  <Input placeholder="Yeni alt kategori" value={newSub[cat.id] ?? ''} onChange={(e) => setNewSub({ ...newSub, [cat.id]: e.target.value })} />
                  <Button variant="outline" onClick={() => addSub(cat)} disabled={busy || !(newSub[cat.id] ?? '').trim()}>Ekle</Button>
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}

      <DeleteImpactDialog
        open={deleteTarget !== null}
        kind={deleteTarget?.table === 'subcategories' ? 'subcategory' : 'category'}
        entityId={deleteTarget?.id ?? null}
        entityName={deleteTarget?.label ?? ''}
        subcategoryIds={deleteTarget?.table === 'categories' ? subs.filter((s) => s.category_id === deleteTarget.id).map((s) => s.id) : []}
        note={deleteTarget?.table === 'categories' ? 'Bu kategorinin alt kategorileri de silinir.' : undefined}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={removeConfirmed}
      />
    </div>
  );
}
