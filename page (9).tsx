'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase/client';
import type { Brand } from '@/lib/types';
import { DeleteImpactDialog } from '@/components/admin/delete-impact-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Trash2, Plus, Loader2 } from 'lucide-react';

export default function BrandsPage() {
  const [brands, setBrands] = useState<Brand[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newBrand, setNewBrand] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Brand | null>(null);

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.from('brands').select('*').order('name');
    if (err) setError(err.message); else { setBrands(data); setError(null); }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  async function addBrand() {
    if (!newBrand.trim()) return;
    setSaving(true);
    const { error: err } = await supabase.from('brands').insert({ name: newBrand.trim() });
    if (err) setError(err.message); else setNewBrand('');
    setSaving(false);
    load();
  }

  // Silme, etkilenen ürünler gösterilip onay alındıktan sonra yapılır (DeleteImpactDialog).
  async function deleteBrandConfirmed(b: Brand) {
    const { data, error: err } = await supabase.from('brands').delete().eq('id', b.id).select('id');
    if (err || !data?.length) throw new Error(err?.message ?? 'Silinemedi.');
    setDeleteTarget(null);
    setError(null);
    load();
  }

  if (loading) return <Loader2 className="h-6 w-6 animate-spin text-primary" />;

  return (
    <div className="max-w-lg">
      <h1 className="font-display text-3xl mb-1">Markalar</h1>
      <p className="text-muted-foreground text-sm mb-6">Ürünlerde kullanılacak markalar</p>
      {error && <p className="text-destructive text-sm mb-4">{error}</p>}
      <Card>
        <CardHeader><CardTitle>Marka Listesi</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input placeholder="Marka adı" value={newBrand} onChange={(e) => setNewBrand(e.target.value)} />
            <Button onClick={addBrand} disabled={saving || !newBrand.trim()} className="gap-1 shrink-0">
              <Plus className="h-4 w-4" /> Ekle
            </Button>
          </div>
          <div className="divide-y">
            {brands.map((b) => (
              <div key={b.id} className="flex items-center py-2">
                <p className="flex-1 text-sm">{b.name}</p>
                <Button variant="ghost" size="icon" onClick={() => setDeleteTarget(b)} aria-label="Sil">
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            ))}
            {brands.length === 0 && <p className="text-sm text-muted-foreground py-4 text-center">Henüz marka eklenmemiş.</p>}
          </div>
        </CardContent>
      </Card>

      <DeleteImpactDialog
        open={deleteTarget !== null}
        kind="brand"
        entityId={deleteTarget?.id ?? null}
        entityName={deleteTarget?.name ?? ''}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => (deleteTarget ? deleteBrandConfirmed(deleteTarget) : Promise.resolve())}
      />
    </div>
  );
}
