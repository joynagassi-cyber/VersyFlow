import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '@/store/auth-store';
import { AppIcon } from '@/components/brand/AppIcon';

/** Playbook §04 / §13: a promise and one entry, not a mandatory carousel. */
export default function WelcomeScreen() {
  const { t } = useTranslation();
  const authenticated = useAuthStore((state) => state.isAuthenticated);
  return (
    <main aria-labelledby="welcome-title" className="screen-column-narrow mx-auto flex min-h-full w-full flex-col justify-center px-6 py-10 md:px-10 md:py-16">
      <header className="mb-12 border-b border-border pb-6"><span className="inline-flex items-center gap-3 font-serif text-2xl tracking-wide text-text-primary"><AppIcon size={32} rounded alt="" />VersyFlow</span></header>
      <section className="max-w-prose">
        <p className="mb-5 text-sm text-text-secondary">{t('setup.welcomeKicker')}</p>
        <h1 id="welcome-title" className="page-title-lg font-serif">{t('setup.welcomeTitle')}</h1>
        <p className="mt-6 text-lg leading-relaxed text-text-secondary">{t('setup.welcomeDescription')}</p>
        <ol className="my-8 space-y-4 border-y border-border py-6 text-base text-text-primary">
          <li>{t('setup.welcomeRead')}</li><li>{t('setup.welcomeKeep')}</li><li>{t('setup.welcomeReturn')}</li>
        </ol>
        <p className="mb-8 text-sm leading-relaxed text-text-secondary">{t('setup.localNotice')}</p>
        <div className="flex flex-col gap-4">
          <Link className="touch-target flex min-h-12 items-center justify-center rounded-xl bg-primary px-6 py-3 text-center text-base font-medium text-on-primary" to={authenticated ? '/onboarding/language-select' : '/auth/signup'}>{authenticated ? t('common.continue', 'Continuer') : t('setup.begin')}</Link>
          {!authenticated && <Link className="touch-target flex min-h-12 items-center justify-center py-3 text-center text-sm text-text-secondary underline underline-offset-4" to="/auth/login">{t('setup.returning')}</Link>}
        </div>
      </section>
    </main>
  );
}
