'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase/client';
import { LOCALES, LOCALE_NAMES, type Locale } from '@/lib/i18n/config';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Loader2 } from 'lucide-react';

export interface TField { key: string; label: string; multiline?: boolean; required?: boolean }

interface Props {
  table: string;
  parentColumn: string;
  parentId: string;
  fields: TField[];
}

/** Bir kaydın tüm dil çevirilerini düzenler. Boş bırakılan çeviri silinir ve İngilizce metin gösterilir. */
export function TranslationEditor({ table, parentColumn, parentId, fields }: Props) {
  const [rows, setRows] = useState<Record<string, Record<string, string | null>>>({});
  const [active, setActive] = useState<Locale>('en');
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const columns = fields.map((f) => f.key).join(',');

  async function load() {
    setLoading(true);
    const { data, error: err } = await supabase.from(table).select(`locale,${columns}`).eq(parentColumn, parentId);
    if (err) setError(err.message);
    const map: Record<string, Record<string, string | null>> = {};
    for (const row of (data ?? []) as unknown as Record<string, string | null>[]) map[String(row.locale)] = row;
    setRows(map);
    setLoading(false);
  }

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [parentId, table]);

  useEffect(() => {
    const row = rows[active] ?? {};
    setDraft(Object.fromEntries(fields.map((f) => [f.key, row[f.key] ?? ''])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, rows]);

  async function save() {
    setError(null);
    setMessage(null);
    const anyValue = fields.some((f) => draft[f.key]?.trim());
    setBusy(true);
    try {
      if (!anyValue) {
        const { error: delErr } = await supabase.from(table).delete().eq(parentColumn, parentId).eq('locale', active);
        if (delErr) throw delErr;
        setMessage('Çeviri kaldırıldı; bu dilde İngilizce metin gösterilecek.');
      } else {
        const missing = fields.filter((f) => f.required && !draft[f.key]?.trim());
        if (missing.length) throw new Error(`Zorunlu alan: ${missing.map((f) => f.label).join(', ')}`);
        const payload: Record<string, unknown> = { [parentColumn]: parentId, locale: active };
        for (const f of fields) payload[f.key] = draft[f.key]?.trim() || null;
        const { error: upErr } = await supabase.from(table).upsert(payload, { onConflict: `${parentColumn},locale` });
        if (upErr) throw upErr;
        setMessage(`${LOCALE_NAMES[active]} çevirisi kaydedildi.`);
      }
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : (e as { message?: string })?.message ?? 'Kaydedilemedi.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {LOCALES.map((l) => (
          <button
            key={l}
            type="button"
            onClick={() => setActive(l)}
            className={`rounded border px-2.5 py-1 text-xs transition-colors ${
              active === l ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-muted'
            }`}
          >
            {LOCALE_NAMES[l]}{rows[l] ? ' ✓' : ''}
          </button>
        ))}
      </div>
      {loading ? (
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      ) : (
        <div className="space-y-3">
          {fields.map((f) => (
            <div key={f.key} className="space-y-1.5">
              <Label htmlFor={`${table}-${f.key}-${active}`}>{f.label}{f.required ? ' *' : ''}</Label>
              {f.multiline ? (
                <Textarea id={`${table}-${f.key}-${active}`} rows={4} value={draft[f.key] ?? ''} onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })} />
              ) : (
                <Input id={`${table}-${f.key}-${active}`} value={draft[f.key] ?? ''} onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })} />
              )}
            </div>
          ))}
          <p className="text-xs text-muted-foreground">
            {active === 'en' ? 'İngilizce, çevirisi olmayan dillerde yedek metin olarak kullanılır.' : 'Boş bırakırsanız bu dilde İngilizce metin gösterilir.'}
          </p>
        </div>
      )}
      <div className="flex items-center gap-3">
        <Button type="button" onClick={save} disabled={busy || loading}>
          {busy ? 'Kaydediliyor…' : `${LOCALE_NAMES[active]} çevirisini kaydet`}
        </Button>
      </div>
      {message && <p className="text-sm text-green-700">{message}</p>}
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
