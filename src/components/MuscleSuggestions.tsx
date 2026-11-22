import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Button } from '@/components/ui/button';
import { IntensityPicker } from './IntensityPicker';
import { getMuscleSuggestions } from '@/lib/muscle-suggestions.functions';
import { reviewedMuscleEntries } from '@/lib/muscle-review';
import { MUSCLE_PARTS } from '@/lib/symptoms';
import { useI18n } from '@/lib/i18n';
import type { Intensity, SymptomEntry } from '@/lib/types';

export function MuscleSuggestions({ onAdd }: { onAdd: (entries: SymptomEntry[]) => void }) {
  const { t, lang } = useI18n();
  const suggest = useServerFn(getMuscleSuggestions);
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState<Record<string, Intensity | null>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  const ready = Object.keys(review).length > 0 && Object.values(review).every((value) => value !== null);
  const request = async () => {
    setBusy(true); setMessage(null); setReview({}); setAdded(false);
    try {
      const result = await suggest({ data: { description: description.trim(), lang } });
      setReview(Object.fromEntries(result.areas.map((id) => [id, null])));
      setMessage(result.error ?? (result.areas.length ? null : t('muscle_ai_empty')));
    } catch { setMessage(t('muscle_ai_error')); }
    finally { setBusy(false); }
  };
  return (
    <div className="mt-6 space-y-4 border-t border-border pt-5">
      <label htmlFor="muscle-description" className="block text-lg font-semibold">{t('muscle_describe')}</label>
      <textarea id="muscle-description" value={description} maxLength={1200} disabled={busy} rows={3}
        onChange={(event) => { setDescription(event.target.value); setReview({}); setMessage(null); setAdded(false); }}
        placeholder={t('muscle_description_ph')}
        className="w-full rounded-2xl border-2 border-border bg-card p-4 text-lg focus:border-primary focus:outline-none" />
      <p className="text-base text-muted-foreground">{t('muscle_ai_notice')}</p>
      <Button disabled={busy || !description.trim()} onClick={request} className="btn-primary-xl h-auto whitespace-normal">
        {busy ? t('muscle_ai_wait') : t('muscle_ai_suggest')}
      </Button>
      {message && <p role="alert" className="text-base text-muted-foreground">{message}</p>}
      {Object.keys(review).length > 0 && <div className="space-y-4">
        <h3 className="text-xl font-semibold">{t('muscle_ai_review')}</h3>
        {Object.entries(review).map(([id, intensity]) => {
          const part = MUSCLE_PARTS.find((item) => item.id === id);
          if (!part) return null;
          return <div key={id} className="space-y-3 border-b border-border pb-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-lg font-semibold">{t(part.labelKey)}</p>
              <Button variant="ghost" className="min-h-14 text-base" onClick={() => setReview((prev) => {
                const next = { ...prev }; delete next[id]; return next;
              })}>{t('muscle_ai_remove')}</Button>
            </div>
            <IntensityPicker label={`${t(part.labelKey)}: ${t('intensity_q')}`} value={intensity}
              onChange={(value) => setReview((prev) => ({ ...prev, [id]: value }))} />
          </div>;
        })}
        <Button disabled={!ready} className="btn-primary-xl h-auto whitespace-normal" onClick={() => {
          onAdd(reviewedMuscleEntries(review)); setReview({}); setAdded(true);
        }}>✅ {t('saveAndAdd')}</Button>
      </div>}
      {added && <p role="status" className="text-lg text-success">✅ {t('muscle_ai_added')}</p>}
    </div>
  );
}