'use client';

import { useRef, useState } from 'react';
import { supabase } from '@/lib/supabase/client';
import { callEdge } from '@/lib/admin-api';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Star, Trash2, Loader2, Upload, AlertCircle, ChevronLeft, ChevronRight } from 'lucide-react';

export interface ImageRow { id: string; url: string; storage_path: string; sort_order: number }

const ACCEPT = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_SOURCE_BYTES = 25 * 1024 * 1024;
const MAX_EDGE = 2000;

/** Telefon fotoğrafları 5 MB sınırını aşabildiği için yüklemeden önce tarayıcıda küçültülür ve JPEG'e çevrilir. */
async function toJpeg(file: File): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error(`"${file.name}" işlenemedi. JPG veya PNG olarak kaydedip yeniden deneyin.`);
  }
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Görsel işlenemedi.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Görsel dönüştürülemedi.'))), 'image/jpeg', 0.9),
  );
}

interface Props {
  productId: string;
  images: ImageRow[];
  onChange: (rows: ImageRow[]) => void;
}

export function ImageManager({ productId, images, onChange }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const sorted = [...images].sort((a, b) => a.sort_order - b.sort_order);

  async function persistOrder(list: ImageRow[]) {
    const updated = list.map((img, i) => ({ ...img, sort_order: i }));
    const results = await Promise.all(
      updated.map((img) => supabase.from('product_images').update({ sort_order: img.sort_order }).eq('id', img.id).select('id')),
    );
    const failed = results.find((r) => r.error || !r.data?.length);
    if (failed) throw new Error(failed.error?.message ?? 'Sıralama kaydedilemedi.');
    onChange(updated);
  }

  async function uploadFiles(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    setBusy('upload');
    let current = sorted;
    try {
      for (const file of Array.from(files)) {
        if (!ACCEPT.includes(file.type)) throw new Error(`"${file.name}" desteklenmiyor. JPG, PNG veya WebP yükleyin.`);
        if (file.size > MAX_SOURCE_BYTES) throw new Error(`"${file.name}" çok büyük (25 MB üzeri).`);
        const blob = await toJpeg(file);
        const form = new FormData();
        form.append('file', new File([blob], 'gorsel.jpg', { type: 'image/jpeg' }));
        form.append('product_id', productId);
        const uploaded = await callEdge<{ path: string; url: string }>('admin-products', form);

        const { data, error: dbErr } = await supabase
          .from('product_images')
          .insert({ product_id: productId, storage_path: uploaded.path, url: uploaded.url, sort_order: current.length })
          .select('id, url, storage_path, sort_order')
          .maybeSingle();
        if (dbErr || !data) {
          await supabase.storage.from('product-images').remove([uploaded.path]);
          throw new Error(dbErr?.message ?? 'Görsel kaydı oluşturulamadı.');
        }
        current = [...current, data as ImageRow];
        onChange(current);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Yükleme başarısız.');
    } finally {
      setBusy(null);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  async function removeImage(img: ImageRow) {
    if (!window.confirm('Bu fotoğraf silinsin mi?')) return;
    setError(null);
    setBusy(`delete:${img.id}`);
    try {
      // Önce veritabanı kaydı: kayıt silinemezse dosya da gitmez.
      const { data, error: dbErr } = await supabase.from('product_images').delete().eq('id', img.id).select('id');
      if (dbErr) throw dbErr;
      if (!data?.length) throw new Error('Görsel kaydı silinemedi.');
      const { error: stErr } = await supabase.storage.from('product-images').remove([img.storage_path]);
      if (stErr) throw new Error(`Kayıt silindi ancak dosya silinemedi: ${stErr.message}`);
      await persistOrder(sorted.filter((i) => i.id !== img.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Silme başarısız.');
    } finally {
      setBusy(null);
    }
  }

  async function move(index: number, dir: -1 | 1) {
    const target = index + dir;
    if (target < 0 || target >= sorted.length) return;
    const list = [...sorted];
    [list[index], list[target]] = [list[target], list[index]];
    await reorder(list);
  }

  async function makeMain(index: number) {
    const list = [...sorted];
    const [item] = list.splice(index, 1);
    list.unshift(item);
    await reorder(list);
  }

  async function reorder(list: ImageRow[]) {
    setError(null);
    setBusy('move');
    try {
      await persistOrder(list);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Sıralama kaydedilemedi.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-3">
      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
        {sorted.map((img, idx) => (
          <div key={img.id} className="group relative aspect-square overflow-hidden rounded border bg-muted">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={img.url} alt={`Ürün görseli ${idx + 1}`} className="h-full w-full object-cover" />
            {idx === 0 && (
              <span className="absolute left-1 top-1 flex items-center gap-1 rounded bg-primary px-1.5 py-0.5 text-[10px] text-primary-foreground">
                <Star className="h-2.5 w-2.5 fill-current" /> Ana
              </span>
            )}
            <div className="absolute inset-x-0 bottom-0 flex justify-center gap-1 bg-black/60 p-1 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100">
              {idx !== 0 && (
                <Button type="button" variant="ghost" size="icon" className="h-7 w-7 text-white hover:text-white" onClick={() => makeMain(idx)} aria-label="Ana fotoğraf yap" disabled={busy !== null}>
                  <Star className="h-3.5 w-3.5" />
                </Button>
              )}
              <Button type="button" variant="ghost" size="icon" className="h-7 w-7 text-white hover:text-white" onClick={() => move(idx, -1)} disabled={idx === 0 || busy !== null} aria-label="Sola taşı">
                <ChevronLeft className="h-3.5 w-3.5" />
              </Button>
              <Button type="button" variant="ghost" size="icon" className="h-7 w-7 text-white hover:text-white" onClick={() => move(idx, 1)} disabled={idx === sorted.length - 1 || busy !== null} aria-label="Sağa taşı">
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
              <Button type="button" variant="ghost" size="icon" className="h-7 w-7 text-white hover:text-white" onClick={() => removeImage(img)} disabled={busy !== null} aria-label="Sil">
                {busy === `delete:${img.id}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
              </Button>
            </div>
          </div>
        ))}
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy !== null}
          className="flex aspect-square flex-col items-center justify-center gap-1 rounded border border-dashed text-muted-foreground transition-colors hover:border-primary hover:text-primary"
        >
          {busy === 'upload' ? <Loader2 className="h-5 w-5 animate-spin" /> : <Upload className="h-5 w-5" />}
          <span className="text-xs">{busy === 'upload' ? 'Yükleniyor…' : 'Fotoğraf ekle'}</span>
        </button>
      </div>
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={(e) => uploadFiles(e.target.files)} />
      <p className="text-xs text-muted-foreground">JPG, PNG veya WebP. Büyük fotoğraflar yüklemeden önce otomatik küçültülür. İlk fotoğraf ana fotoğraftır.</p>
    </div>
  );
}
