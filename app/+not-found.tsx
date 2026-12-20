// Fixed: Structure — 404 catch-all screen now wrapped in FullScreenPage shell (showBack=false)
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Logo } from '@/components/brand/Logo';
import { Button } from '@/components/ui/button';
import { FullScreenPage } from '@/components/layout/FullScreenPage';

/** 404 — calm brand fallback (logo + wordmark + home CTA). */
export default function NotFoundScreen() {
  const { t } = useTranslation();

  useEffect(() => {
    const previous = document.title;
    document.title = `${t('notFound.title', "Cette page n'existe pas")} — VersyFlow`;
    return () => {
      document.title = previous;
    };
  }, [t]);

  return (
    <FullScreenPage showBack={false} className="p-0">
      <div className="flex min-h-full flex-col items-center justify-center gap-6 p-6 text-center animate-fade-in-up">
        <Logo size={96} />
        <div>
          {/* `404` est un chiffre décoratif ; le titre de l'écran est la
              phrase. Sans ce `h1`, la page n'avait AUCUN titre : un lecteur
              d'écran qui saute de titre en titre arrivait sur une page muette
              (playbook A01). */}
          <p className="stat-value text-5xl tracking-tight" aria-hidden="true">
            404
          </p>
          <h1 className="empty-title mt-2">{t('notFound.title', "Cette page n'existe pas")}</h1>
          <p className="mt-1 text-sm text-text-muted">
            {t('notFound.subtitle', 'Le lien est peut-etre casse ou la page a ete deplacee.')}
          </p>
        </div>
        <Button asChild variant="default" className="mt-2">
          <Link to="/tabs/home">{t('notFound.back', "Retour a l'accueil")}</Link>
        </Button>
      </div>
    </FullScreenPage>
  );
}
