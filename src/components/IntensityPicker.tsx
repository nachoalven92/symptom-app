import { Button } from '@/components/ui/button';
import { useI18n } from '@/lib/i18n';
import type { Intensity } from '@/lib/types';

export function IntensityPicker({ value, onChange, label }: {
  value: Intensity | null;
  onChange: (value: Intensity) => void;
  label?: string;
}) {
  const { t } = useI18n();
  return (
    <div role="radiogroup" aria-label={label ?? t('intensity_q')} className="grid grid-cols-3 gap-2">
      {(['low', 'mid', 'high'] as Intensity[]).map((intensity) => (
        <Button key={intensity} variant="outline" role="radio" aria-checked={value === intensity}
          onClick={() => onChange(intensity)}
          className={`h-auto min-h-24 flex-col whitespace-normal rounded-2xl border-2 px-1 py-3 text-base ${value === intensity ? 'border-primary bg-primary-soft' : 'border-border bg-card hover:bg-card hover:text-foreground'}`}>
          <span aria-hidden="true" className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-muted-foreground">
            {value === intensity && <span className="h-3 w-3 rounded-full bg-foreground" />}
          </span>
          {t(`int_${intensity}`)}
        </Button>
      ))}
    </div>
  );
}