'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase/client';
import { productSlug, isValidHttpsUrl } from '@/lib/utils-extended';
import { callEdge, STATUS_LABEL, LINK_LABEL, MATCH_LABEL, REVIEW_LABEL } from '@/lib/admin-api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ImageManager, type ImageRow } from '@/components/admin/image-manager';
import { TranslationEditor } from '@/components/admin/translation-editor';
import { Loader2, Save, AlertCircle, SearchCheck, CheckCircle2, EyeOff, XCircle, Send, Globe, Rocket } from 'lucide-react';

const CURRENCIES = ['TRY', 'USD', 'EUR', 'GBP'];

interface Form {
  name: string; description: string; current_price: string; old_price: string; currency: string;
  brand_id: string; store_id: string; category_id: string; subcategory_id: string;
  color: string; size_variant: string; tags: string; product_url: string; affiliate_url: string; is_featured: boolean;
}

const EMPTY: Form = {
  name: '', description: '', current_price: '', old_price: '', currency: 'TRY',
  brand_id: '', store_id: '', category_id: '', subcategory_id: '',
  color: '', size_variant: '', tags: '', product_url: '', affiliate_url: '', is_featured: false,
};

interface CheckRow {
  id: string; checked_url: string; link_status: string; match_status: string | null; match_score: number | null;
  admin_review_status: string; tracking_warning: string | null; checked_at: string;
  match_details: Record<string, unknown> | null; final_url: string | null;
  redirect_chain: { url: string; status: number }[] | null;
}

type Busy = null | 'save' | 'check' | 'approve' | 'publish' | 'unpublish' | 'reject' | 'draft' | 'review';

function errorText(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (e && typeof e === 'object' && 'message' in e) return String((e as { message: unknown }).message);
  return 'Beklenmeyen bir hata oluştu.';
}

function parseTags(raw: string): string[] {
  return raw.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean).slice(0, 12);
}

