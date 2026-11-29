import { EmptyState } from '@/components/ui/EmptyState';
import { LocalReadError } from '@/components/ui/LocalReadError';
/**
 * Semantic Tree Views — Concept Detail
 *
 * ConceptView: conceptId param. Renders the concept's name + localized
 * labels + description, its versets, its community membership, and its
 * 1-hop relations. Calm, hierarchical — a nested list, not a graph.
 *
 * UI glue: all data comes from `useConceptView` (application layer →
 * domain `SemanticQueryService` → SQLite adapter). Display text for the
 * versets is resolved in the UI layer via the active translation.
 */

// Fixed: Structure — semantic concept view now reads conceptId from the query string, matching the sibling verse/community views
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { SemanticConceptSkeleton } from '@/components/ui/ScreenSkeletons';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  BrainCircuitIcon as BrainCircuit,
  MapIcon as Map,
  BookOpen01Icon as BookOpen,
  ChevronRightIcon as ChevronRight,
  GitBranchIcon as GitBranch,
} from '@/components/ui/solar-icons';
import FullScreenPage from '@/components/layout/FullScreenPage';
import { formatVerseKey, normalizeVerseKey } from '@/hooks/useSemanticTags';
import { useConceptView } from '@/hooks/useSemanticViews';
import { resolveBibleTextSource } from '@/services/bible-text-service';
import { LocalBibleRepository } from '@/domains/bible/repository-local';
import { useSettingsStore } from '@/store/settings-store';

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

