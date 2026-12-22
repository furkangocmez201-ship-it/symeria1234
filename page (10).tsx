'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Loader2 } from 'lucide-react';

interface Img { id: string; url: string; sort_order: number; product_id: string; products: { name: string } | null }

export default function MediaPage() {
  const [items, setItems] = useState<Img[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');

  useEffect(() => {
    (async () => {
      const { data, error: err } = await supabase
        .from('product_images').select('id, url, sort_order, product_id, products(name)')
        .order('created_at', { ascending: false }).limit(300);
      if (err) setError(err.message); else setItems((data ?? []) as unknown as Img[]);
      setLoading(false);
    })();
  }, []);

  const shown = items.filter((i) => !q.trim() || (i.products?.name ?? '').toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="mb-1 font-display text-3xl">Medya Kütüphanesi</h1>
          <p className="text-sm text-muted-foreground">Tüm ürün görselleri. Görselleri eklemek ve sıralamak için ürünün düzenleme ekranını kullanın.</p>
        </div>
        <Input placeholder="Ürün adına göre filtrele" value={q} onChange={(e) => setQ(e.target.value)} className="sm:max-w-xs" />
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      {loading ? <Loader2 className="h-6 w-6 animate-spin text-primary" /> : (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {shown.map((img) => (
            <Link key={img.id} href={`/admin/urunler/${img.product_id}`} className="group block">
              <Card className="overflow-hidden">
                <CardContent className="p-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img.url} alt={img.products?.name ?? 'Ürün görseli'} className="aspect-square w-full object-cover transition-transform group-hover:scale-105" />
                </CardContent>
              </Card>
              <p className="mt-1 truncate text-xs text-muted-foreground">{img.products?.name ?? 'Ürün silinmiş'}</p>
            </Link>
          ))}
          {shown.length === 0 && <p className="col-span-full py-10 text-center text-sm text-muted-foreground">Görsel bulunamadı.</p>}
        </div>
      )}
    </div>
  );
}
