import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  ArrowRight01Icon as ArrowRight,
  RotateCcwIcon as RotateCcw,
  UndoLeft01Icon as UndoLeft,
} from '@/components/ui/solar-icons';
import { hapticSuccess, hapticTap } from '@/lib/haptics';
import { cn } from '@/lib/utils';
import {
  buildRevealSteps,
  type PracticeVerse,
  type RevealLevel,
} from '@/domains/memorization/practice-passage';
import { Rating as FsrsRating } from '@/domains/fsrs';
import type { MemorizationRecord } from '@/domains/memorization/entities';
import type { WorkspaceRateContext } from '@/hooks/useMemorizationWorkspace';
import { getMemorizationModeCopy } from '@/domains/memorization/ui-copy';

export interface ModeRevealProps {
  text: string;
  referenceLabel: string;
  verses?: PracticeVerse[];
  record?: MemorizationRecord | null;
  onRate?: (rating: FsrsRating, context?: WorkspaceRateContext) => Promise<void>;
  onRecommendNext?: (score: number) => void;
  onNextMode?: () => void;
}

const LEVELS: readonly RevealLevel[] = ['word', 'phrase', 'verse'];

function countWords(fragment: string): number {
  const trimmed = fragment.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function buildBlankGroupMask(fragment: string): string {
  const tokens = fragment.trim().split(/\s+/).filter(Boolean);
  return tokens.map((tok) => '\u00A0'.repeat(Math.max(2, tok.length))).join(' ');
}

export function ModeReveal(props: ModeRevealProps) {
  // A changed passage is a new exercise, even if the component stays mounted.
  const identity = JSON.stringify(props.verses ?? props.text);
  return <RevealPassage key={identity} {...props} />;
}

function RevealPassage({
  text,
  verses,
  referenceLabel,
  onRate,
  onRecommendNext,
  onNextMode,
}: ModeRevealProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n?.resolvedLanguage || i18n?.language;
  const copy = useMemo(() => getMemorizationModeCopy(lang), [lang]);
  const startedAtRef = useRef<number>(Date.now());

  const source = useMemo(() => {
    if (verses && verses.length > 0) return verses;
    const matchRef = referenceLabel.match(/:(\d+)/);
    const firstVerseNum = matchRef ? parseInt(matchRef[1], 10) : 1;
    return text
      .split(/\n+/)
      .filter((line) => line.trim())
      .map((line, index) => ({ number: firstVerseNum + index, text: line }));
  }, [verses, text, referenceLabel]);

  const [level, setLevel] = useState<RevealLevel>('phrase');
  const steps = useMemo(() => buildRevealSteps(source, level), [source, level]);
  const [revealed, setRevealed] = useState(0);
  const [fresh, setFresh] = useState(false);
  const [anchored, setAnchored] = useState(false);
  const [anchoring, setAnchoring] = useState(false);
  const [saveError, setSaveError] = useState(false);

  const complete = steps.length > 0 && revealed >= steps.length;
  const levelIndex = Math.max(0, LEVELS.indexOf(level));

  const { totalWords, revealedWords } = useMemo(() => {
    let total = 0;
    let shown = 0;
    steps.forEach((step, idx) => {
      const w = countWords(step.text);
      total += w;
      if (idx < revealed) shown += w;
    });
    return { totalWords: total, revealedWords: shown };
  }, [steps, revealed]);

  const progressPct =
    totalWords > 0 ? Math.round((revealedWords / totalWords) * 100) : 0;

  const advance = useCallback(() => {
    if (steps.length === 0 || revealed >= steps.length) return;
    const next = revealed + 1;
    setRevealed(next);
    setFresh(true);
    if (next === steps.length) {
      hapticSuccess();
      onRecommendNext?.(1);
    } else {
      hapticTap();
    }
  }, [revealed, steps.length, onRecommendNext]);

  const handleAnchorInitial = useCallback(async () => {
    if (!onRate || anchoring || anchored) return;
    setAnchoring(true);
    setSaveError(false);
    try {
      await onRate(FsrsRating.GOOD, {
        modality: 'discover',
        durationMs: Math.max(1000, Date.now() - startedAtRef.current),
      });
      hapticSuccess();
      setAnchored(true);
    } catch {
      setSaveError(true);
    } finally {
      setAnchoring(false);
    }
  }, [onRate, anchoring, anchored]);

  const handleContinueToMask = useCallback(() => {
    if (onRate && !anchored && !anchoring) {
      void handleAnchorInitial();
    }
    onNextMode?.();
  }, [onRate, anchored, anchoring, handleAnchorInitial, onNextMode]);

  // §4.2 : Espace / Entrée = révéler (si le focus n'est pas dans un champ ni sur un bouton).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key !== ' ' && event.key !== 'Enter') return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable ||
          Boolean(target.closest('button, [role="radio"], a')))
      ) {
        return;
      }
      event.preventDefault();
      if (!complete) {
        advance();
      } else if (onNextMode) {
        handleContinueToMask();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [complete, advance, onNextMode, handleContinueToMask]);

  const headerVerseLabel = useMemo(() => {
    if (source.length === 1) {
      return t('rehearsal.verseNumber', 'Verset {{number}}', {
        number: source[0].number,
      });
    }
    if (source.length > 1) {
      return `${t('rehearsal.verseNumber', 'Verset {{number}}', {
        number: source[0].number,
      })}–${source[source.length - 1].number}`;
    }
    return referenceLabel;
  }, [source, referenceLabel, t]);

  let offset = 0;

  return (
    <section aria-label={referenceLabel}>
      {/* Zone live lecteur d'écran sans jamais exposer le texte caché */}
      <p role="status" aria-live="polite" className="sr-only">
        {t('workspace.revealLiveStatus', '{{current}} parties sur {{total}} révélées', {
          current: revealed,
          total: steps.length,
        })}
      </p>

      {/* (1) Sélecteur de niveau à 3 options avec curseur glissant */}
      <div
        className="mem4-seg"
        style={{ '--i': levelIndex } as CSSProperties}
        role="radiogroup"
        aria-label={t('practicePolish.revealLevel', 'Niveau de révélation')}
        aria-description={t(
          'workspace.revealLevelResetDesc',
          "Changer de niveau recommence l’exercice",
        )}
      >
        {LEVELS.map((value) => (
          <button
            type="button"
            role="radio"
            key={value}
            aria-checked={level === value}
            onClick={() => {
              setLevel(value);
              setRevealed(0);
              setFresh(false);
              onRecommendNext?.(0);
            }}
          >
            {t(`practicePolish.level_${value}`)}
          </button>
        ))}
      </div>

      {/* (2) Carte du verset */}
      {steps.length === 0 ? (
        <p role="alert">{t('practice.passageUnavailable')}</p>
      ) : (
        <>
          <div
            className={cn('mem4-card', !complete && 'cursor-pointer')}
            onClick={!complete ? advance : undefined}
          >
            <div className="mem4-meta" aria-hidden="true">
              <span>{headerVerseLabel}</span>
              <span className="tabular-nums">
                {revealed} / {steps.length}
              </span>
            </div>

            <div className="space-y-4">
              {source.map((verse) => {
                const verseSteps = steps.filter(
                  (step) => step.verseNumber === verse.number,
                );
                const from = offset;
                offset += verseSteps.length;

                return (
                  <div
                    key={verse.number}
                    data-practice-verse={verse.number}
                    className={cn(
                      source.length > 1 &&
                        'border-b border-border/50 pb-4 last:border-b-0 last:pb-0',
                    )}
                  >
                    {source.length > 1 && (
                      <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-text-muted">
                        {t('rehearsal.verseNumber', { number: verse.number })}
                      </span>
                    )}
                    <p className="mem4-ver !mb-0 whitespace-pre-wrap">
                      {verseSteps.map((step, localIdx) => {
                        const globalIdx = from + localIdx;
                        if (globalIdx < revealed) {
                          const isFresh = fresh && globalIdx === revealed - 1;
                          return (
                            <span
                              key={localIdx}
                              data-revealed-text=""
                              className={cn('mem4-w done', isFresh && 'is-fresh')}
                            >
                              {step.text}
                            </span>
                          );
                        }

                        // §4.2 : AUCUN caractère du texte caché dans le DOM.
                        const isNext = globalIdx === revealed;
                        if (level === 'word') {
                          const charCount = step.text.trim().length;
                          return (
                            <span key={localIdx} aria-hidden="true">
                              <span
                                data-hidden-part=""
                                className={cn('mem4-w-mask', isNext && 'is-next')}
                                style={{
                                  width: `${Math.max(1.8, Number((charCount * 0.88).toFixed(2)))}ch`,
                                }}
                              />{' '}
                            </span>
                          );
                        }

                        return (
                          <span key={localIdx} aria-hidden="true">
                            <span
                              data-hidden-group=""
                              className={cn('mem4-group-mask', isNext && 'is-next')}
                            >
                              {buildBlankGroupMask(step.text)}
                            </span>{' '}
                          </span>
                        );
                      })}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="mem4-pg mt-4" aria-hidden="true">
              <b style={{ '--p': `${progressPct}%` } as CSSProperties} />
            </div>
          </div>

          {/* (3) Dock d'actions sur une seule rangée */}
          <div className="mem4-dk">
            <button
              type="button"
              tabIndex={revealed === 0 ? -1 : 0}
              aria-hidden={revealed === 0 ? 'true' : undefined}
              aria-label={t('rehearsal.hideLast', 'Masquer la dernière partie')}
              className={cn('mem4-ic', revealed === 0 && 'is-off')}
              onClick={() => {
                setRevealed((value) => Math.max(0, value - 1));
                setFresh(false);
                onRecommendNext?.(0);
              }}
            >
              <DuoIcon icon={UndoLeft} size={20} />
            </button>

            {!complete ? (
              <button type="button" className="mem4-pri" onClick={advance}>
                <span>{t('workspace.revealNext', 'Révéler')}</span>
                <kbd aria-hidden="true">
                  {t('workspace.spaceKey', 'Espace')}
                </kbd>
              </button>
            ) : onNextMode ? (
              <button
                type="button"
                className="mem4-pri"
                onClick={handleContinueToMask}
              >
                <span>{t('workspace.passToMask', 'Passer à Masquer')}</span>
                <DuoIcon icon={ArrowRight} size={20} className="directional" />
              </button>
            ) : onRate && !anchored ? (
              <button
                type="button"
                className="mem4-pri"
                disabled={anchoring}
                onClick={() => void handleAnchorInitial()}
              >
                <span>{copy.anchorInitialCta}</span>
              </button>
            ) : (
              <button
                type="button"
                className="mem4-pri"
                onClick={() => {
                  setRevealed(0);
                  setFresh(false);
                  onRecommendNext?.(0);
                }}
              >
                <span>{t('rehearsal.restart', 'Recommencer')}</span>
              </button>
            )}

            <button
              type="button"
              tabIndex={revealed === 0 ? -1 : 0}
              aria-hidden={revealed === 0 ? 'true' : undefined}
              aria-label={t('rehearsal.restart', 'Recommencer')}
              className={cn('mem4-ic', revealed === 0 && 'is-off')}
              onClick={() => {
                setRevealed(0);
                setFresh(false);
                onRecommendNext?.(0);
              }}
            >
              <DuoIcon icon={RotateCcw} size={20} />
            </button>
          </div>
        </>
      )}

      {saveError && (
        <p role="alert" className="mt-3 text-center text-sm text-error">
          {t('practice.ratingSaveError')}
        </p>
      )}
    </section>
  );
}
export default ModeReveal;
