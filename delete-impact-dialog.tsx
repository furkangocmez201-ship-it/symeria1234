'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase/client';
import { PRODUCT_STATUS_LABELS, type ProductStatus } from '@/lib/types';
import {
  fetchAffectedProducts,
  summarizeImpact,
  type AffectedProduct,
  type ImpactKind,
} from '@/lib/admin/delete-impact';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertTriangle, Loader2 } from 'lucide-react';

const SHOWN = 10;

interface Props {
  open: boolean;
  kind: ImpactKind;
  entityId: string | null;
  entityName: string;
  /** Kategori silinirken: silinecek alt kategorilerin kimlikleri. */
  subcategoryIds?: string[];
  /** Ek bilgi (ör. alt kategorilerin de silineceği). */
  note?: string;
  onCancel: () => void;
  /** Silme işlemini yapar; hata olursa istisna fırlatmalıdır (iletişim kutusunda gösterilir). */
  onConfirm: () => Promise<void>;
}

export function DeleteImpactDialog({ open, kind, entityId, entityName, subcategoryIds, note, onCancel, onConfirm }: Props) {
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [products, setProducts] = useState<AffectedProduct[]>([]);
  const [truncated, setTruncated] = useState(false);
  const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const subKey = (subcategoryIds ?? []).join(',');

  useEffect(() => {
    if (!open || !entityId) return;
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    setActionError(null);
    setAck(false);
    setProducts([]);
    (async () => {
      try {
        const r = await fetchAffectedProducts(supabase, kind, entityId, { subcategoryIds: subKey ? subKey.split(',') : [] });
        if (cancelled) return;
        setProducts(r.products);
        setTruncated(r.truncated);
      } catch (e) {
        if (!cancelled) setLoadError(e instanceof Error ? e.message : 'Etkilenen ürünler alınamadı.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [open, kind, entityId, subKey, attempt]);

  const summary = summarizeImpact(kind, products);
  const needsAck = summary.willLeaveLive > 0;
  const canDelete = !loading && !loadError && !busy && (!needsAck || ack);

  async function confirm() {
    setBusy(true);
    setActionError(null);
    try {
      await onConfirm();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Silinemedi.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o && !busy) onCancel(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>&quot;{entityName}&quot; silinsin mi?</DialogTitle>
          <DialogDescription>Silmeden önce bu işlemden etkilenecek ürünleri kontrol edin.</DialogDescription>
        </DialogHeader>

        {loading && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Etkilenen ürünler hesaplanıyor…
          </p>
        )}

        {loadError && (
          <div className="space-y-2 rounded border border-destructive/40 p-3 text-sm text-destructive">
            <p>Etkilenen ürünler alınamadı, bu yüzden silme engellendi: {loadError}</p>
            <Button size="sm" variant="outline" onClick={() => setAttempt((a) => a + 1)}>Yeniden dene</Button>
          </div>
        )}

        {!loading && !loadError && (
          <div className="space-y-3 text-sm">
            {note && <p>{note}</p>}
            <ul className="list-disc space-y-1 pl-5">
              {summary.consequences.map((c) => <li key={c}>{c}</li>)}
            </ul>
            {truncated && <p className="text-xs text-muted-foreground">Liste ilk {products.length} ürünle sınırlıdır; gerçek sayı daha yüksek olabilir.</p>}

            {products.length > 0 && (
              <ul className="divide-y rounded border">
                {products.slice(0, SHOWN).map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 px-3 py-2">
                    <span className="truncate">{p.name}</span>
                    <span className={`shrink-0 rounded px-2 py-0.5 text-xs ${p.status === 'published' ? 'bg-green-100 text-green-900' : 'bg-muted text-muted-foreground'}`}>
                      {PRODUCT_STATUS_LABELS[p.status as ProductStatus] ?? p.status}
                    </span>
                  </li>
                ))}
                {products.length > SHOWN && (
                  <li className="px-3 py-2 text-xs text-muted-foreground">ve {products.length - SHOWN} ürün daha</li>
                )}
              </ul>
            )}

            {needsAck && (
              <label className="flex items-start gap-2 rounded border border-amber-300 bg-amber-50 p-3 text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span className="flex-1">
                  <input type="checkbox" className="mr-2 align-middle" checked={ack} onChange={(e) => setAck(e.target.checked)} />
                  Yayındaki {summary.willLeaveLive} ürünün sitede görünmez olacağını anlıyorum.
                </span>
              </label>
            )}
          </div>
        )}

        {actionError && <p className="text-sm text-destructive">{actionError}</p>}

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={onCancel} disabled={busy}>Vazgeç</Button>
          <Button variant="destructive" onClick={confirm} disabled={!canDelete}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Yine de sil'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
