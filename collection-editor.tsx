'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';
import { slugify } from '@/lib/utils-extended';
import { buildCollectionRpcArgs } from '@/lib/admin/save-payloads';
import { TranslationEditor } from '@/components/admin/translation-editor';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ArrowUp, ArrowDown, Loader2, Save } from 'lucide-react';

interface Product { id: string; name: string; status: string }

export function CollectionEditor({ collectionId }: { collectionId: string | null }) {
  const router = useRouter();
  const isNew = collectionId === null;
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [cover, setCover] = useState('');
  const [published, setPublished] = useState(false);
  const [order, setOrder] = useState<string[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const prodRes = await supabase.from('products').select('id, name, status').order('name');
      setProducts(prodRes.data ?? []);
      if (collectionId) {
        const [col, links] = await Promise.all([
          supabase.from('collections').select('*').eq('id', collectionId).maybeSingle(),
          supabase.from('collection_products').select('product_id, sort_order').eq('collection_id', collectionId).order('sort_order'),
        ]);
        if (col.data) {
          setTitle(col.data.title ?? '');
          setSlug(col.data.slug ?? '');
          setDescription(col.data.description ?? '');
          setCover(col.data.cover_image_url ?? '');
          setPublished(Boolean(col.data.is_published));
        } else setError('Koleksiyon bulunamadı.');
        setOrder((links.data ?? []).map((l) => l.product_id));
      }
      setLoading(false);
    })();
  }, [collectionId]);

  function toggle(id: string) {
    setOrder((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]));
  }
  function move(index: number, dir: -1 | 1) {
    const target = index + dir;
    if (target < 0 || target >= order.length) return;
    const next = [...order];
    [next[index], next[target]] = [next[target], next[index]];
    setOrder(next);
  }

  async function save() {
    setError(null);
    setMessage(null);
    if (!title.trim() || !slug.trim()) { setError('Koleksiyon adı ve adresi zorunludur.'); return; }
    setSaving(true);
    try {
      const id = collectionId ?? crypto.randomUUID();
      const values = {
        title: title.trim(),
        slug: slugify(slug),
        description: description.trim() || null,
        cover_image_url: cover.trim() || null,
        is_published: published,
      };
      // Koleksiyon satırı ve ürün bağlantıları TEK veritabanı işleminde kaydedilir:
      // herhangi bir adım hata verirse hiçbir şey değişmez (supabase/migrations/20261220100100_*).
      const { error: rpcErr } = await supabase.rpc('save_collection', buildCollectionRpcArgs({
        id,
        isNew,
        title: values.title,
        slug: values.slug,
        description: values.description,
        cover: values.cover_image_url,
        published: values.is_published,
        productIds: order,
      }));
      if (rpcErr) throw rpcErr;
      setMessage('Koleksiyon kaydedildi.');
      if (isNew) router.replace(`/admin/koleksiyonlar/${id}`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : (e as { message?: string })?.message;
      setError(msg?.includes('duplicate') ? 'Bu adres (slug) başka bir koleksiyonda kullanılıyor.' : msg ?? 'Kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Loader2 className="h-6 w-6 animate-spin text-primary" />;

  const byId = new Map(products.map((p) => [p.id, p]));

  return (
    <div className="max-w-4xl space-y-6 pb-16">
      <div>
        <h1 className="mb-1 font-display text-3xl">{isNew ? 'Yeni Koleksiyon' : 'Koleksiyonu Düzenle'}</h1>
      </div>
      {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
      {message && <Alert className="border-green-300 bg-green-50 text-green-900"><AlertDescription>{message}</AlertDescription></Alert>}

      <Card>
        <CardHeader><CardTitle>Temel bilgiler</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ctitle">Başlık (İngilizce önerilir) *</Label>
              <Input id="ctitle" value={title} onChange={(e) => { setTitle(e.target.value); if (isNew && !slug) setSlug(slugify(e.target.value)); }} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cslug">Adres (slug) *</Label>
              <Input id="cslug" value={slug} onChange={(e) => setSlug(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cdesc">Açıklama</Label>
            <Textarea id="cdesc" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ccover">Kapak görseli adresi (https)</Label>
            <Input id="ccover" value={cover} onChange={(e) => setCover(e.target.value)} placeholder="https://..." />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} /> Yayında
          </label>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Ürünler ({order.length})</CardTitle></CardHeader>
        <CardContent className="grid gap-6 md:grid-cols-2">
          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Koleksiyondaki sıra</p>
            {order.length === 0 && <p className="text-sm text-muted-foreground">Henüz ürün seçilmedi.</p>}
            <ol className="space-y-1.5">
              {order.map((id, i) => (
                <li key={id} className="flex items-center gap-2 rounded border px-2 py-1.5 text-sm">
                  <span className="w-6 text-muted-foreground">{i + 1}.</span>
                  <span className="min-w-0 flex-1 truncate">{byId.get(id)?.name ?? 'Silinmiş ürün'}</span>
                  <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Yukarı"><ArrowUp className="h-3.5 w-3.5" /></Button>
                  <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => move(i, 1)} disabled={i === order.length - 1} aria-label="Aşağı"><ArrowDown className="h-3.5 w-3.5" /></Button>
                  <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-destructive" onClick={() => toggle(id)}>Çıkar</Button>
                </li>
              ))}
            </ol>
          </div>
          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Tüm ürünler</p>
            <div className="max-h-80 space-y-1 overflow-auto rounded border p-2">
              {products.map((p) => (
                <label key={p.id} className="flex items-center gap-2 rounded px-1 py-1 text-sm hover:bg-muted">
                  <input type="checkbox" checked={order.includes(p.id)} onChange={() => toggle(p.id)} />
                  <span className="min-w-0 flex-1 truncate">{p.name}</span>
                  <span className="text-xs text-muted-foreground">{p.status === 'published' ? 'Yayında' : 'Yayında değil'}</span>
                </label>
              ))}
              {products.length === 0 && <p className="p-2 text-sm text-muted-foreground">Önce ürün ekleyin.</p>}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Yayında olmayan ürünler ziyaretçilere gösterilmez.</p>
          </div>
        </CardContent>
      </Card>

      {!isNew && collectionId && (
        <Card>
          <CardHeader><CardTitle>Çeviriler</CardTitle></CardHeader>
          <CardContent>
            <TranslationEditor table="collection_translations" parentColumn="collection_id" parentId={collectionId}
              fields={[{ key: 'title', label: 'Başlık', required: true }, { key: 'description', label: 'Açıklama', multiline: true }]} />
          </CardContent>
        </Card>
      )}

      <div className="flex justify-end">
        <Button onClick={save} disabled={saving} className="gap-2">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Kaydet
        </Button>
      </div>
    </div>
  );
}
