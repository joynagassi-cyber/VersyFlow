import { VerseTextSkeleton } from '@/components/ui/Skeleton';
import { LocalReadError } from '@/components/ui/LocalReadError';
/**
 * Semantic Tree Views — Verse Detail
 *
 * VerseView: `?verseRef=` param (canonical `bookId:ch:verse`). Renders the
 * verse text, its semantic concepts, related verses (cross-refs), and the
 * community it belongs to. Calm, hierarchical — nested lists.
 *
 * UI glue: `useVerseView` (application layer → domain `SemanticQueryService`
 * → SQLite adapter). Verse display text is a UI concern — resolved here from
 * the active translation.
 */

import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { SemanticVerseSkeleton } from '@/components/ui/ScreenSkeletons';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  BrainCircuitIcon as BrainCircuit,
  MapIcon as Map,
  BookMarkedIcon as BookMarked,
  ChevronRightIcon as ChevronRight,
  FileTextIcon as FileText,
} from '@/components/ui/solar-icons';
import FullScreenPage from '@/components/layout/FullScreenPage';
import { useVerseView } from '@/hooks/useSemanticViews';
import { formatVerseKey, normalizeVerseKey } from '@/hooks/useSemanticTags';
import { loadBibleChapter } from '@/services/bible-text-service';
import { useSettingsStore } from '@/store/settings-store';

function displayLabel(
  concept: { canonical_name: string; labels_by_language: Record<string, string> },
  lang: string,
): string {
  const labels = concept.labels_by_language ?? {};
  const base = lang?.split('-')?.[0] ?? '';
  return labels[lang] ?? labels[base] ?? concept.canonical_name;
}

