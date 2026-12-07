import { RecallFlipCard } from './RecallFlipCard';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import { ArrowRight01Icon as ArrowRight } from '@/components/ui/solar-icons';
import { Rating as FsrsRating } from '@/services/review-rating-service';
import {
  buildRatingPreviews,
  describeMemoryPhase,
  evaluateLearningAttempt,
} from '@/domains/fsrs';
import type { MemorizationRecord } from '@/domains/memorization/entities';
import type { WorkspaceRateContext } from '@/hooks/useMemorizationWorkspace';
import { getMemorizationService } from '@/services/memorization-service-factory';
import { bibleTranslationDisplayName } from '@/services/bible-translation-names';
import { prefersReducedMotion } from '@/lib/motion';
import { hapticSuccess, hapticTap } from '@/lib/haptics';
import { cn } from '@/lib/utils';

export interface ModeCardsProps {
  text: string;
  referenceLabel: string;
  record?: MemorizationRecord | null;
  translationId?: string;
  nextReviewAt?: Date | null;
  emptyQueue?: boolean;
  onRate: (rating: FsrsRating, context?: WorkspaceRateContext) => Promise<void>;
  onRecommendNext?: (score: number) => void;
  onNextMode?: () => void;
}

interface ExtraDueCard {
  id: string;
  reference: string;
  text: string;
  translationId: string;
  record: MemorizationRecord;
}

function formatNextDueDate(
  due: Date | null | undefined,
  fallbackInterval: string | null,
  t: ReturnType<typeof useTranslation>['t'],
): string {
  if (fallbackInterval) {
    return t('workspace.emptyQueueNextDue', 'Prochaine échéance : {{due}}', {
      due: fallbackInterval,
    });
  }
  if (!due) {
    return t(
      'workspace.emptyQueueAllCaughtUp',
      'Toutes vos révisions du jour sont planifiées.',
    );
  }
  const diffMs = due.getTime() - Date.now();
  if (diffMs <= 0) {
    return t('workspace.emptyQueueNextDue', 'Prochaine échéance : {{due}}', {
      due: t('workspace.dueNow', "aujourd'hui"),
    });
  }
  const mins = Math.round(diffMs / 60_000);
  if (mins < 60) {
    return t('workspace.emptyQueueNextDue', 'Prochaine échéance : {{due}}', {
      due: `${Math.max(1, mins)} min`,
    });
  }
  const hours = Math.round(diffMs / 3_600_000);
  if (hours < 24) {
    return t('workspace.emptyQueueNextDue', 'Prochaine échéance : {{due}}', {
      due: `${hours} h`,
    });
  }
  const days = Math.ceil(diffMs / 86_400_000);
  return t('workspace.emptyQueueNextDue', 'Prochaine échéance : {{due}}', {
    due: days === 1 ? t('workspace.dueTomorrow', 'demain') : `J+${days}`,
  });
}

/** One explicitly selected verse first; never substitute historical record.verseTexts
 * for the actual current passage, and never advance another verse's scheduler silently. */
export function ModeCards(props: ModeCardsProps) {
  return (
    <RecallCard
      key={`${props.referenceLabel}:${props.text}:${props.emptyQueue ? 'empty' : 'active'}`}
      {...props}
    />
  );
}

