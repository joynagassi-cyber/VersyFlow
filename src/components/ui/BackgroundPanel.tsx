import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ThemeAppearanceIcon } from '@/components/ui/ThemeAppearanceIcon';

/** Legacy export name retained; one appearance entry replaces the floating
 * Glass-only panel. All background controls live in the full editor. */
export function BackgroundPanel() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={() => navigate('/settings/appearance')}
      aria-label={t('nav.theme', 'Thème et apparence')}
      title={t('nav.theme', 'Thème et apparence')}
      className="touch-target flex min-h-12 min-w-12 items-center justify-center rounded-full text-text-secondary hover:bg-surface-tint"
    >
      <ThemeAppearanceIcon />
    </button>
  );
}
