import { parsePracticeSelection } from '@/domains/memorization/practice-passage';
import {
  nextModeInLoop,
  recommendedNextMode,
} from '@/domains/memorization/mode-loop';
import { Button } from '@/components/ui/button';
import { LocalReadError } from '@/components/ui/LocalReadError';
import { goBackSafely } from '@/lib/navigation';
/**
 * Memorization Workspace — unified verse practice screen (unified croquis D/E/F/G).
 *
 * One page, every feature of the memory engine, driven by the croquis
 * layout:
 *   - Header: back · "Jean 3:16" · LSG ▾ (TranslationMenu) · statut (Nouveau/
 *     À revoir/Consolidation) · J+[X] · comparer (→)
 *   - 4 modes (Segmented, collapsed by default):
 *       G · Révéler (par défaut) — incremental block reveal
 *       E · Masquer — manual or auto mask + Vérifier
 *       F · Cartes — flashcard flip + 4 FSRS buttons
 *       D · Écrire — write the verse, diff card (original left, written
 *         right, errors in red) + 4 FSRS buttons
 *   - After each mode, a "Passer au mode suivant" recommendation when the
 *     user's score was ≥ threshold.
 *
 * Reachable from the verse action bar ("Mémoriser") via
 * `/memorization/workspace?reference=...` or explicit coordinates.
 */

// Fixed: Structure — memorization workspace now wrapped in FullScreenPage shell (showBack=false keeps its custom ShellHeader)

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  ArrowLeft01Icon as ArrowLeft,
  ArrowLeftRightIcon as ArrowLeftRight,
} from '@/components/ui/solar-icons';
import { runViewTransition } from '@/lib/view-transition';
import { hapticSelection } from '@/lib/haptics';

import { useSettingsStore } from '@/store/settings-store';
import {
  useMemorizationWorkspace,
  parseWorkspaceReference,
} from '@/hooks/useMemorizationWorkspace';
import {
  ModeSwitcher,
  type ModeId,
} from '@/components/memorization/ModeSwitcher';
import { ModeReveal } from '@/components/memorization/ModeReveal';
import { ModeMask } from '@/components/memorization/ModeMask';
import { ModeCards } from '@/components/memorization/ModeCards';
import { ModeWrite } from '@/components/memorization/ModeWrite';
import { ModeReferenceRecall } from '@/components/memorization/ModeReferenceRecall';
import { HeatWordsPanel } from '@/components/memorization/HeatWordsPanel';
import { getMemorizationModeCopy } from '@/domains/memorization/ui-copy';
import { TranslationMenu } from '@/components/memorization/TranslationMenu';
import { FullScreenPage } from '@/components/layout/FullScreenPage';
import { WorkspaceSkeleton } from '@/components/ui/ScreenSkeletons';
import {
  workspaceStatusTone,
  type WorkspaceStatusTone,
} from '@/domains/memorization/workspace-status';

type StatusTone = WorkspaceStatusTone;

/** La règle vit dans le domaine : l'écran ne fait que l'appeler. */
function statusTone(
  record: ReturnType<typeof useMemorizationWorkspace>['record'],
  nextReviewAt: Date | null,
): StatusTone {
  return workspaceStatusTone({ record, nextReviewAt });
}

function statusLabel(
  tone: StatusTone,
  t: ReturnType<typeof useTranslation>['t'],
): string {
  switch (tone) {
    case 'new':
      return t('workspace.status.new', 'Nouveau');
    case 'due':
      return t('workspace.status.due', 'À revoir');
    case 'consolidated':
      return t('workspace.status.consolidated', 'Consolidation');
  }
}

function formatDue(
  due: Date | null,
  t: ReturnType<typeof useTranslation>['t'],
): string | null {
  if (!due) return null;
  const days = Math.ceil((due.getTime() - Date.now()) / 86_400_000);
  if (days <= 0) return t('workspace.dueNow', "aujourd'hui");
  if (days === 1) return t('workspace.dueTomorrow', 'demain');
  return `J+${days}`;
}