export default function ConceptView() {
  const [searchParams] = useSearchParams();
  const conceptId = searchParams.get('conceptId') ?? undefined;
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const [verseTexts, setVerseTexts] = useState<Record<string, string>>({});
  // Les clés de versets s'affichent même sans texte ; l'absence de texte doit
  // donc être DITE, sinon la liste paraît simplement pauvre.
  const [textsUnavailable, setTextsUnavailable] = useState(false);
  const translationId = useSettingsStore((s) => s.bibleTranslation);

  const { data, loading, notFound, error, retry } = useConceptView(conceptId);

  const verseSelection = JSON.stringify(data?.concept.verseKeys ?? []);
  useEffect(() => {
    let cancelled = false;
    setVerseTexts({});
    setTextsUnavailable(false);
    const keys = JSON.parse(verseSelection) as string[];
    if (!keys.length) return;
    void (async () => {
      try {
        const repo = new LocalBibleRepository(
          await resolveBibleTextSource(translationId),
        );
        const rows = await Promise.all(
          keys.slice(0, 12).map(async (key) => {
            const match = /^([a-z0-9]+):(\d+):(\d+)$/.exec(
              normalizeVerseKey(key),
            );
            if (!match) return [key, ''] as const;
            const verse = await repo.getVerse(
              translationId,
              match[1],
              Number(match[2]),
              Number(match[3]),
            );
            return [key, verse?.text ?? ''] as const;
          }),
        );
        if (!cancelled) {
          setVerseTexts(Object.fromEntries(rows));
          setTextsUnavailable(rows.some(([, text]) => !text.trim()));
        }
      } catch {
        if (!cancelled) setTextsUnavailable(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [translationId, verseSelection]);

  const lang = i18n.language ?? 'fr';
  const concept = data?.concept.concept;
  const verseKeys = data?.concept.verseKeys ?? [];
  const communities = data?.concept.communities ?? [];
  const relations = (data?.relations ?? []).filter((n) => n.depth > 0);

  if (error)
    return (
      <FullScreenPage title={t('semantic.concept')}>
        <LocalReadError onRetry={retry} />
      </FullScreenPage>
    );

  if (loading) {
    return (
      <FullScreenPage title={t('semantic.concept', 'Concept')}>
        <div className="p-4">
          <SemanticConceptSkeleton label={t('common.loading', 'Chargement…')} />
        </div>
      </FullScreenPage>
    );
  }

  if (notFound || !concept) {
    return (
      <FullScreenPage title={t('semantic.concept', 'Concept')}>
        <EmptyState
          tone="inline"
          title={t('journey.conceptMissing')}
          description={t('journey.semanticMissingHint')}
          actionLabel={t('semantic.title')}
          onAction={() => navigate('/semantic')}
        />
      </FullScreenPage>
    );
  }

  return (
    <FullScreenPage
      title={displayLabel(concept, lang)}
      subtitle={
        concept.description ? concept.description.slice(0, 60) : undefined
      }
    >
      <div className="mx-auto max-w-prose space-y-8 py-6 pb-16">
        {/* Header */}
        <div className="mb-4 flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-full icon-chip">
            <DuoIcon icon={BrainCircuit} size={20} />
          </span>
          <div>
            {/* Le titre de page porte déjà le libellé : ici c'est un
                sous-titre de section, pas un second titre de niveau 1. */}
            <h2 className="page-title">{displayLabel(concept, lang)}</h2>
            <p className="text-xs text-text-muted">{concept.canonical_name}</p>
          </div>
        </div>

        {/* Localized labels */}
        {Object.keys(concept.labels_by_language ?? {}).length > 1 ? (
          <section className="mb-5">
            <h2 className="mb-2 text-sm font-semibold text-text-tertiary">
              {t('semantic.labels', 'Autres langues')}
            </h2>
            <div className="flex flex-wrap gap-2">
              {Object.entries(concept.labels_by_language ?? {}).map(
                ([code, label]) => (
                  <span
                    key={code}
                    className="rounded-full bg-surface-elevated px-3 py-1 text-xs font-medium text-text-secondary"
                  >
                    <span className="me-1 text-text-muted">{code}</span>
                    {label}
                  </span>
                ),
              )}
            </div>
          </section>
        ) : null}

        {/* Versets */}
        <section className="mb-5">
          <h2 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-text-tertiary">
            <DuoIcon icon={BookOpen} size={16} className="text-primary" />
            {t('tree.versesCount', { count: verseKeys.length })}
          </h2>
          {textsUnavailable && (
            <p role="status" className="mb-2 text-xs text-text-muted">
              {t(
                'semantic.textsUnavailable',
                'Le texte des versets n’est pas livré sur cet appareil ; seules les références sont affichées.',
              )}
            </p>
          )}
          {verseKeys.length === 0 ? (
            <p className="empty-line">
              {t('semantic.noVerses', 'Aucun verset lié')}
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {verseKeys.slice(0, 12).map((key) => {
                const text = verseTexts[key];
                return (
                  <button
                    key={key}
                    onClick={() =>
                      navigate(
                        `/semantic/verse?verseRef=${encodeURIComponent(key)}`,
                      )
                    }
                    className="touch-target flex min-h-12 w-full items-center justify-between gap-4 border-b border-border py-4 text-start"
                  >
                    <div>
                      <p className="text-sm font-semibold text-text-primary">
                        {formatVerseKey(
                          key,
                          i18n.resolvedLanguage || i18n.language,
                        )}
                      </p>
                      {text ? (
                        <p className="line-clamp-2 text-xs text-text-muted">
                          {text}
                        </p>
                      ) : null}
                    </div>
                    <DuoIcon
                      icon={ChevronRight}
                      size={16}
                      className="directional text-primary"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Community */}
        <section className="mb-5">
          <h2 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-text-tertiary">
            <DuoIcon icon={Map} size={16} className="text-primary" />
            {t('semantic.community', 'Communauté')}
          </h2>
          {communities.length === 0 ? (
            <p className="empty-line">
              {t('semantic.noCommunity', 'Aucune communauté')}
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {communities.map((c) => (
                <button
                  key={c.id}
                  onClick={() =>
                    navigate(
                      `/semantic/community?communityId=${encodeURIComponent(c.id)}`,
                    )
                  }
                  className="touch-target flex min-h-12 w-full items-center justify-between gap-4 border-b border-border py-4 text-start"
                >
                  <div>
                    <p className="text-sm font-semibold text-text-primary">
                      {c.name}
                    </p>
                    {c.description ? (
                      <p className="text-xs text-text-muted">{c.description}</p>
                    ) : null}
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

        {/* 1-hop relations */}
        <section>
          <h2 className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-text-tertiary">
            <DuoIcon icon={GitBranch} size={16} className="text-primary" />
            {t('semantic.related', 'Concepts liés')}
          </h2>
          {relations.length === 0 ? (
            <p className="empty-line">
              {t('semantic.noRelated', 'Aucun lien direct')}
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {relations.map((node) => (
                <button
                  key={node.concept.id}
                  onClick={() =>
                    navigate(
                      `/semantic/concept?conceptId=${encodeURIComponent(node.concept.id)}`,
                    )
                  }
                  className="touch-target flex min-h-12 w-full items-center justify-between gap-4 border-b border-border py-4 text-start"
                >
                  <div className="flex items-center gap-2">
                    <DuoIcon
                      icon={GitBranch}
                      size={16}
                      className="text-text-muted"
                    />
                    <div>
                      <p className="text-sm font-semibold text-text-primary">
                        {displayLabel(node.concept, lang)}
                      </p>
                      <p className="text-xs text-text-muted">
                        {node.via
                          ? t('semantic.relatedTo', 'Lié à')
                          : t('semantic.openConcept', 'Ouvrir le concept')}
                      </p>
                    </div>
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
      </div>
    </FullScreenPage>
  );
}
