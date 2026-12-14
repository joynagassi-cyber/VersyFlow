import { useTranslation } from 'react-i18next';
import { Button } from './button';

/** Failed reads are not empty datasets; retry never deletes stored data. */
export function LocalReadError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <section role="alert" className="border-y border-border py-8">
      <h2 className="font-serif text-2xl text-text-primary">{t('journey.readError')}</h2>
      <p className="my-4 max-w-prose text-base leading-relaxed text-text-secondary">
        {t('journey.readErrorHint')}
      </p>
      <Button variant="outline" className="min-h-12" onClick={onRetry}>
        {t('common.retry')}
      </Button>
    </section>
  );
}
