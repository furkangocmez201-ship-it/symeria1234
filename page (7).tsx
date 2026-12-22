'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase/client';
import { normalizeDomain } from '@/lib/domain';
import { DeleteImpactDialog } from '@/components/admin/delete-impact-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, Plus, Trash2, Pencil, Check, X } from 'lucide-react';

interface Store { id: string; name: string; domain: string; extra_domains: string[]; is_active: boolean }

export default function StoresPage() {
  const [rows, setRows] = useState<Store[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState('');
  const [domain, setDomain] = useState('');
  const [extra, setExtra] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  const [draft, setDraft] = useState({ name: '', domain: '', extra: '' });
  const [deleteTarget, setDeleteTarget] = useState<Store | null>(null);

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.from('stores').select('id, name, domain, extra_domains, is_active').order('name');
    if (err) setError(err.message); else { setError(null); setRows((data ?? []) as Store[]); }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  function parseExtra(raw: string): string[] | string {
    const list = raw.split(',').map(normalizeDomain).filter(Boolean);
    const bad = list.find((d) => !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(d));
    return bad ? `Geçersiz ek alan adı: ${bad}` : Array.from(new Set(list));
  }

  async function add() {
    const cleanDomain = normalizeDomain(domain);
    if (!name.trim() || !cleanDomain) { setError('Mağaza adı ve alan adı zorunludur.'); return; }
    if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(cleanDomain)) { setError('Alan adı geçersiz (örn. magaza.com).'); return; }
    const ex = parseExtra(extra);
    if (typeof ex === 'string') { setError(ex); return; }
    setBusy(true);
    const { error: err } = await supabase.from('stores').insert({ name: name.trim(), domain: cleanDomain, extra_domains: ex, is_active: true });
    setBusy(false);
    if (err) { setError(err.message.includes('duplicate') ? 'Bu alan adı zaten kayıtlı.' : err.message); return; }
    setName(''); setDomain(''); setExtra(''); setError(null); load();
  }

  async function toggle(s: Store) {
    const { data, error: err } = await supabase.from('stores').update({ is_active: !s.is_active }).eq('id', s.id).select('id');
    if (err || !data?.length) setError(err?.message ?? 'Güncellenemedi.'); else load();
  }

  function startEdit(s: Store) {
    setEditId(s.id);
    setDraft({ name: s.name, domain: s.domain, extra: (s.extra_domains ?? []).join(', ') });
  }

  async function saveEdit(s: Store) {
    const cleanDomain = normalizeDomain(draft.domain);
    if (!draft.name.trim() || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(cleanDomain)) { setError('Ad ve geçerli bir alan adı girin.'); return; }
    const ex = parseExtra(draft.extra);
    if (typeof ex === 'string') { setError(ex); return; }
    const { data, error: err } = await supabase.from('stores')
      .update({ name: draft.name.trim(), domain: cleanDomain, extra_domains: ex }).eq('id', s.id).select('id');
    if (err || !data?.length) { setError(err?.message ?? 'Güncellenemedi.'); return; }
    setEditId(null); setError(null); load();
  }

  // Silme, etkilenen ürünler gösterilip onay alındıktan sonra yapılır (DeleteImpactDialog).
  async function removeConfirmed(s: Store) {
    const { data, error: err } = await supabase.from('stores').delete().eq('id', s.id).select('id');
    if (err || !data?.length) throw new Error(err?.message ?? 'Silinemedi.');
    setDeleteTarget(null);
    setError(null);
    load();
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="mb-1 font-display text-3xl">Mağazalar</h1>
        <p className="text-sm text-muted-foreground">Affiliate yönlendirmesi, mağazanın alan adına (veya ek alan adlarına) gelmelidir.</p>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}

      <Card>
        <CardHeader><CardTitle className="text-base">Yeni mağaza</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5"><Label htmlFor="sname">Mağaza adı</Label><Input id="sname" value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div className="space-y-1.5"><Label htmlFor="sdomain">Alan adı</Label><Input id="sdomain" value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="magaza.com" /></div>
          <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="sextra">Ek alan adları (isteğe bağlı, virgülle)</Label><Input id="sextra" value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="cdn.magaza.com, go.magaza.com" /></div>
          <div className="sm:col-span-2"><Button onClick={add} disabled={busy} className="gap-1"><Plus className="h-4 w-4" /> Ekle</Button></div>
        </CardContent>
      </Card>

      {loading ? <Loader2 className="h-6 w-6 animate-spin text-primary" /> : (
        <Card>
          <CardContent className="divide-y p-0">
            {rows.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">Henüz mağaza yok.</p>}
            {rows.map((s) => (
              <div key={s.id} className="px-4 py-3">
                {editId === s.id ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} aria-label="Mağaza adı" />
                    <Input value={draft.domain} onChange={(e) => setDraft({ ...draft, domain: e.target.value })} aria-label="Alan adı" />
                    <Input className="sm:col-span-2" value={draft.extra} onChange={(e) => setDraft({ ...draft, extra: e.target.value })} aria-label="Ek alan adları" />
                    <div className="flex gap-2 sm:col-span-2">
                      <Button size="sm" onClick={() => saveEdit(s)} className="gap-1"><Check className="h-3.5 w-3.5" /> Kaydet</Button>
                      <Button size="sm" variant="outline" onClick={() => setEditId(null)} className="gap-1"><X className="h-3.5 w-3.5" /> Vazgeç</Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{s.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{s.domain}{s.extra_domains?.length ? ` · ek: ${s.extra_domains.join(', ')}` : ''}</p>
                    </div>
                    <button type="button" onClick={() => toggle(s)} className={`rounded px-2.5 py-1 text-xs ${s.is_active ? 'bg-green-100 text-green-900' : 'bg-muted text-muted-foreground'}`}>
                      {s.is_active ? 'Aktif' : 'Pasif'}
                    </button>
                    <Button variant="ghost" size="icon" onClick={() => startEdit(s)} aria-label="Düzenle"><Pencil className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" onClick={() => setDeleteTarget(s)} aria-label="Sil"><Trash2 className="h-4 w-4 text-destructive" /></Button>
                  </div>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <DeleteImpactDialog
        open={deleteTarget !== null}
        kind="store"
        entityId={deleteTarget?.id ?? null}
        entityName={deleteTarget?.name ?? ''}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => (deleteTarget ? removeConfirmed(deleteTarget) : Promise.resolve())}
      />
    </div>
  );
}
