/**
 * Settings — Activités & Données personnelles.
 *
 * La page répondait « 3 versets en highlight » sans jamais montrer lesquels :
 * un compteur n'est pas une relecture. Elle est réorganisée en trois sections
 * qui ne se confondent pas :
 *
 *   1. Mes highlights — chaque verset en citation, barre verticale à la
 *      teinte du surlignage, référence et nom de la couleur ;
 *   2. Mes tags — les concepts que l'utilisateur a posés, avec leurs versets ;
 *   3. Mes activités — les écrans de suivi (statistiques, historique).
 *
 * Les éléments techniques (état de la démo, données factices) passent en bas
 * de page : ils informent, ils ne pilotent rien.
 *
 * Aucune clé i18n nouvelle : le contrat de complétude exige que chaque clé
 * existe dans les 45 locales, et une traduction non relue n'a rien à faire
 * dans cette page. Les libellés viennent donc de clés déjà traduites.
 */

import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  BarChartIcon as BarChart3,
  HistoryIcon as History,
  HighlighterIcon as Highlighter,
  Tag01Icon as Tag,
  ChevronRightIcon as ChevronRight,
  ArrowRight01Icon as ArrowRight,
} from '@/components/ui/solar-icons';
import { FullScreenPage } from '@/components/layout/FullScreenPage';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ListItem } from '@/components/ui/ListItem';
import { LocalReadError } from '@/components/ui/LocalReadError';
import { HighlightQuote } from '@/components/settings/HighlightQuote';
import { useHighlightedVerses } from '@/hooks/useHighlightedVerses';
import { useMyConcepts } from '@/hooks/useSemanticViews';
import { formatVerseKey } from '@/hooks/useSemanticTags';
import { DemoModePanel } from '@/components/dev/DemoModePanel';

const SECTION_TITLE = 'text-lg font-semibold tracking-tight text-text-primary';

export default function SettingsDataScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { verses, loading, total } = useHighlightedVerses();

  return (
    <FullScreenPage
      title={t('settings.activitiesSection', 'Activités & Données')}
      showBack
      backPath="/tabs/settings"
    >
      <div className="screen-column space-y-9">
        <section aria-labelledby="highlights-heading">
          <header className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 px-1">
            <h2
              id="highlights-heading"
              className={`${SECTION_TITLE} inline-flex items-center gap-2`}
            >
              <DuoIcon icon={Highlighter} size={20} className="text-primary" />
              {t('settings.dataHighlights', 'Mes highlights')}
            </h2>
            {total > 0 && (
              <span className="text-xs font-medium text-text-muted">
                {t('settings.dataHighlightsCount', { count: total })}
              </span>
            )}
          </header>

          {verses.length === 0 ? (
            <div className="g2 mt-3 flex flex-wrap items-center justify-between gap-3 p-4">
              <p className="text-sm text-text-secondary">
                {t('settings.dataHighlightsCount', { count: 0 })}
              </p>
              <Button variant="outline" onClick={() => navigate('/bible/explorer')}>
                {t('common.navBible', 'Bible')}
              </Button>
            </div>
          ) : (
            <ul className="mt-3 flex flex-col gap-3">
              {verses.map((v) => (
                <li key={v.key}>
                  <HighlightQuote
                    verse={v}
                    onOpen={() =>
                      navigate(`/bible/explorer/${v.bookId}/${v.chapter}`)
                    }
                  />
                </li>
              ))}
            </ul>
          )}
          {loading && verses.length > 0 && (
            <p className="mt-2 px-1 text-xs text-text-muted">
              {t('common.loading')}
            </p>
          )}
        </section>

        <TagsSection />

        <section aria-labelledby="activities-heading">
          <header className="px-1">
            <h2
              id="activities-heading"
              className={`${SECTION_TITLE} inline-flex items-center gap-2`}
            >
              <DuoIcon icon={BarChart3} size={20} className="text-primary" />
              {t('settings.dataActivities', 'Mes activités')}
            </h2>
          </header>
          <div className="g2 mt-3 overflow-hidden">
            <ListItem
              icon={BarChart3}
              label={t('settings.dataStats', 'Mes statistiques')}
              value=""
              onClick={() => navigate('/tabs/progress')}
              showChevron
              iconBgClass="bg-surface-tint text-primary"
            />
            <ListItem
              icon={History}
              label={t('settings.dataReviewHistory', 'Historique de mes révisions')}
              value=""
              onClick={() => navigate('/review/history')}
              showChevron
              iconBgClass="bg-surface-tint text-primary"
              className="border-t border-divider"
            />
          </div>
        </section>

        <DemoModePanel />
      </div>
    </FullScreenPage>
  );
}

/**
 * Tags personnels : un concept, les versets qui le portent, et l'accès à
 * l'arbre complet. Le nombre de versets est donné par les références
 * elles-mêmes (deux puis « +n ») : il n'y a pas de clé i18n « n versets »
 * qui tienne le singulier dans les 45 locales.
 */
function TagsSection() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { entries, loading, error, refresh } = useMyConcepts();

  return (
    <section aria-labelledby="tags-heading">
      <header className="px-1">
        <h2
          id="tags-heading"
          className={`${SECTION_TITLE} inline-flex items-center gap-2`}
        >
          <DuoIcon icon={Tag} size={20} className="text-primary" />
          {t('settings.dataSemanticTags', 'Mes tags sémantiques')}
        </h2>
      </header>

      {error ? (
        <LocalReadError onRetry={refresh} />
      ) : loading ? (
        <p className="mt-3 px-1 text-sm text-text-muted">
          {t('common.loading')}
        </p>
      ) : entries.length === 0 ? (
        <EmptyState
          tone="inline"
          className="mt-3"
          icon={Tag}
          title={t('semantic.noConcepts', 'Aucun concept actif')}
          description={t('semantic.myConceptsEmpty')}
        />
      ) : (
        <ul className="mt-3 flex flex-col gap-2">
          {entries.map((entry) => {
            const refs = entry.verseKeys.slice(0, 2).map((key) => formatVerseKey(key));
            const extra = entry.verseKeys.length - refs.length;
            return (
              <li key={entry.concept.id}>
                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      `/semantic/concept?conceptId=${encodeURIComponent(entry.concept.id)}`,
                    )
                  }
                  className="g2 flex min-h-12 w-full items-center gap-3 px-4 py-3 text-start"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-text-primary">
                      {entry.label}
                    </span>
                    <span className="block truncate text-xs text-text-muted">
                      {refs.join(' · ')}
                      {extra > 0 ? ` · +${extra}` : ''}
                    </span>
                  </span>
                  <DuoIcon
                    icon={ChevronRight}
                    size={20}
                    className="directional text-text-muted"
                  />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <button
        type="button"
        onClick={() => navigate('/semantic')}
        className="mt-3 inline-flex min-h-12 items-center gap-1.5 px-1 text-xs font-semibold text-primary"
      >
        {t('semantic.title', 'Mémoire sémantique')}
        <DuoIcon icon={ArrowRight} size={16} className="directional" />
      </button>
    </section>
  );
}
