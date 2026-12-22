'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase/client';
import { buildArticleRpcArgs } from '@/lib/admin/save-payloads';
import { LOCALES, LOCALE_NAMES, type Locale } from '@/lib/i18n/config';
import { TranslationEditor } from '@/components/admin/translation-editor';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ArrowUp, ArrowDown, Trash2, Loader2, Save, Type, AlignLeft, Image as ImageIcon, Package } from 'lucide-react';

type BlockType = 'heading' | 'paragraph' | 'image' | 'product';
interface Block { id: string; block_type: BlockType; content: string; image_url: string; product_id: string; sort_order: number }
interface Product { id: string; name: string }

const TEXT_TYPES: BlockType[] = ['heading', 'paragraph'];

export function ArticleEditor({ articleId }: { articleId: string }) {
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [cover, setCover] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState<'draft' | 'published'>('draft');
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [activeLocale, setActiveLocale] = useState<Locale>('en');
  const [blockTranslations, setBlockTranslations] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const [art, blk, prods] = await Promise.all([
        supabase.from('articles').select('*').eq('id', articleId).maybeSingle(),
        supabase.from('article_blocks').select('*').eq('article_id', articleId).order('sort_order'),
        supabase.from('products').select('id, name').order('name'),
      ]);
      if (art.error || !art.data) setError(art.error?.message ?? 'Yazı bulunamadı.');
      else {
        setTitle(art.data.title ?? '');
        setSlug(art.data.slug ?? '');
        setExcerpt(art.data.excerpt ?? '');
        setCover(art.data.cover_image_url ?? '');
        setCategory(art.data.article_category ?? '');
        setStatus(art.data.status);
      }
      setBlocks(((blk.data ?? []) as Block[]).map((b) => ({ ...b, content: b.content ?? '', image_url: b.image_url ?? '', product_id: b.product_id ?? '' })));
      setProducts(prods.data ?? []);
      setLoading(false);
    })();
  }, [articleId]);

  useEffect(() => {
    if (activeLocale === 'en' || blocks.length === 0) { setBlockTranslations({}); return; }
    (async () => {
      const { data } = await supabase.from('article_block_translations').select('block_id, content')
        .eq('locale', activeLocale).in('block_id', blocks.map((b) => b.id));
      setBlockTranslations(Object.fromEntries((data ?? []).map((r) => [r.block_id, r.content ?? ''])));
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeLocale, blocks.length]);

  function addBlock(type: BlockType) {
    const next: Block = { id: crypto.randomUUID(), block_type: type, content: '', image_url: '', product_id: '', sort_order: blocks.length };
    setBlocks([...blocks, next]);
  }
  function updateBlock(id: string, patch: Partial<Block>) {
    setBlocks((bs) => bs.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  }
  function removeBlock(id: string) {
    setBlocks((bs) => bs.filter((b) => b.id !== id));
    if (!id.startsWith('new-')) setRemoved((r) => [...r, id]);
  }
  function moveBlock(index: number, dir: -1 | 1) {
    const target = index + dir;
    if (target < 0 || target >= blocks.length) return;
    const next = [...blocks];
    [next[index], next[target]] = [next[target], next[index]];
    setBlocks(next);
  }

  async function save(nextStatus?: 'draft' | 'published') {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      if (!title.trim() || !slug.trim()) throw new Error('Başlık ve adres (slug) zorunludur.');
      const finalStatus = nextStatus ?? status;
      // Yazı satırı, silinen bloklar, blok upsert'i ve çeviriler TEK veritabanı işleminde kaydedilir:
      // herhangi bir adım hata verirse hiçbir şey değişmez (supabase/migrations/20261220100100_*).
      const { error: rpcErr } = await supabase.rpc('save_article_content', buildArticleRpcArgs({
        articleId,
        title,
        slug,
        excerpt,
        cover,
        category,
        status: finalStatus,
        blocks,
        removed,
        activeLocale,
        blockTranslations,
        textTypes: TEXT_TYPES,
      }));
      if (rpcErr) throw rpcErr;
      setRemoved([]);

      setStatus(finalStatus);
      setMessage(finalStatus === 'published' ? 'Yazı yayında.' : 'Yazı kaydedildi.');
    } catch (e) {
      const msg = e instanceof Error ? e.message : (e as { message?: string })?.message;
      setError(msg ?? 'Kaydedilemedi.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Loader2 className="h-6 w-6 animate-spin text-primary" />;

  const isEnglish = activeLocale === 'en';

  return (
    <div className="max-w-4xl space-y-6 pb-16">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="mb-1 font-display text-3xl">{title || 'Dergi yazısı'}</h1>
          <p className="text-sm text-muted-foreground">Durum: {status === 'published' ? 'Yayında' : 'Taslak'}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/dergi" className="self-center text-sm text-muted-foreground hover:text-foreground">← Yazılar</Link>
          {status === 'published' ? (
            <>
              <a href={`/en/dergi/${slug}`} target="_blank" rel="noopener" className="self-center text-sm underline">Sitede görüntüle</a>
              <Button variant="outline" onClick={() => save('draft')} disabled={busy}>Yayından kaldır</Button>
            </>
          ) : (
            <Button onClick={() => save('published')} disabled={busy}>Yayınla</Button>
          )}
        </div>
      </div>

      {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
      {message && <Alert className="border-green-300 bg-green-50 text-green-900"><AlertDescription>{message}</AlertDescription></Alert>}

      <Card>
        <CardHeader><CardTitle>Yazı bilgileri (İngilizce önerilir)</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="atitle">Başlık *</Label>
              <Input id="atitle" value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="aslug">Adres (slug) *</Label>
              <Input id="aslug" value={slug} onChange={(e) => setSlug(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="acat">Kategori etiketi</Label>
              <Input id="acat" value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Style Guide" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="acover">Kapak görseli adresi (https)</Label>
              <Input id="acover" value={cover} onChange={(e) => setCover(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="aexcerpt">Kısa özet</Label>
            <Textarea id="aexcerpt" rows={2} value={excerpt} onChange={(e) => setExcerpt(e.target.value)} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>İçerik blokları</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted-foreground">Düzenlenen dil:</span>
            <select
              className="rounded border bg-background px-2 py-1 text-sm"
              value={activeLocale}
              onChange={(e) => setActiveLocale(e.target.value as Locale)}
            >
              {LOCALES.map((l) => <option key={l} value={l}>{LOCALE_NAMES[l]}</option>)}
            </select>
            {!isEnglish && <span className="text-xs text-muted-foreground">Metin alanları bu dilin çevirisidir; boş bırakılırsa İngilizce gösterilir.</span>}
          </div>

          {blocks.length === 0 && <p className="text-sm text-muted-foreground">Henüz blok yok. Aşağıdan ekleyin.</p>}

          {blocks.map((b, i) => (
            <div key={b.id} className="space-y-2 rounded border p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {b.block_type === 'heading' ? 'Başlık' : b.block_type === 'paragraph' ? 'Paragraf' : b.block_type === 'image' ? 'Görsel' : 'Ürün'}
                </span>
                <div className="flex gap-1">
                  <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => moveBlock(i, -1)} disabled={i === 0} aria-label="Yukarı"><ArrowUp className="h-3.5 w-3.5" /></Button>
                  <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => moveBlock(i, 1)} disabled={i === blocks.length - 1} aria-label="Aşağı"><ArrowDown className="h-3.5 w-3.5" /></Button>
                  <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => removeBlock(b.id)} aria-label="Bloğu sil"><Trash2 className="h-3.5 w-3.5 text-destructive" /></Button>
                </div>
              </div>
              {TEXT_TYPES.includes(b.block_type) && (
                isEnglish ? (
                  <Textarea rows={b.block_type === 'heading' ? 1 : 4} value={b.content} onChange={(e) => updateBlock(b.id, { content: e.target.value })} />
                ) : (
                  <>
                    <p className="rounded bg-muted/50 p-2 text-xs text-muted-foreground">Kaynak (İngilizce): {b.content || '—'}</p>
                    <Textarea rows={b.block_type === 'heading' ? 1 : 4} value={blockTranslations[b.id] ?? ''} onChange={(e) => setBlockTranslations({ ...blockTranslations, [b.id]: e.target.value })} />
                  </>
                )
              )}
              {b.block_type === 'image' && (
                <Input placeholder="https://..." value={b.image_url} onChange={(e) => updateBlock(b.id, { image_url: e.target.value })} />
              )}
              {b.block_type === 'product' && (
                <select className="w-full rounded border bg-background px-2 py-2 text-sm" value={b.product_id} onChange={(e) => updateBlock(b.id, { product_id: e.target.value })}>
                  <option value="">Ürün seçin</option>
                  {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              )}
            </div>
          ))}

          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" className="gap-1" onClick={() => addBlock('heading')}><Type className="h-3.5 w-3.5" /> Başlık</Button>
            <Button type="button" variant="outline" size="sm" className="gap-1" onClick={() => addBlock('paragraph')}><AlignLeft className="h-3.5 w-3.5" /> Paragraf</Button>
            <Button type="button" variant="outline" size="sm" className="gap-1" onClick={() => addBlock('image')}><ImageIcon className="h-3.5 w-3.5" /> Görsel</Button>
            <Button type="button" variant="outline" size="sm" className="gap-1" onClick={() => addBlock('product')}><Package className="h-3.5 w-3.5" /> Ürün</Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Başlık ve özet çevirileri</CardTitle></CardHeader>
        <CardContent>
          <TranslationEditor table="article_translations" parentColumn="article_id" parentId={articleId}
            fields={[{ key: 'title', label: 'Başlık', required: true }, { key: 'excerpt', label: 'Kısa özet', multiline: true }]} />
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={() => save()} disabled={busy} className="gap-2">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Kaydet
        </Button>
      </div>
    </div>
  );
}
