'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase/client';
import { PRODUCT_STATUS_LABELS, type ProductStatus } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Trash2, Pencil, Loader2, PlusCircle, ChevronLeft, ChevronRight } from 'lucide-react';

const PAGE_SIZE = 25;

const STATUS_CLASS: Record<ProductStatus, string> = {
  draft: 'bg-muted text-foreground',
  in_review: 'bg-amber-100 text-amber-900',
  pending_approval: 'bg-blue-100 text-blue-900',
  published: 'bg-green-100 text-green-900',
  inactive: 'bg-neutral-200 text-neutral-700',
  rejected: 'bg-red-100 text-red-900',
};

interface Row {
  id: string; name: string; slug: string; current_price: number; currency: string; status: ProductStatus;
  stores: { name: string } | null; categories: { name: string } | null; product_images: { url: string; sort_order: number }[];
}

export default function AdminProductsPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    let query = supabase
      .from('products')
      .select('id, name, slug, current_price, currency, status, stores(name), categories(name), product_images(url, sort_order)', { count: 'exact' })
      .order('created_at', { ascending: false })
      .range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1);
    if (search.trim()) query = query.ilike('name', `%${search.trim()}%`);
    if (status !== 'all') query = query.eq('status', status);
    const { data, error: err, count: total } = await query;
    if (err) setError(err.message);
    else {
      setError(null);
      setRows((data ?? []) as unknown as Row[]);
      setCount(total ?? 0);
    }
    setLoading(false);
  }, [page, search, status]);

  useEffect(() => { load(); }, [load]);

  async function deleteProduct(row: Row) {
    if (!window.confirm(`"${row.name}" silinsin mi? Bu işlem geri alınamaz.`)) return;
    setBusyId(row.id);
    setError(null);
    try {
      const { data: imgs, error: imgErr } = await supabase.from('product_images').select('storage_path').eq('product_id', row.id);
      if (imgErr) throw imgErr;
      // Önce ürün kaydı: silinemezse görseller de gitmez.
      const { data, error: delErr } = await supabase.from('products').delete().eq('id', row.id).select('id');
      if (delErr) throw delErr;
      if (!data?.length) throw new Error('Ürün silinemedi. Yetkinizi kontrol edin.');
      const paths = (imgs ?? []).map((i) => i.storage_path);
      if (paths.length) {
        const { error: stErr } = await supabase.storage.from('product-images').remove(paths);
        if (stErr) setError(`Ürün silindi ancak bazı görsel dosyaları kaldırılamadı: ${stErr.message}`);
      }
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Silme başarısız.');
    } finally {
      setBusyId(null);
    }
  }

  const pages = Math.max(1, Math.ceil(count / PAGE_SIZE));

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="mb-1 font-display text-3xl">Ürünler</h1>
          <p className="text-sm text-muted-foreground">{count} ürün</p>
        </div>
        <Link href="/admin/urunler/yeni">
          <Button className="gap-1.5"><PlusCircle className="h-4 w-4" /> Yeni Ürün Ekle</Button>
        </Link>
      </div>

      {error && <p className="mb-4 text-sm text-destructive">{error}</p>}

      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <Input placeholder="Ürün adına göre ara…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} className="sm:max-w-xs" />
        <Select value={status} onValueChange={(v) => { setStatus(v); setPage(0); }}>
          <SelectTrigger className="sm:w-48"><SelectValue placeholder="Durum" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tüm durumlar</SelectItem>
            {Object.entries(PRODUCT_STATUS_LABELS).map(([value, label]) => (
              <SelectItem key={value} value={value}>{label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      ) : rows.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">Kriterlere uyan ürün bulunamadı.</div>
      ) : (
        <div className="space-y-2">
          {rows.map((p) => {
            const thumb = [...(p.product_images ?? [])].sort((a, b) => a.sort_order - b.sort_order)[0]?.url;
            return (
              <Card key={p.id} className="flex flex-wrap items-center gap-3 p-3 sm:flex-nowrap">
                <div className="h-14 w-14 shrink-0 overflow-hidden rounded bg-muted">
                  {thumb ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={thumb} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-muted-foreground">Yok</div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{p.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {p.stores?.name ?? 'Mağaza yok'} · {p.categories?.name ?? 'Kategori yok'} · {p.current_price} {p.currency}
                  </p>
                </div>
                <Badge className={`${STATUS_CLASS[p.status]} shrink-0`} variant="secondary">{PRODUCT_STATUS_LABELS[p.status]}</Badge>
                <div className="flex shrink-0 gap-1">
                  <Link href={`/admin/urunler/${p.id}`}>
                    <Button variant="outline" size="icon" aria-label="Düzenle"><Pencil className="h-4 w-4" /></Button>
                  </Link>
                  <Button variant="outline" size="icon" onClick={() => deleteProduct(p)} disabled={busyId !== null} aria-label="Sil">
                    {busyId === p.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4 text-destructive" />}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {count > PAGE_SIZE && (
        <div className="mt-6 flex items-center justify-center gap-3 text-sm">
          <Button variant="outline" size="icon" onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0} aria-label="Önceki sayfa"><ChevronLeft className="h-4 w-4" /></Button>
          <span>{page + 1} / {pages}</span>
          <Button variant="outline" size="icon" onClick={() => setPage((p) => Math.min(pages - 1, p + 1))} disabled={page >= pages - 1} aria-label="Sonraki sayfa"><ChevronRight className="h-4 w-4" /></Button>
        </div>
      )}
    </div>
  );
}
