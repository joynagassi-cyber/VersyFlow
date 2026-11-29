import { EmptyState } from '@/components/ui/EmptyState';
import { LocalReadError } from '@/components/ui/LocalReadError';
/**
 * Semantic Tree Views — Community Detail
 *
 * CommunityView: `?communityId=` param. Renders the community name,
 * description and coherence, its member concepts, and a few sample
 * versets. Calm, hierarchical — nested lists.
 *
 * UI glue: `useCommunityView` (application layer → domain
 * `SemanticQueryService` → SQLite adapter).
 */

import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { SemanticCommunitySkeleton } from '@/components/ui/ScreenSkeletons';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  MapIcon as Map,
  BrainCircuitIcon as BrainCircuit,
  BookMarkedIcon as BookMarked,
  ChevronRightIcon as ChevronRight,
} from '@/components/ui/solar-icons';
import FullScreenPage from '@/components/layout/FullScreenPage';
import { useCommunityView } from '@/hooks/useSemanticViews';
import { formatVerseKey } from '@/hooks/useSemanticTags';

function displayLabel(
  concept: {
    canonical_name: string;
    labels_by_language: Record<string, string>;
  },
  lang: string,
): string {
  const labels = concept.labels_by_language ?? {};
  const base = lang?.split('-')?.[0];
  return labels[lang] ?? labels[base] ?? concept.canonical_name;
}

export default function CommunityView() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const communityId = params.get('communityId') ?? undefined;
  const lang = i18n.language ?? 'fr';

  const { data, loading, notFound, error, retry } =
    useCommunityView(communityId);

  if (error)
    return (
      <FullScreenPage title={t('semantic.community')}>
        <LocalReadError onRetry={retry} />
      </FullScreenPage>
    );

  if (loading) {
    return (
      <FullScreenPage title={t('semantic.community', 'Communauté')}>
        <div className="p-4">
          <SemanticCommunitySkeleton
            label={t('common.loading', 'Chargement…')}
          />
        </div>
      </FullScreenPage>
    );
  }

  if (notFound || !data) {
    return (
      <FullScreenPage title={t('semantic.community', 'Communauté')}>
        <EmptyState
          tone="inline"
          title={t('journey.communityMissing')}
          description={t('journey.semanticMissingHint')}
          actionLabel={t('semantic.title')}
          onAction={() => navigate('/semantic')}
        />
      </FullScreenPage>
    );
  }

  const { community, concepts, sampleVerseKeys } = data;

  return (
    <FullScreenPage title={community.name} subtitle={community.description}>
      <div className="mx-auto max-w-prose space-y-8 py-6 pb-16">
        {/* Header */}
        <div className="mb-4 flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-full icon-chip">
            <DuoIcon icon={Map} size={20} />
          </span>
          <div>
            <h2 className="page-title">{community.name}</h2>
            <p className="text-xs text-text-muted">
              {community.source}
              {typeof community.coherence === 'number'
                ? ` · ${Math.round(community.coherence * 100)}%`
                : ''}
            </p>
          </div>
        </div>

        {community.description ? (
          <p className="mb-5 text-sm leading-relaxed text-text-secondary">
            {community.description}
          </p>
        ) : null}

        {/* Member concepts */}
        <section className="mb-5">
          <h2 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-text-tertiary">
            <DuoIcon icon={BrainCircuit} size={16} className="text-primary" />
            {t('journey.concepts')} — {concepts.length}
          </h2>
          {concepts.length === 0 ? (
            <p className="empty-line">
              {t('semantic.noConcepts', 'Aucun concept rattaché')}
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {concepts.map(({ concept }) => (
                <button
                  key={concept.id}
                  onClick={() =>
                    navigate(
                      `/semantic/concept?conceptId=${encodeURIComponent(concept.id)}`,
                    )
                  }
                  className="touch-target flex min-h-12 w-full items-center justify-between gap-4 border-b border-border py-4 text-start"
                >
                  <div>
                    <p className="text-sm font-semibold text-text-primary">
                      {displayLabel(concept, lang)}
                    </p>
                    <p className="text-xs text-text-muted">
                      {concept.canonical_name}
                    </p>
                  </div>
                  <DuoIcon
                    icon={ChevronRight}
                    size={16}
                    className="directional text-primary"
                  />
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Sample versets */}
        <section>
          <h2 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-text-tertiary">
            <DuoIcon icon={BookMarked} size={16} className="text-primary" />
            {t('tree.versesCount', { count: sampleVerseKeys.length })}
          </h2>
          {sampleVerseKeys.length === 0 ? (
            <p className="empty-line">
              {t('semantic.noVerses', 'Aucun verset lié')}
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {sampleVerseKeys.map((key) => (
                <button
                  key={key}
                  onClick={() =>
                    navigate(
                      `/semantic/verse?verseRef=${encodeURIComponent(key)}`,
                    )
                  }
                  className="touch-target flex min-h-12 w-full items-center justify-between gap-4 border-b border-border py-4 text-start"
                >
                  <p className="text-sm font-semibold text-text-primary">
                    {formatVerseKey(key)}
                  </p>
                  <DuoIcon
                    icon={ChevronRight}
                    size={16}
                    className="directional text-primary"
                  />
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </FullScreenPage>
  );
}
