import { parsePracticeSelection } from '@/domains/memorization/practice-passage';
import { Button } from '@/components/ui/button';
import { LocalReadError } from '@/components/ui/LocalReadError';
import { goBackSafely } from '@/lib/navigation';
/**
 * Memorization Workspace — Phase 4 editorial workspace (§4.1–§4.5).
 *
 *   - Header (§4.1): 40px ghost back · serif title "2 Corinthiens 10:5" with
 *     "LSG ⌄" chip & status underneath · 40px ghost Compare.
 *   - 4 equal-column mode tabs with sliding 2px accent indicator + 1–4 shortcuts:
 *       1 · Révéler (par défaut)
 *       2 · Masquer
 *       3 · Cartes
 *       4 · Écrire
 */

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
  isMemorizationMethod,
  MEMORIZATION_METHOD_LABEL_KEYS,
} from '@/services/memorization-method-route';
import {
  useMemorizationWorkspace,
  parseWorkspaceReference,
} from '@/hooks/useMemorizationWorkspace';
import { ModeSwitcher, type ModeId } from '@/components/memorization/ModeSwitcher';
import { getMemorizationModeCopy } from '@/domains/memorization/ui-copy';
import { ModeReveal } from '@/components/memorization/ModeReveal';
import { ModeMask } from '@/components/memorization/ModeMask';
import { ModeCards } from '@/components/memorization/ModeCards';
import { ModeWrite } from '@/components/memorization/ModeWrite';
import { ModeInitials } from '@/components/memorization/ModeInitials';
import { HeatWordsPanel } from '@/components/memorization/HeatWordsPanel';
import { TranslationMenu } from '@/components/memorization/TranslationMenu';
import { FullScreenPage } from '@/components/layout/FullScreenPage';
import { WorkspaceSkeleton } from '@/components/ui/ScreenSkeletons';
import {
  workspaceStatusTone,
  type WorkspaceStatusTone,
} from '@/domains/memorization/workspace-status';

type StatusTone = WorkspaceStatusTone;

function statusTone(
  record: ReturnType<typeof useMemorizationWorkspace>['record'],
  nextReviewAt: Date | null,
): StatusTone {
  return workspaceStatusTone({ record, nextReviewAt });
}

function statusLabel(tone: StatusTone, t: ReturnType<typeof useTranslation>['t']): string {
  switch (tone) {
    case 'new':
      return t('workspace.status.new', 'Nouveau');
    case 'due':
      return t('workspace.status.due', 'À revoir');
    case 'consolidated':
      return t('workspace.status.consolidated', 'Consolidation');
  }
}