export default function MemorizationWorkspace() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { t, i18n } = useTranslation();
  const modeCopy = getMemorizationModeCopy(i18n?.resolvedLanguage || i18n?.language);
  const setBibleTranslation = useSettingsStore((s) => s.setBibleTranslation);

  const coords = useMemo(() => {
    const reference = params.get('reference');
    if (reference && !params.get('bookId')) {
      const parsed = parseWorkspaceReference(reference);
      return parsed
        ? {
            ...parsed,
            translationId: params.get('translationId') || parsed.translationId,
          }
        : null;
    }
    const bookId = params.get('bookId');
    const chapter = parseInt(params.get('chapter') ?? '', 10);
    const verseNumbers = parsePracticeSelection(
      params.get('verses') ??
        (params.get('verseEnd')
          ? `${params.get('verseStart') || params.get('verse')}-${params.get('verseEnd')}`
          : params.get('verseStart') || params.get('verse') || ''),
    );
    const verse = verseNumbers?.[0];
    if (!bookId || !chapter || !verse || !verseNumbers) return null;
    const translationId =
      (params.get('translationId') ??
        useSettingsStore.getState().bibleTranslation) ||
      'lsg';
    return { bookId, chapter, verse, verseNumbers, translationId };
  }, [params]);

  const workspace = useMemorizationWorkspace(
    coords ?? { bookId: '', chapter: 0, verse: 0, translationId: 'lsg' },
  );

  const [mode, setMode] = useState<ModeId>('reveal');
  const [lastScore, setLastScore] = useState<number | null>(null);

  const switchMode = useCallback((next: ModeId) => {
    runViewTransition(() => {
      setMode(next);
      setLastScore(null);
    });
  }, []);

  // §5.4 / D8 : Raccourcis clavier 1–5 sur bureau (ignorés dans un champ texte).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      const map: Record<string, ModeId> = {
        '1': 'reveal',
        '2': 'mask',
        '3': 'cards',
        '4': 'reference',
        '5': 'write',
      };
      const next = map[event.key];
      if (next && next !== mode) {
        event.preventDefault();
        hapticSelection();
        switchMode(next);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, switchMode]);

  const recommendedNext: ModeId | null = useMemo(
    () => recommendedNextMode(mode, lastScore),
    [mode, lastScore],
  );

  const recommendNext = (score: number) => {
    setLastScore(score);
  };

  const passToNext = () => {
    // Jump to the recommended mode (default: next in the reveal -> mask →
    // cards → reference → write order).
    switchMode(nextModeInLoop(mode));
  };

  const changeTranslation = (id: string) => {
    setBibleTranslation(id);
    // Rebuild the coordinates with the new translation; the workspace
    // hook reloads via its effect when coords.translationId changes.
    if (coords) {
      const next = { ...coords, translationId: id };
      // Force a re-run by mutating the URL search params.
      navigate(
        `/memorization/workspace?bookId=${next.bookId}&chapter=${next.chapter}&verses=${next.verseNumbers?.join(',') || next.verse}&translationId=${id}`,
        { replace: true },
      );
    }
  };

  const { status, referenceLabel, verseText, record, nextReviewAt, rate } =
    workspace;

  const tone = statusTone(record, nextReviewAt);
  const dueLabel = formatDue(nextReviewAt, t);

  if (!coords) {
    return (
      <FullScreenPage
        title={referenceLabel || t('workspace.title', 'Mémorisation')}
        subtitle={statusLabel(tone, t)}
        backPath="/tabs/home"
      >
        <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
          <p className="text-base text-error">
            {t('errors.verseNotFound', 'Verset non disponible')}
          </p>
          <button
            onClick={() => navigate('/bible/explorer')}
            className="mt-4 rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-on-primary shadow-sm active:scale-95"
          >
            {t('workspace.openBible', 'Ouvrir la Bible')}
          </button>
        </div>
      </FullScreenPage>
    );
  }

  const modeProps = {
    text: verseText,
    referenceLabel,
    record,
    onRate: rate,
    onRecommendNext: recommendNext,
    onNextMode: passToNext,
  };

  return (
    <FullScreenPage showBack={false} className="p-0">
      <div className="flex min-h-full flex-col">
        {/* Top app bar (mirrors the croquis D/E/F) */}
        <ShellHeader
          title={
            mode === 'write'
              ? t('workspace.writingRecall', 'Rappel par écriture')
              : workspace.passageReference
          }
          subtitle={`${statusLabel(tone, t)}${dueLabel ? ` · ${dueLabel}` : ''}`}
          onBack={() => goBackSafely(navigate)}
          right={
            mode !== 'write' && (
              <button
                onClick={() =>
                  navigate(
                    `/comparison/translation?bookId=${coords.bookId}&chapter=${coords.chapter}&verse=${workspace.verses[workspace.activeVerseIndex]?.number ?? coords.verse}`,
                  )
                }
                className="touch-target flex min-h-12 min-w-12 items-center justify-center rounded-sm text-text-secondary"
                aria-label={t('workspace.compare', 'Comparer')}
              >
                <DuoIcon icon={ArrowLeftRight} size={20} />
              </button>
            )
          }
          subtitleExtra={
            <TranslationMenu
              translationId={coords.translationId}
              onSelect={changeTranslation}
            />
          }
        />

        {/* Stable method navigation, before the exercise on every viewport. */}
        <ModeSwitcher
          active={mode}
          onChange={switchMode}
          recommendedNext={recommendedNext}
        />

        {/* Body */}
        <div
          className="mx-auto w-full max-w-prose flex-1 px-4 pb-12 sm:px-6"
          aria-busy={status === 'loading'}
        >
          {status === 'loading' && (
            <div className="py-4">
              <WorkspaceSkeleton
                label={t('workspace.loading', 'Chargement du verset...')}
              />
            </div>
          )}

          {status === 'error' && <LocalReadError onRetry={workspace.retry} />}

          {status === 'ready' && (
            <div className="space-y-4 pt-3">
              {/* §5.4 / D8 : ancre persistante [data-workspace-verse] à position fixe (±0 px) entre les 4 modes */}
              <div
                data-workspace-verse=""
                style={{ viewTransitionName: 'workspace-verse' }}
              >
                {mode === 'reveal' && (
                  <ModeReveal
                    {...modeProps}
                    referenceLabel={workspace.passageReference}
                    verses={workspace.verses}
                  />
                )}
                {mode === 'mask' && (
                  <ModeMask key={referenceLabel} {...modeProps} />
                )}
                {mode === 'cards' && (
                  <ModeCards key={referenceLabel} {...modeProps} />
                )}
                {mode === 'reference' && (
                  <ModeReferenceRecall
                    key={referenceLabel}
                    {...modeProps}
                    onNextMode={passToNext}
                  />
                )}
                {mode === 'write' && (
                  <ModeWrite key={referenceLabel} {...modeProps} />
                )}
              </div>

              {/* Sortie de boucle : après une vérification (Écrire), renvoyer
                  explicitement le verset vers l'espacement FSRS plutôt qu'une
                  impasse. lastScore est le score LCS de la dernière vérification. */}
              {mode === 'write' && lastScore !== null && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface-tint px-4 py-3">
                  <p className="flex-1 text-xs text-text-secondary">
                    {modeCopy.loopComplete}
                  </p>
                  <Button
                    variant="outline"
                    className="min-h-12"
                    onClick={() => navigate('/review/queue')}
                  >
                    {modeCopy.sendToReview}
                  </Button>
                </div>
              )}

              {mode !== 'reveal' && workspace.verses.length > 1 && (
                <nav
                  aria-label={t('rehearsal.passageNavigation')}
                  className="space-y-4 border-t border-border py-6"
                >
                  <p role="status" className="text-sm text-text-secondary">
                    {t(
                      mode === 'write'
                        ? 'practicePolish.passagePosition'
                        : 'rehearsal.currentVerse',
                      {
                        current: workspace.activeVerseIndex + 1,
                        total: workspace.verses.length,
                        reference: referenceLabel,
                      },
                    )}
                  </p>
                  <p className="text-sm text-text-secondary">
                    {t('rehearsal.individualRating')}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {workspace.verses.map((verse, index) => (
                      <Button
                        key={verse.number}
                        variant={
                          workspace.activeVerseIndex === index
                            ? 'secondary'
                            : 'ghost'
                        }
                        className="min-h-12"
                        aria-pressed={workspace.activeVerseIndex === index}
                        onClick={() => {
                          workspace.selectVerse(index);
                          setLastScore(null);
                        }}
                      >
                        {t('rehearsal.verseNumber', {
                          number: mode === 'write' ? index + 1 : verse.number,
                        })}
                      </Button>
                    ))}
                  </div>
                </nav>
              )}

              {/* Mots à risque — signal visible et réversible (Horizon 1 #2).
                  Affiché seulement si la tentative a révélé des échecs. */}
              <HeatWordsPanel record={record} />
            </div>
          )}
        </div>
      </div>
    </FullScreenPage>
  );
}

