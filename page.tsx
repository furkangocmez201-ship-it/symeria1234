'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, Save } from 'lucide-react';

interface General {
  brand_name: string;
  contact_email: string;
  legal_name: string;
  legal_address: string;
  instagram_url: string;
  pinterest_url: string;
  seo_description: string;
  hero_image_url: string;
}

const EMPTY: General = {
  brand_name: 'SYMERIA', contact_email: '', legal_name: '', legal_address: '',
  instagram_url: '', pinterest_url: '', seo_description: '', hero_image_url: '',
};

export default function SettingsPage() {
  const [form, setForm] = useState<General>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data, error: err } = await supabase.from('site_settings').select('value').eq('key', 'general').maybeSingle();
      if (err) setError(err.message);
      setForm({ ...EMPTY, ...((data?.value as Partial<General>) ?? {}) });
      setLoading(false);
    })();
  }, []);

  async function save() {
    setSaving(true);
    setError(null);
    setMessage(null);
    const value = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, String(v).trim()]));
    if (!value.brand_name) { setError('Marka adı boş olamaz.'); setSaving(false); return; }
    if (value.contact_email && !/^\S+@\S+\.\S+$/.test(value.contact_email)) { setError('İletişim e-postası geçerli değil.'); setSaving(false); return; }
    for (const key of ['instagram_url', 'pinterest_url', 'hero_image_url'] as const) {
      if (value[key] && !/^https:\/\//.test(value[key])) { setError('Bağlantılar https:// ile başlamalıdır.'); setSaving(false); return; }
    }
    const { error: err } = await supabase.from('site_settings')
      .upsert({ key: 'general', value, updated_at: new Date().toISOString() }, { onConflict: 'key' });
    if (err) setError(err.message);
    else setMessage('Ayarlar kaydedildi. Site birkaç dakika içinde güncellenir.');
    setSaving(false);
  }

  if (loading) return <Loader2 className="h-6 w-6 animate-spin text-primary" />;

  const field = (key: keyof General, label: string, hint?: string) => (
    <div className="space-y-1.5">
      <Label htmlFor={key}>{label}</Label>
      <Input id={key} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );

  return (
    <div className="max-w-2xl space-y-6 pb-16">
      <div>
        <h1 className="mb-1 font-display text-3xl">Site ve SEO Ayarları</h1>
        <p className="text-sm text-muted-foreground">Bu bilgiler sitenin altbilgisinde, yasal sayfalarda ve arama sonuçlarında kullanılır.</p>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      {message && <p className="text-sm text-green-700">{message}</p>}

      <Card>
        <CardHeader><CardTitle className="text-base">Marka ve iletişim</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {field('brand_name', 'Marka adı')}
          {field('contact_email', 'İletişim e-postası')}
          {field('instagram_url', 'Instagram adresi (https)')}
          {field('pinterest_url', 'Pinterest adresi (https)')}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Yasal bilgiler</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <p className="text-xs text-muted-foreground">Yasal sayfalardaki [YER TUTUCU] metinleri bu alanları doldurana kadar görünür kalır.</p>
          {field('legal_name', 'Şirket unvanı / ad soyad')}
          <div className="space-y-1.5">
            <Label htmlFor="legal_address">Adres</Label>
            <Textarea id="legal_address" rows={2} value={form.legal_address} onChange={(e) => setForm({ ...form, legal_address: e.target.value })} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Ana sayfa</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {field('hero_image_url', 'Ana sayfa görseli adresi (https, isteğe bağlı)', 'Kendi marka görselinizin adresini girin. Boş bırakılırsa tipografik bir kapak gösterilir. Kadın modeli veya yüz içermeyen, lisanslı bir görsel önerilir.')}
          <div className="space-y-1.5">
            <Label htmlFor="seo_description">Ana sayfa açıklaması (İngilizce, 150–160 karakter)</Label>
            <Textarea id="seo_description" rows={3} value={form.seo_description} onChange={(e) => setForm({ ...form, seo_description: e.target.value })} />
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={save} disabled={saving} className="gap-2">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Kaydet
        </Button>
      </div>
    </div>
  );
}
