import { PAGE_MOTION } from '@/design/motion-tokens';
/** Shared editorial setup: one title, five honest steps, a reachable action. */
import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import { ArrowLeft01Icon } from '@/components/ui/solar-icons';
import { AppIcon } from '@/components/brand/AppIcon';

interface OnboardingShellProps {
  step: number;
  totalSteps?: number;
  title: string;
  subtitle?: string;
  onBack?: () => void;
  backLabel?: string;
  onSkip?: () => void;
  skipLabel?: string;
  children?: ReactNode;
  footer: ReactNode;
}

export function OnboardingShell({
  step,
  totalSteps = 5,
  title,
  subtitle,
  onBack,
  backLabel,
  onSkip,
  skipLabel,
  children,
  footer,
}: OnboardingShellProps) {
  const { t } = useTranslation();
  const reducedMotion = useReducedMotion();
  const position = Math.min(Math.max(step, 1), totalSteps);
  return (
    <main
      aria-labelledby="setup-title"
      className="screen-column-narrow mx-auto flex min-h-full w-full flex-col px-6 pt-6 md:px-10 md:pt-10"
    >
      <header className="mb-8 border-b border-border pb-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2.5 font-serif text-xl tracking-wide text-text-primary">
            <AppIcon size={28} rounded alt="" />
            VersyFlow
          </span>
          <span className="text-sm text-text-secondary">
            {t('setup.step', { current: position, total: totalSteps })}
          </span>
        </div>
        <div
          role="progressbar"
          aria-label={t('setup.progress')}
          aria-valuemin={1}
          aria-valuemax={totalSteps}
          aria-valuenow={position}
          className="h-1 overflow-hidden rounded-full bg-border"
        >
          <span
            className="block h-full bg-primary"
            style={{ width: `${(position / totalSteps) * 100}%` }}
          />
        </div>
        <div className="mt-4 flex items-center justify-between gap-3">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="touch-target inline-flex min-h-12 items-center gap-2 text-sm text-text-secondary"
            >
              <DuoIcon
                icon={ArrowLeft01Icon}
                size={20}
                className="directional"
              />
              {backLabel || t('common.back')}
            </button>
          ) : (
            <span />
          )}
          {onSkip && (
            <button
              type="button"
              onClick={onSkip}
              className="touch-target min-h-12 text-sm text-text-secondary underline underline-offset-4"
            >
              {skipLabel || t('common.skip')}
            </button>
          )}
        </div>
      </header>
      <motion.div
        initial={reducedMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: reducedMotion ? 0 : PAGE_MOTION.duration }}
        className="flex-1 pb-8"
      >
        <h1
          id="setup-title"
          className="page-title max-w-prose break-words font-serif text-3xl font-normal leading-tight text-text-primary md:text-4xl"
        >
          {title}
        </h1>
        {subtitle && (
          <p className="mt-4 max-w-prose text-base leading-relaxed text-text-secondary">
            {subtitle}
          </p>
        )}
        <div className="mt-8">{children}</div>
      </motion.div>
      <footer className="sticky bottom-0 z-10 border-t border-border bg-background py-4 pb-[max(1rem,env(safe-area-inset-bottom))] [&_button]:min-h-12 [&_button]:whitespace-normal">
        {footer}
      </footer>
    </main>
  );
}
export default OnboardingShell;