/**
 * The top app bar that matches the croquis (D/E/F) — back on the left,
 * a bold title "Jean 3:16" centered, and the "LSG ▾ · état · J+[X]"
 * subtitle under it. A right button is optional (compare / fullscreen, etc.).
 */
function ShellHeader({
  title,
  subtitle,
  subtitleExtra,
  right,
  onBack,
}: {
  title: string;
  subtitle: string;
  subtitleExtra?: React.ReactNode;
  right?: React.ReactNode;
  onBack: () => void;
}) {
  const { t } = useTranslation();
  return (
    <header className="border-b border-border bg-background">
      <div className="flex items-center justify-between gap-2 px-4 pb-2 pt-4">
        <button
          onClick={onBack}
          className="touch-target flex min-h-12 min-w-12 items-center justify-center rounded-sm text-text-secondary"
          aria-label={t('common.back')}
        >
          <DuoIcon icon={ArrowLeft} size={20} className="directional" />
        </button>
        <div className="flex min-w-0 flex-1 flex-col items-center">
          <h1 className="page-title break-words !font-normal text-text-primary">
            {title}
          </h1>
          {subtitle && (
            <div className="mt-0.5 flex items-center gap-1 text-xs text-text-muted">
              {subtitleExtra}
              <span>·</span>
              <span className="max-w-[40vw] truncate">{subtitle}</span>
            </div>
          )}
        </div>
        <div className="flex min-h-12 min-w-12 items-center justify-center">
          {right}
        </div>
      </div>
    </header>
  );
}