function formatDue(due: Date | null, t: ReturnType<typeof useTranslation>['t']): string | null {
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
  const methodParam = params.get('method');
  const methodLabel = isMemorizationMethod(methodParam)
    ? t(MEMORIZATION_METHOD_LABEL_KEYS[methodParam])
    : null;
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
      (params.get('translationId') ?? useSettingsStore.getState().bibleTranslation) || 'lsg';
    return { bookId, chapter, verse, verseNumbers, translationId };
  }, [params]);

  const workspace = useMemorizationWorkspace(
    coords ?? { bookId: '', chapter: 0, verse: 0, translationId: 'lsg' },
  );

  const initialMode = useMemo<ModeId>(() => {
    const m = params.get('mode');
    return m === 'mask' || m === 'cards' || m === 'initials' || m === 'write' ? m : 'reveal';
  }, [params]);

  const [mode, setMode] = useState<ModeId>(initialMode);
  const [lastScore, setLastScore] = useState<number | null>(null);
  const [ratedVerseNumbers, setRatedVerseNumbers] = useState<Set<number>>(new Set());

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    setRatedVerseNumbers(new Set());
  }, [workspace.passageReference, coords?.translationId]);

  const switchMode = useCallback((next: ModeId) => {
    runViewTransition(() => {
      setMode(next);
      setLastScore(null);
    });
  }, []);

  // §4.1 : Raccourcis clavier 1–4 changent de mode (ignorés dans un champ texte).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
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
        '4': 'initials',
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

  const recommendedNext: ModeId | null = useMemo(() => {
    if (mode === 'reveal') return lastScore !== null && lastScore >= 0.9 ? 'mask' : null;
    if (mode === 'mask') return lastScore !== null && lastScore >= 0.9 ? 'cards' : null;
    if (mode === 'cards') return lastScore !== null && lastScore >= 0.9 ? 'initials' : null;
    if (mode === 'initials') return lastScore !== null && lastScore >= 0.85 ? 'write' : null;
    return null;
  }, [mode, lastScore]);

  const recommendNext = (score: number) => {
    setLastScore(score);
  };

  const passToNext = () => {
    const order: ModeId[] = ['reveal', 'mask', 'cards', 'initials', 'write'];
    const idx = order.indexOf(mode);
    switchMode(order[Math.min(idx + 1, order.length - 1)]);
  };

  const changeTranslation = (id: string) => {
    setBibleTranslation(id);
    if (coords) {
      const next = { ...coords, translationId: id };
      void navigate(
        `/memorization/workspace?bookId=${next.bookId}&chapter=${next.chapter}&verses=${next.verseNumbers?.join(',') || next.verse}&translationId=${id}`,
        { replace: true },
      );
    }
  };

  const handleRate = useCallback(
    async (...args: Parameters<typeof workspace.rate>) => {
      const [rating, context] = args;
      const activeVerse = workspace.verses[workspace.activeVerseIndex]?.number;
      await workspace.rate(rating, context);
      if (activeVerse !== undefined && context?.modality !== 'discover') {
        setRatedVerseNumbers((prev) => new Set(prev).add(activeVerse));
      }
    },
    [workspace],
  );

  const { status, referenceLabel, verseText, record, nextReviewAt } = workspace;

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
            onClick={() => void navigate('/bible/explorer')}
            className="mt-4 rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-on-primary shadow-sm active:scale-95"
          >
            {t('workspace.openBible', 'Ouvrir la Bible')}
          </button>
        </div>
      </FullScreenPage>
    );
  }

  const allRated =
    workspace.verses.length > 0 &&
    workspace.verses.every((verse) => ratedVerseNumbers.has(verse.number));

  const modeProps = {
    text: verseText,
    referenceLabel,
    record,
    onRate: handleRate,
    onRecommendNext: recommendNext,
    onNextMode: passToNext,
  };

  const subtitleText = `${statusLabel(tone, t)}${dueLabel ? ` · ${dueLabel}` : ''}`;

  return (
    <FullScreenPage showBack={false} className="p-0">
      <div className="mem4-page">
        <div className="mem4-shell">
          <ShellHeader
            title={
              mode === 'write'
                ? t('workspace.writingRecall', 'Rappel par écriture')
                : mode === 'initials'
                  ? getMemorizationModeCopy(i18n?.resolvedLanguage || i18n?.language).initialsTitle
                  : workspace.passageReference
            }
            subtitle={subtitleText}
            methodLabel={methodLabel}
            onBack={() => goBackSafely(navigate)}
            right={
              mode !== 'write' ? (
                <button
                  type="button"
                  onClick={() =>
                    void navigate(
                      `/comparison/translation?bookId=${coords.bookId}&chapter=${coords.chapter}&verse=${workspace.verses[workspace.activeVerseIndex]?.number ?? coords.verse}`,
                    )
                  }
                  className="mem4-ghost"
                  aria-label={t('workspace.compare', 'Comparer')}
                >
                  <DuoIcon icon={ArrowLeftRight} size={20} />
                </button>
              ) : (
                <span aria-hidden="true" />
              )
            }
            subtitleExtra={
              <TranslationMenu translationId={coords.translationId} onSelect={changeTranslation} />
            }
          />

          <ModeSwitcher active={mode} onChange={switchMode} recommendedNext={recommendedNext} />

          {status === 'loading' && (
            <div className="py-4">
              <WorkspaceSkeleton label={t('workspace.loading', 'Chargement du verset…')} />
            </div>
          )}

          {status === 'error' && <LocalReadError onRetry={workspace.retry} />}

          {status === 'ready' && (
            <div>
              <div
                key={mode}
                className="mem4-view"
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
                {mode === 'mask' && <ModeMask key={referenceLabel} {...modeProps} />}
                {mode === 'cards' && (
                  <ModeCards
                    key={referenceLabel}
                    {...modeProps}
                    translationId={coords.translationId}
                    nextReviewAt={nextReviewAt}
                    emptyQueue={params.get('emptyQueue') === '1'}
                  />
                )}
                {mode === 'initials' && <ModeInitials key={referenceLabel} {...modeProps} />}
                {mode === 'write' && <ModeWrite key={referenceLabel} {...modeProps} />}
              </div>

              <HeatWordsPanel record={record} />

              {mode !== 'reveal' && workspace.verses.length > 1 && (
                <nav
                  aria-label={t('rehearsal.passageNavigation')}
                  className="mt-6 space-y-4 border-t border-border pt-6"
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
                  <p className="text-sm text-text-secondary">{t('rehearsal.individualRating')}</p>
                  <div className="flex flex-wrap gap-2">
                    {workspace.verses.map((verse, index) => (
                      <Button
                        key={verse.number}
                        variant={workspace.activeVerseIndex === index ? 'secondary' : 'ghost'}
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

              {allRated && (
                <section
                  aria-label={t('practice.sessionEnd')}
                  className="mt-6 rounded-xl border border-border p-4"
                >
                  <p role="status" className="text-base font-semibold text-text-primary">
                    {t('session.passageComplete', 'Passage terminé !')}
                  </p>
                  <p className="mt-2 text-sm text-text-secondary">
                    {t('practice.sessionEndHint')}
                  </p>
                  <Button
                    className="mt-4 min-h-12 w-full"
                    onClick={() =>
                      void navigate('/memorization/confirm', {
                        state: {
                          reference: workspace.passageReference,
                          interval: workspace.record?.fsrsState?.nextInterval ?? undefined,
                        },
                      })
                    }
                  >
                    {t('session.proceed', 'Continuer')}
                  </Button>
                </section>
              )}
            </div>
          )}
        </div>
      </div>
    </FullScreenPage>
  );
}

function ShellHeader({
  title,
  subtitle,
  subtitleExtra,
  methodLabel,
  right,
  onBack,
}: {
  title: string;
  subtitle: string;
  subtitleExtra?: React.ReactNode;
  methodLabel?: string | null;
  right?: React.ReactNode;
  onBack: () => void;
}) {
  const { t } = useTranslation();
  return (
    <header className="mem4-hd">
      <button type="button" onClick={onBack} className="mem4-ghost" aria-label={t('common.back')}>
        <DuoIcon icon={ArrowLeft} size={20} className="directional" />
      </button>
      <div className="min-w-0">
        <h1 className="page-title">{title}</h1>
        <div className="mem4-sub">
          {methodLabel && (
            <span
              className="rounded-full border border-border px-2.5 py-1 text-sm font-semibold text-text-secondary"
              data-method-label={methodLabel}
            >
              {methodLabel}
            </span>
          )}
          {subtitleExtra}
          {subtitle && <span className="truncate">{subtitle}</span>}
        </div>
      </div>
      {right ?? <span aria-hidden="true" />}
    </header>
  );
}