export function ProductForm({ productId }: { productId?: string }) {
  const router = useRouter();
  const isEdit = Boolean(productId);

  const [form, setForm] = useState<Form>(EMPTY);
  const [status, setStatus] = useState<string>('draft');
  const [savedAffiliate, setSavedAffiliate] = useState('');
  const [images, setImages] = useState<ImageRow[]>([]);
  const [lastCheck, setLastCheck] = useState<CheckRow | null>(null);
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [subcategories, setSubcategories] = useState<{ id: string; name: string; category_id: string }[]>([]);
  const [stores, setStores] = useState<{ id: string; name: string }[]>([]);
  const [brands, setBrands] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(isEdit);
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const set = (key: keyof Form, value: string | boolean) => setForm((f) => ({ ...f, [key]: value }));

  const loadOptions = useCallback(async () => {
    const [cats, subs, storeRes, brandRes] = await Promise.all([
      supabase.from('categories').select('id, name').order('sort_order'),
      supabase.from('subcategories').select('id, name, category_id').order('sort_order'),
      supabase.from('stores').select('id, name').eq('is_active', true).order('name'),
      supabase.from('brands').select('id, name').order('name'),
    ]);
    setCategories(cats.data ?? []);
    setSubcategories(subs.data ?? []);
    setStores(storeRes.data ?? []);
    setBrands(brandRes.data ?? []);
  }, []);

  const loadProduct = useCallback(async () => {
    if (!productId) return;
    setLoading(true);
    const { data, error: err } = await supabase
      .from('products').select('*, product_images(id, url, storage_path, sort_order)')
      .eq('id', productId).maybeSingle();
    if (err || !data) {
      setError(err?.message ?? 'Ürün bulunamadı veya görüntüleme yetkiniz yok.');
      setLoading(false);
      return;
    }
    setForm({
      name: data.name ?? '', description: data.description ?? '',
      current_price: String(data.current_price ?? ''), old_price: data.old_price ? String(data.old_price) : '',
      currency: data.currency ?? 'TRY', brand_id: data.brand_id ?? '', store_id: data.store_id ?? '',
      category_id: data.category_id ?? '', subcategory_id: data.subcategory_id ?? '',
      color: data.color ?? '', size_variant: data.size_variant ?? '',
      tags: (data.tags ?? []).join(', '), product_url: data.product_url ?? '',
      affiliate_url: data.affiliate_url ?? '', is_featured: Boolean(data.is_featured),
    });
    setStatus(data.status);
    setSavedAffiliate(data.affiliate_url ?? '');
    setImages(((data.product_images ?? []) as ImageRow[]).sort((a, b) => a.sort_order - b.sort_order));
    const { data: latest } = await supabase.from('affiliate_link_checks').select('*')
      .eq('product_id', productId).order('checked_at', { ascending: false }).limit(1).maybeSingle();
    setLastCheck((latest as CheckRow | null) ?? null);
    setLoading(false);
  }, [productId]);

  useEffect(() => { loadOptions(); }, [loadOptions]);
  useEffect(() => { loadProduct(); }, [loadProduct]);

  const filteredSubs = useMemo(() => subcategories.filter((s) => s.category_id === form.category_id), [subcategories, form.category_id]);

  function validate(): string | null {
    if (!form.name.trim()) return 'Ürün adı zorunludur.';
    const price = Number(form.current_price);
    if (!form.current_price || !Number.isFinite(price) || price <= 0) return 'Sıfırdan büyük geçerli bir fiyat girin.';
    if (form.old_price && (!Number.isFinite(Number(form.old_price)) || Number(form.old_price) < price)) {
      return 'Önceki fiyat mevcut fiyattan düşük olamaz.';
    }
    if (!form.store_id) return 'Mağaza seçimi zorunludur.';
    if (!form.category_id) return 'Ana kategori seçimi zorunludur.';
    if (form.product_url && !isValidHttpsUrl(form.product_url.trim())) return 'Orijinal ürün adresi https:// ile başlayan geçerli bir adres olmalı.';
    if (form.affiliate_url && !isValidHttpsUrl(form.affiliate_url.trim())) return 'Affiliate bağlantısı https:// ile başlayan geçerli bir adres olmalı.';
    return null;
  }

  async function save() {
    const problem = validate();
    if (problem) { setError(problem); return; }
    setBusy('save');
    setError(null);
    setMessage(null);
    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      current_price: Number(form.current_price),
      old_price: form.old_price ? Number(form.old_price) : null,
      currency: form.currency,
      brand_id: form.brand_id || null,
      store_id: form.store_id || null,
      category_id: form.category_id || null,
      subcategory_id: form.subcategory_id || null,
      color: form.color.trim() || null,
      size_variant: form.size_variant.trim() || null,
      tags: parseTags(form.tags),
      product_url: form.product_url.trim() || null,
      affiliate_url: form.affiliate_url.trim() || null,
      is_featured: form.is_featured,
    };
    try {
      if (!isEdit) {
        const id = crypto.randomUUID();
        const { error: insErr } = await supabase.from('products').insert({ ...payload, id, slug: productSlug(payload.name), status: 'draft' });
        if (insErr) throw insErr;
        router.push(`/admin/urunler/${id}`);
        return;
      }
      const { data, error: upErr } = await supabase.from('products').update(payload).eq('id', productId!).select('id, status');
      if (upErr) throw upErr;
      if (!data || data.length === 0) throw new Error('Kayıt güncellenemedi. Ürün bulunamadı veya yetkiniz yok.');
      setMessage('Ürün kaydedildi.');
      await loadProduct();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(null);
    }
  }

  async function runCheck() {
    if (!productId) return;
    if (!savedAffiliate) { setError('Önce affiliate bağlantısını girip ürünü kaydedin.'); return; }
    if (form.affiliate_url.trim() !== savedAffiliate) { setError('Affiliate bağlantısında kaydedilmemiş değişiklik var. Önce kaydedin.'); return; }
    setBusy('check');
    setError(null);
    setMessage(null);
    try {
      await callEdge('check-affiliate-link', { product_id: productId });
      setMessage('Bağlantı kontrol edildi. Sonucu inceleyip onaylayın.');
      await loadProduct();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(null);
    }
  }

  async function reviewAction(action: 'approve-review' | 'publish' | 'unpublish' | 'reject-review' | 'set-draft' | 'set-in-review') {
    if (!productId) return;
    const key: Busy = action === 'approve-review' ? 'approve' : action === 'publish' ? 'publish' : action === 'unpublish' ? 'unpublish'
      : action === 'reject-review' ? 'reject' : 'review';
    if (action === 'unpublish' && !window.confirm('Ürün yayından kaldırılsın mı? Ziyaretçiler göremeyecek.')) return;
    setBusy(key);
    setError(null);
    setMessage(null);
    try {
      const res = await callEdge<{ message?: string }>('admin-review', {
        action, product_id: productId, check_id: lastCheck?.id,
      });
      setMessage(res.message ?? 'İşlem tamamlandı.');
      await loadProduct();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(null);
    }
  }

  async function setDraft() {
    if (!productId) return;
    await reviewAction('set-draft');
  }

  if (loading) return <Loader2 className="h-6 w-6 animate-spin text-primary" />;

  const savedMatches = form.affiliate_url.trim() === savedAffiliate;
  const checkCurrent = Boolean(lastCheck && lastCheck.checked_url === savedAffiliate);
  const linkOk = checkCurrent && lastCheck!.link_status === 'accessible' && lastCheck!.match_status !== 'mismatch';
  const canApprove = linkOk && lastCheck!.admin_review_status !== 'approved' && status !== 'published';
  const canPublish = checkCurrent && lastCheck!.admin_review_status === 'approved' && images.length > 0 && status !== 'published';
  const canReject = Boolean(lastCheck) && status !== 'published' && lastCheck!.admin_review_status !== 'rejected';
  const isPublished = status === 'published';
  const reasonText = lastCheck?.match_details
    ? (lastCheck.match_details.reason as string | undefined) ?? (lastCheck.match_details.error as string | undefined) ?? null
    : null;

  return (
    <div className="max-w-4xl space-y-6 pb-24">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="mb-1 font-display text-3xl">{isEdit ? 'Ürünü Düzenle' : 'Yeni Ürün Ekle'}</h1>
          <p className="text-sm text-muted-foreground">
            Durum: <span className="font-medium text-foreground">{isEdit ? (STATUS_LABEL[status] ?? status) : 'Taslak (kaydedince oluşur)'}</span>
          </p>
        </div>
        <Link href="/admin/urunler" className="text-sm text-muted-foreground hover:text-foreground">← Ürün listesi</Link>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {message && (
        <Alert className="border-green-300 bg-green-50 text-green-900">
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader><CardTitle>Ürün Fotoğrafları</CardTitle></CardHeader>
        <CardContent>
          {!isEdit ? (
            <p className="text-sm text-muted-foreground">Fotoğraf eklemek için önce ürünü kaydedin.</p>
          ) : (
            <ImageManager productId={productId!} images={images} onChange={setImages} />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Temel Bilgiler</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="name">Ürün adı (İngilizce önerilir) *</Label>
            <Input id="name" value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="Örn. Leather Shoulder Bag" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="description">Açıklama (İngilizce önerilir)</Label>
            <Textarea id="description" rows={4} value={form.description} onChange={(e) => set('description', e.target.value)} />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="price">Fiyat *</Label>
              <Input id="price" type="number" step="0.01" min="0" value={form.current_price} onChange={(e) => set('current_price', e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="oldPrice">Önceki fiyat</Label>
              <Input id="oldPrice" type="number" step="0.01" min="0" value={form.old_price} onChange={(e) => set('old_price', e.target.value)} placeholder="İsteğe bağlı" />
            </div>
            <div className="space-y-1.5">
              <Label>Para birimi</Label>
              <Select value={form.currency} onValueChange={(v) => set('currency', v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{CURRENCIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Mağaza *</Label>
              <Select value={form.store_id || undefined} onValueChange={(v) => set('store_id', v)}>
                <SelectTrigger><SelectValue placeholder="Seçin" /></SelectTrigger>
                <SelectContent>{stores.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Marka</Label>
              <Select value={form.brand_id || undefined} onValueChange={(v) => set('brand_id', v)}>
                <SelectTrigger><SelectValue placeholder="İsteğe bağlı" /></SelectTrigger>
                <SelectContent>{brands.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Ana kategori *</Label>
              <Select value={form.category_id || undefined} onValueChange={(v) => { set('category_id', v); set('subcategory_id', ''); }}>
                <SelectTrigger><SelectValue placeholder="Seçin" /></SelectTrigger>
                <SelectContent>{categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Alt kategori</Label>
              <Select value={form.subcategory_id || undefined} onValueChange={(v) => set('subcategory_id', v)} disabled={!form.category_id}>
                <SelectTrigger><SelectValue placeholder={form.category_id ? 'Seçin' : 'Önce ana kategori seçin'} /></SelectTrigger>
                <SelectContent>{filteredSubs.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="color">Renk (ör. Black, Tan)</Label>
              <Input id="color" value={form.color} onChange={(e) => set('color', e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="size">Beden / varyant</Label>
              <Input id="size" value={form.size_variant} onChange={(e) => set('size_variant', e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="tags">Etiketler (virgülle ayırın)</Label>
            <Input id="tags" value={form.tags} onChange={(e) => set('tags', e.target.value)} placeholder="tote, everyday, leather" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="productUrl">Mağazadaki ürün adresi (isteğe bağlı, https)</Label>
            <Input id="productUrl" value={form.product_url} onChange={(e) => set('product_url', e.target.value)} placeholder="https://magaza.com/urun" />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.is_featured} onChange={(e) => set('is_featured', e.target.checked)} />
            Editör seçimi olarak öne çıkar
          </label>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Affiliate Bağlantısı</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="affiliateUrl">Affiliate bağlantısı (yayın için zorunlu)</Label>
            <Input id="affiliateUrl" value={form.affiliate_url} onChange={(e) => set('affiliate_url', e.target.value)} placeholder="https://magaza.com/urun?aff=..." />
          </div>
          {isEdit && (
            <Button type="button" variant="outline" className="gap-2" onClick={runCheck} disabled={busy !== null || !savedMatches || !savedAffiliate}>
              {busy === 'check' ? <Loader2 className="h-4 w-4 animate-spin" /> : <SearchCheck className="h-4 w-4" />}
              Bağlantıyı kontrol et
            </Button>
          )}
          {!savedMatches && isEdit && <p className="text-xs text-amber-700">Bağlantıda kaydedilmemiş değişiklik var. Kontrol için önce kaydedin.</p>}
          {lastCheck ? (
            <div className="space-y-1.5 rounded border p-3 text-sm">
              <p><span className="font-medium">Son kontrol:</span> {new Date(lastCheck.checked_at).toLocaleString('tr-TR')}</p>
              <p><span className="font-medium">Bağlantı:</span> {LINK_LABEL[lastCheck.link_status] ?? lastCheck.link_status}</p>
              <p><span className="font-medium">Ürün eşleşmesi:</span> {lastCheck.match_status ? MATCH_LABEL[lastCheck.match_status] : '—'}
                {lastCheck.match_score !== null && ` (${lastCheck.match_score}/100)`}</p>
              <p><span className="font-medium">Yönetici onayı:</span> {REVIEW_LABEL[lastCheck.admin_review_status] ?? lastCheck.admin_review_status}</p>
              {lastCheck.final_url && <p className="break-all text-xs text-muted-foreground">Hedef: {lastCheck.final_url}</p>}
              {lastCheck.tracking_warning && <p className="text-amber-700">{lastCheck.tracking_warning}</p>}
              {reasonText && <p className="text-xs text-muted-foreground">{reasonText}</p>}
              {!checkCurrent && <p className="text-xs text-amber-700">Bu kontrol, şu anki bağlantıya ait değil. Yeniden kontrol edin.</p>}
            </div>
          ) : (
            isEdit && <p className="text-sm text-muted-foreground">Henüz kontrol edilmedi.</p>
          )}
          <p className="text-xs text-muted-foreground">Kontrol yalnızca bilgi verir. Yayın kararı her zaman sizindir.</p>
        </CardContent>
      </Card>

      {isEdit && (
        <Card>
          <CardHeader><CardTitle>İnceleme ve Yayın</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" className="gap-2" onClick={() => reviewAction('approve-review')} disabled={!canApprove || busy !== null}>
                {busy === 'approve' ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} Kontrolü onayla
              </Button>
              <Button type="button" className="gap-2" onClick={() => reviewAction('publish')} disabled={!canPublish || busy !== null}>
                {busy === 'publish' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Rocket className="h-4 w-4" />} Ürünü yayınla
              </Button>
              {isPublished && (
                <Button type="button" variant="outline" className="gap-2" onClick={() => reviewAction('unpublish')} disabled={busy !== null}>
                  {busy === 'unpublish' ? <Loader2 className="h-4 w-4 animate-spin" /> : <EyeOff className="h-4 w-4" />} Yayından kaldır
                </Button>
              )}
              <Button type="button" variant="outline" className="gap-2" onClick={() => reviewAction('reject-review')} disabled={!canReject || busy !== null}>
                {busy === 'reject' ? <Loader2 className="h-4 w-4 animate-spin" /> : <XCircle className="h-4 w-4" />} Reddet
              </Button>
            </div>
            <ul className="list-inside list-disc space-y-1 text-xs text-muted-foreground">
              <li>Yayın için: onaylı bir kontrol, en az bir fotoğraf, kategori ve mağaza gerekir.</li>
              <li>Yayındaki bir ürünün bağlantısı veya adı değişirse ürün otomatik olarak incelemeye alınır.</li>
            </ul>
          </CardContent>
        </Card>
      )}

      {isEdit && productId && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Globe className="h-4 w-4" /> Çeviriler</CardTitle>
          </CardHeader>
          <CardContent>
            <TranslationEditor
              table="product_translations"
              parentColumn="product_id"
              parentId={productId}
              fields={[
                { key: 'name', label: 'Ürün adı', required: true },
                { key: 'description', label: 'Açıklama', multiline: true },
              ]}
            />
          </CardContent>
        </Card>
      )}

      <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 px-4 py-3 backdrop-blur md:left-60">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-end gap-2">
          {isEdit && status !== 'draft' && (
            <Button type="button" variant="outline" className="gap-2" onClick={setDraft} disabled={busy !== null}>
              Taslağa al
            </Button>
          )}
          {isEdit && status !== 'in_review' && status !== 'published' && (
            <Button type="button" variant="outline" className="gap-2" onClick={() => reviewAction('set-in-review')} disabled={busy !== null}>
              <Send className="h-4 w-4" /> İncelemeye gönder
            </Button>
          )}
          <Button type="button" onClick={save} disabled={busy !== null} className="gap-2">
            {busy === 'save' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {isEdit ? 'Kaydet' : 'Taslak olarak kaydet'}
          </Button>
        </div>
      </div>
    </div>
  );
}