function RecallCard({
  text,
  referenceLabel,
  record,
  translationId = 'lsg',
  nextReviewAt,
  emptyQueue = false,
  onRate,
  onRecommendNext,
  onNextMode,
}: ModeCardsProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n?.resolvedLanguage || i18n?.language;

  const [extraDue, setExtraDue] = useState<ExtraDueCard[]>([]);
  const [cardIndex, setCardIndex] = useState(emptyQueue ? 1 : 0);
  const [flipped, setFlipped] = useState(false);
  const [flipCount, setFlipCount] = useState(0);
  const [firstRecallMs, setFirstRecallMs] = useState<number>(0);
  const [saving, setSaving] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [lastIntervalText, setLastIntervalText] = useState<string | null>(null);

  const mountedAtRef = useRef<number>(Date.now());
  const lock = useRef(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Hydrate real due count from scheduler (excluding current verse to prevent duplicates)
  useEffect(() => {
    if (emptyQueue) return;
    let cancelled = false;
    void (async () => {
      try {
        const profileId = record?.learnerProfileId || 'default';
        const svc = getMemorizationService(profileId) as {
          getDueRecords?: (
            now?: number,
            learnerProfileId?: string,
          ) => Promise<MemorizationRecord[]>;
        };
        if (typeof svc?.getDueRecords !== 'function') return;
        const due = await svc.getDueRecords(Date.now(), profileId);
        if (cancelled || !Array.isArray(due)) return;
        const currentId = record?.id;
        const others: ExtraDueCard[] = due
          .filter(
            (r) =>
              r &&
              r.id !== currentId &&
              r.bibleVerseReference !== referenceLabel &&
              Boolean(r.bibleVerseText?.trim()),
          )
          .map((r) => ({
            id: r.id,
            reference: r.bibleVerseReference,
            text: r.bibleVerseText,
            translationId: r.translationId || translationId,
            record: r,
          }));
        setExtraDue(others);
      } catch {
        /* Safe fallback to current workspace card */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [emptyQueue, record?.id, record?.learnerProfileId, referenceLabel, translationId]);

  useEffect(
    () => () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
    },
    [],
  );

  const totalCards = emptyQueue ? 0 : 1 + extraDue.length;
  const remaining = Math.max(0, totalCards - cardIndex);
  const isQueueDone = remaining === 0;

  const activeExtra = cardIndex > 0 ? extraDue[cardIndex - 1] : null;
  const activeReference = activeExtra ? activeExtra.reference : referenceLabel;
  const activeText = activeExtra ? activeExtra.text : text;
  const activeRecord = activeExtra ? activeExtra.record : record;
  const activeTranslationLabel = useMemo(
    () =>
      bibleTranslationDisplayName(
        activeExtra ? activeExtra.translationId : translationId,
      ),
    [activeExtra, translationId],
  );

  const wordCount = useMemo(
    () => activeText.split(/\s+/).filter(Boolean).length,
    [activeText],
  );

  const phaseSummary = useMemo(
    () => describeMemoryPhase(activeRecord?.fsrsState, undefined, lang),
    [activeRecord?.fsrsState, lang],
  );

  const pedagogy = useMemo(
    () =>
      evaluateLearningAttempt(
        {
          modality: 'flashcard',
          recallDurationMs: firstRecallMs,
          wordCount,
          flipCount: Math.max(1, flipCount),
        },
        lang,
      ),
    [firstRecallMs, wordCount, flipCount, lang],
  );

  const previews = useMemo(
    () =>
      buildRatingPreviews(activeRecord?.fsrsState, {
        locale: lang,
        modality: 'flashcard',
      }),
    [activeRecord?.fsrsState, lang],
  );

  const options = useMemo(
    () => [
      {
        value: FsrsRating.AGAIN,
        label: t('session.ratingAgain'),
        hint: previews[FsrsRating.AGAIN].intervalText,
        recommended: flipped && pedagogy.recommendedRating === FsrsRating.AGAIN,
      },
      {
        value: FsrsRating.HARD,
        label: t('session.ratingHard'),
        hint: previews[FsrsRating.HARD].intervalText,
        recommended: flipped && pedagogy.recommendedRating === FsrsRating.HARD,
      },
      {
        value: FsrsRating.GOOD,
        label: t('session.ratingGood'),
        hint: previews[FsrsRating.GOOD].intervalText,
        recommended: flipped && pedagogy.recommendedRating === FsrsRating.GOOD,
      },
      {
        value: FsrsRating.EASY,
        label: t('session.ratingEasy'),
        hint: previews[FsrsRating.EASY].intervalText,
        recommended: flipped && pedagogy.recommendedRating === FsrsRating.EASY,
      },
    ],
    [t, previews, flipped, pedagogy.recommendedRating],
  );

  const handleFlip = useCallback(() => {
    if (saving || leaving || isQueueDone) return;
    setFlipped((prev) => {
      const next = !prev;
      if (next) {
        setFlipCount((c) => c + 1);
        if (firstRecallMs === 0) {
          setFirstRecallMs(Math.max(200, Date.now() - mountedAtRef.current));
        }
      }
      return next;
    });
  }, [saving, leaving, isQueueDone, firstRecallMs]);

  // §4.4 : Espace / Entrée retourne la carte (les touches 1–4 restent réservées aux modes)
  useEffect(() => {
    if (isQueueDone) return;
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
          Boolean(target.closest('button, a')))
      ) {
        return;
      }
      event.preventDefault();
      handleFlip();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isQueueDone, handleFlip]);

  const showToast = (message: string) => {
    setToastMsg(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMsg(null);
    }, 1800);
  };

  const rate = async (value: FsrsRating) => {
    if (lock.current || saving || leaving || !flipped || isQueueDone) return;
    lock.current = true;
    setSaving(true);
    setFailed(false);
    try {
      const durationMs = Math.max(500, Date.now() - mountedAtRef.current);
      if (!activeExtra) {
        await onRate(value, {
          modality: 'flashcard',
          durationMs,
        });
      } else {
        const profileId = activeExtra.record.learnerProfileId || 'default';
        const svc = getMemorizationService(profileId) as {
          recordLearningAttempt?: (args: {
            bookId: string;
            chapterNumber: number;
            verseNumber: number;
            endVerse?: number;
            translationId: string;
            bibleVerseReference: string;
            bibleVerseText: string;
            rating: FsrsRating;
            modality: 'flashcard';
            durationMs: number;
            profileId: string;
          }) => Promise<unknown>;
        };
        if (typeof svc?.recordLearningAttempt === 'function') {
          await svc.recordLearningAttempt({
            bookId: activeExtra.record.bookId,
            chapterNumber: activeExtra.record.chapterNumber,
            verseNumber: activeExtra.record.verseNumber,
            endVerse: activeExtra.record.endVerse,
            translationId: activeExtra.translationId,
            bibleVerseReference: activeExtra.reference,
            bibleVerseText: activeExtra.text,
            rating: value,
            modality: 'flashcard',
            durationMs,
            profileId,
          });
        }
      }

      const isValidated = Number(value) >= Number(FsrsRating.GOOD);
      if (isValidated) {
        hapticSuccess();
      } else {
        hapticTap();
      }
      if (!activeExtra) {
        onRecommendNext?.(isValidated ? 1 : 0);
      }

      const interval = previews[value].intervalText;
      setLastIntervalText(interval);
      showToast(
        value === FsrsRating.AGAIN
          ? t('workspace.againReviewToast', 'À revoir dans {{interval}}', {
              interval,
            })
          : t(
              'workspace.nextReviewToast',
              'Prochaine révision dans {{interval}}',
              { interval },
            ),
      );

      if (prefersReducedMotion()) {
        setFlipped(false);
        setFlipCount(0);
        setFirstRecallMs(0);
        mountedAtRef.current = Date.now();
        setCardIndex((idx) => idx + 1);
      } else {
        setLeaving(true);
        exitTimerRef.current = setTimeout(() => {
          setLeaving(false);
          setFlipped(false);
          setFlipCount(0);
          setFirstRecallMs(0);
          mountedAtRef.current = Date.now();
          setCardIndex((idx) => idx + 1);
        }, 360);
      }
    } catch {
      setFailed(true);
    } finally {
      lock.current = false;
      setSaving(false);
    }
  };

  const remainingLabel =
    remaining === 1
      ? t('workspace.cardsDailyRemainingOne', 'Cartes du jour · 1 restante')
      : t(
          'workspace.cardsDailyRemainingMany',
          'Cartes du jour · {{count}} restantes',
          { count: remaining },
        );

  return (
    <section aria-label={activeReference}>
      {!isQueueDone ? (
        <>
          {/* Rangée du haut : compteur planificateur + palier neutre non rogné */}
          <div className="mem4-top3">
            <span className="min-w-0 truncate tabular-nums">{remainingLabel}</span>
            <span className="mem4-tag">{phaseSummary.badge}</span>
          </div>

          {/* Pile droite (margin-top: 46px pour dégager les 26px des cartes arrière) */}
          <div className="mem4-deck">
            <div aria-hidden="true" className="mem4-bk b2" />
            <div aria-hidden="true" className="mem4-bk b1" />

            <RecallFlipCard
              flipped={flipped}
              reference={activeReference}
              text={activeText}
              answerId="workspace-card-answer"
              translationLabel={activeTranslationLabel}
              flipAriaLabel={t(flipped ? 'workspace.flipBack' : 'workspace.flip')}
              gone={leaving}
              disabled={saving}
              onFlip={saving ? undefined : handleFlip}
            />
          </div>

          <p className="mem4-hint">
            {flipped
              ? t(
                  'workspace.cardRatePrompt',
                  'Appréciez votre rappel pour planifier la prochaine révision.',
                )
              : ''}
          </p>

          <div className={cn('mem4-rt', flipped && 'is-on')}>
            {options.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-label={option.label}
                data-recommended={option.recommended ? 'true' : undefined}
                disabled={!flipped || saving || leaving}
                onClick={() => {
                  void rate(option.value);
                }}
              >
                <span>{option.label}</span>
                <small aria-hidden="true">{option.hint}</small>
              </button>
            ))}
          </div>
        </>
      ) : (
        /* État « file vide » sans carte */
        <div className="mem4-empty" data-empty-queue="true">
          <h2>{t('workspace.emptyQueueTitle', 'Terminé pour aujourd’hui')}</h2>
          <p>{formatNextDueDate(nextReviewAt, lastIntervalText, t)}</p>
          {onNextMode && (
            <div className="mem4-dk mt-6">
              <button type="button" className="mem4-pri" onClick={onNextMode}>
                <span>{t('workspace.passToWrite', 'Passer à Écrire')}</span>
                <DuoIcon icon={ArrowRight} size={20} className="directional" />
              </button>
            </div>
          )}
        </div>
      )}

      {failed && (
        <p role="alert" className="mt-3 text-center text-sm text-error">
          {t('practice.ratingSaveError')}
        </p>
      )}

      <div
        role="status"
        aria-live="polite"
        className={cn('mem4-toast', Boolean(toastMsg) && 'is-on')}
      >
        {toastMsg ?? ''}
        {lastIntervalText && (
          <span className="sr-only"> {t('rehearsal.ratingSaved')}</span>
        )}
      </div>
    </section>
  );
}
export default ModeCards;
