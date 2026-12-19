import { LocalReadError } from '@/components/ui/LocalReadError';
/**
 * Semantic Tree Views — Index
 *
 * Sparse, calm landing for the semantic tree: a few active concepts and
 * the communities, each linking into its detail screen. Deliberately NOT
 * a giant graph — a hierarchical list you can read top to bottom.
 *
 * UI glue: `useSemanticIndex` (application layer → domain
 * `SemanticQueryService` → SQLite adapter).
 */

import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { SemanticIndexSkeleton } from '@/components/ui/ScreenSkeletons';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  BrainCircuitIcon as BrainCircuit,
  MapIcon as Map,
  ChevronRightIcon as ChevronRight,
  UserIcon as User,
} from '@/components/ui/solar-icons';
import FullScreenPage from '@/components/layout/FullScreenPage';
import { useSemanticIndex, useMyConcepts } from '@/hooks/useSemanticViews';
import type { Community } from '@/domains/semantic-memory';
import type { ConceptWithVerses } from '@/services/semantic-query-service';
import { formatVerseKey } from '@/hooks/useSemanticTags';

function displayLabel(concept: ConceptWithVerses['concept'], lang: string): string {
  const labels = concept.labels_by_language ?? {};
  const base = lang?.split('-')?.[0];
  return labels[lang] ?? labels[base] ?? concept.canonical_name;
}

export default function SemanticIndex() {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const lang = i18n.language ?? 'fr';

  const { data, loading, error, retry } = useSemanticIndex();
  const {
    entries: myConcepts,
    loading: personalLoading,
    error: personalError,
    refresh,
  } = useMyConcepts();

  const communities = data?.communities ?? [];
  const featuredConcepts = data?.featuredConcepts ?? [];

  return (
    <FullScreenPage title={t('semantic.title', 'Mémoire sémantique')}>
      <div className="mx-auto max-w-prose space-y-8 py-6 pb-16">
        <p className="max-w-prose text-base leading-relaxed text-text-secondary">
          {t('journey.semanticIntro')}
        </p>
        {loading || personalLoading ? (
          <SemanticIndexSkeleton label={t('common.loading', 'Chargement…')} />
        ) : error || personalError ? (
          <LocalReadError
            onRetry={() => {
              retry();
              refresh();
            }}
          />
        ) : (
          <>
            {/* User's personal semantic tree */}
            <section className="mb-6">
              <h2 className="mb-3 flex items-center gap-2 px-1 text-lg font-semibold text-text-primary">
                <DuoIcon icon={User} size={20} className="text-primary" />
                {t('semantic.myConcepts', 'Mes concepts')}
              </h2>
              {myConcepts.length === 0 ? (
                <p className="px-1 text-sm text-text-muted">
                  {t(
                    'semantic.myConceptsEmpty',
                    'Aucun concept tagué pour l’instant. Utilisez l’action « Taguer » sur un verset pour créer le vôtre.',
                  )}
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  {myConcepts.map((item) => (
                    <button
                      key={item.concept.id}
                      onClick={() =>
                        navigate(
                          `/semantic/concept?conceptId=${encodeURIComponent(item.concept.id)}`,
                        )
                      }
                      className="touch-target flex min-h-12 w-full items-center justify-between gap-4 border-b border-border py-5 text-start"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-base font-semibold text-text-primary">
                          {item.label}
                        </p>
                        {item.verseKeys.length > 0 ? (
                          <p className="truncate text-xs text-text-muted">
                            {item.verseKeys.slice(0, 3).map(formatVerseKey).join(' · ')}
                            {item.verseKeys.length > 3 ? ` +${item.verseKeys.length - 3}` : ''}
                          </p>
                        ) : null}
                      </div>
                      <DuoIcon
                        icon={ChevronRight}
                        size={20}
                        className="directional shrink-0 text-primary"
                      />
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* Active concepts */}
            <section className="mb-6">
              <h2 className="mb-3 flex items-center gap-2 px-1 text-lg font-semibold text-text-primary">
                <DuoIcon icon={BrainCircuit} size={20} className="text-primary" />
                {t('journey.concepts')}
              </h2>
              {featuredConcepts.length === 0 ? (
                <p className="empty-line">{t('semantic.noConcepts', 'Aucun concept actif')}</p>
              ) : (
                <div className="flex flex-col gap-2">
                  {featuredConcepts.map((item) => (
                    <button
                      key={item.concept.id}
                      onClick={() =>
                        navigate(
                          `/semantic/concept?conceptId=${encodeURIComponent(item.concept.id)}`,
                        )
                      }
                      className="touch-target flex min-h-12 w-full items-center justify-between gap-4 border-b border-border py-5 text-start"
                    >
                      <div>
                        <p className="text-base font-semibold text-text-primary">
                          {displayLabel(item.concept, lang)}
                        </p>
                        {displayLabel(item.concept, lang) !== item.concept.canonical_name ? (
                          <p className="text-xs text-text-muted">{item.concept.canonical_name}</p>
                        ) : null}
                      </div>
                      <DuoIcon icon={ChevronRight} size={20} className="directional text-primary" />
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* Communities */}
            <section>
              <h2 className="mb-3 flex items-center gap-2 px-1 text-lg font-semibold text-text-primary">
                <DuoIcon icon={Map} size={20} className="text-primary" />
                {t('semantic.community', 'Communauté')}
              </h2>
              {communities.length === 0 ? (
                <p className="empty-line">{t('semantic.noCommunity', 'Aucune communauté')}</p>
              ) : (
                <div className="flex flex-col gap-2">
                  {communities.map((c: Community) => (
                    <button
                      key={c.id}
                      onClick={() =>
                        navigate(`/semantic/community?communityId=${encodeURIComponent(c.id)}`)
                      }
                      className="touch-target flex min-h-12 w-full items-center justify-between gap-4 border-b border-border py-5 text-start"
                    >
                      <div>
                        <p className="text-base font-semibold text-text-primary">{c.name}</p>
                        {c.description ? (
                          <p className="line-clamp-1 text-xs text-text-muted">{c.description}</p>
                        ) : null}
                      </div>
                      <DuoIcon icon={ChevronRight} size={20} className="directional text-primary" />
                    </button>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </FullScreenPage>
  );
}