export default function VerseView() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const verseRef = params.get('verseRef') ?? undefined;
  const translationId = useSettingsStore((s) => s.bibleTranslation);
  const [verseText, setVerseText] = useState<string | null>(null);
  // Une traduction absente n'est pas une panne : on le dit une fois, sous le
  // verset, au lieu d'afficher « Verset non disponible » qui laissait croire
  // que la référence était invalide.
  const [textLoading, setTextLoading] = useState(true);
  const [textAttempt, setTextAttempt] = useState(0);
  const [textUnavailable, setTextUnavailable] = useState(false);

  const { cues, loading, error, retry } = useVerseView(verseRef);

  useEffect(() => {
    let cancelled = false;
    setVerseText(null);
    setTextUnavailable(false);
    const match = /^([a-z0-9]+):(\d+):(\d+)$/i.exec(normalizeVerseKey(verseRef ?? ''));
    if (!match) {
      setTextLoading(false);
      return;
    }
    setTextLoading(true);
    void loadBibleChapter(translationId, match[1].toLowerCase(), Number(match[2]))
      .then((chapter) => {
        if (cancelled) return;
        const text = chapter?.verses.find((verse) => verse.number === Number(match[3]))?.text;
        setVerseText(text ?? null);
        setTextUnavailable(!text);
      })
      .catch(() => {
        if (!cancelled) setTextUnavailable(true);
      })
      .finally(() => {
        if (!cancelled) setTextLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [verseRef, translationId, textAttempt]);

  const lang = i18n.language ?? 'fr';

  if (error)
    return (
      <FullScreenPage title={t('semantic.title')}>
        <LocalReadError onRetry={retry} />
      </FullScreenPage>
    );

  if (loading) {
    return (
      <FullScreenPage title={formatVerseKey(verseRef ?? '')}>
        <div className="p-4">
          <SemanticVerseSkeleton label={t('common.loading', 'Chargement…')} />
        </div>
      </FullScreenPage>
    );
  }

  const relatedVerses = cues?.relatedVerses ?? [];
  const concepts = cues?.concepts ?? [];
  const community = cues?.community ?? null;

  return (
    <FullScreenPage
      title={verseRef ? formatVerseKey(verseRef) : t('semantic.title')}
      column="narrow"
    >
      <div className="mx-auto max-w-prose space-y-8 py-6 pb-16">
        {/* Verse text */}
        <div className="mb-8 border-y border-border py-8">
          <div className="mb-2 flex items-center gap-2">
            <DuoIcon icon={FileText} size={16} className="text-primary" />
            <span className="text-sm font-semibold text-text-primary">
              {verseRef ? formatVerseKey(verseRef) : ''}
            </span>
          </div>
          {textLoading ? (
            <div role="status" aria-busy="true">
              <span className="sr-only">{t('journey.textLoading')}</span>
              <VerseTextSkeleton paragraphs={1} />
            </div>
          ) : verseText ? (
            <p className="font-serif text-2xl leading-relaxed text-text-primary">{verseText}</p>
          ) : (
            <p className="text-sm text-text-muted">
              {t('errors.verseNotFound', 'Verset non disponible')}
            </p>
          )}
          {textUnavailable && (
            <p role="status" className="mt-2 text-xs text-text-muted">
              {t(
                'semantic.translationUnavailable',
                'Le texte de cette traduction n’est pas livré sur cet appareil ; les repères sémantiques restent affichés.',
              )}
            </p>
          )}
          {textUnavailable && (
            <button
              type="button"
              className="touch-target mt-4 min-h-12 text-primary underline underline-offset-4"
              onClick={() => setTextAttempt((n) => n + 1)}
            >
              {t('common.retry')}
            </button>
          )}
        </div>

        {/* Concepts */}
        <section className="mb-5">
          <h2 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-text-tertiary">
            <DuoIcon icon={BrainCircuit} size={16} className="text-primary" />
            {t('journey.concepts')} — {t('semantic.related', 'Concepts liés')}
          </h2>
          {concepts.length === 0 ? (
            <p className="empty-line">{t('semantic.noConcepts', 'Aucun concept rattaché')}</p>
          ) : (
            <div className="flex flex-col gap-2">
              {concepts.map(({ concept, role }) => (
                <button
                  key={concept.id}
                  onClick={() =>
                    navigate(`/semantic/concept?conceptId=${encodeURIComponent(concept.id)}`)
                  }
                  className="touch-target flex min-h-12 w-full items-center justify-between gap-4 border-b border-border py-4 text-start"
                >
                  <div>
                    <p className="text-sm font-semibold text-text-primary">
                      {displayLabel(concept, lang)}
                    </p>
                    <p className="text-xs text-text-muted">
                      {role === 'PRIMARY' ? t('semantic.primary', 'Principal') : role}
                    </p>
                  </div>
                  <DuoIcon icon={ChevronRight} size={16} className="directional text-primary" />
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Cross-refs / related verses */}
        <section className="mb-5">
          <h2 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-text-tertiary">
            <DuoIcon icon={BookMarked} size={16} className="text-primary" />
            {t('semantic.crossRefs', 'Références croisées')}
          </h2>
          {relatedVerses.length === 0 ? (
            <p className="empty-line">{t('semantic.noCrossRefs', 'Aucune référence croisée')}</p>
          ) : (
            <div className="flex flex-col gap-2">
              {relatedVerses.slice(0, 10).map((r) => (
                <button
                  key={`${r.verseKey}-${r.relation.type}`}
                  onClick={() =>
                    navigate(`/semantic/verse?verseRef=${encodeURIComponent(r.verseKey)}`)
                  }
                  className="touch-target flex min-h-12 w-full items-center justify-between gap-4 border-b border-border py-4 text-start"
                >
                  <div>
                    <p className="text-sm font-semibold text-text-primary">
                      {formatVerseKey(r.verseKey)}
                    </p>
                    <p className="text-xs text-text-muted">{r.relation.type}</p>
                  </div>
                  <DuoIcon icon={ChevronRight} size={16} className="directional text-primary" />
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Community */}
        <section>
          <h2 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-text-tertiary">
            <DuoIcon icon={Map} size={16} className="text-primary" />
            {t('semantic.community', 'Communauté')}
          </h2>
          {community ? (
            <button
              onClick={() =>
                navigate(`/semantic/community?communityId=${encodeURIComponent(community.id)}`)
              }
              className="touch-target flex min-h-12 w-full items-center justify-between gap-4 border-b border-border py-4 text-start w-full"
            >
              <div>
                <p className="text-sm font-semibold text-text-primary">{community.name}</p>
                {community.description ? (
                  <p className="text-xs text-text-muted">{community.description}</p>
                ) : null}
              </div>
              <DuoIcon icon={ChevronRight} size={16} className="directional text-primary" />
            </button>
          ) : (
            <p className="empty-line">{t('semantic.noCommunity', 'Aucune communauté')}</p>
          )}
        </section>
      </div>
    </FullScreenPage>
  );
}
