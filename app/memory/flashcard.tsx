import { goBackSafely } from '@/lib/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  EyeIcon as Eye,
  RotateCcwIcon as RotateCcw,
  ArrowLeft01Icon as ArrowLeft,
} from '@/components/ui/solar-icons';
import { FullScreenPage } from '@/components/layout/FullScreenPage';
import { RatingBar } from '@/components/ui/RatingBar';
import { Tilt3DCard } from '@/components/ui/shader-card';
import { useLocalSearchParams } from '@/hooks/useIonicNavigation';
import { useMemoryCapability } from '@/capabilities/memory/store';
import { Rating as FsrsRating, buildRatingPreviews } from '@/domains/fsrs';
import { getMemorizationService } from '@/services/memorization-service-factory';
import type { LocalMemorizationService } from '@/services/local-memorization-service';
import { notifyPracticeCompleted } from '@/services/notification-service';
import { streakService } from '@/services/streak-service';
import { getMemorizationModeCopy } from '@/domains/memorization/ui-copy';
import { bibleBookName } from '@/lib/bible-book-name';
import { useSettingsStore } from '@/store/settings-store';

function versePreviewBackPath(bookId: string, chapter: number): string {
  return bookId && chapter > 0
    ? `/bible/explorer/${bookId}/${chapter}`
    : '/memory/start';
}

export default function FlashcardScreen() {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const lang = i18n?.resolvedLanguage || i18n?.language || 'fr';
  const copy = useMemo(() => getMemorizationModeCopy(lang), [lang]);
  const params = useLocalSearchParams();
  const { sessionState, startSession } = useMemoryCapability();
  const text = (params.text as string) ?? '';
  const bookId = (params.bookId as string) ?? '';
  const chapter = Number(params.chapter ?? 0);
  const verseNumber = Number(params.verse ?? params.verseStart ?? 0);
  const translationId =
    (params.translationId as string) ||
    useSettingsStore.getState().bibleTranslation ||
    'lsg';

  const words = useMemo(() => text.split(/\s+/).filter(Boolean), [text]);
  const [revealed, setRevealed] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const startedAtRef = useRef<number>(Date.now());
  const attemptSeedRef = useRef<string>(crypto.randomUUID());

  useEffect(() => {
    if (!sessionState && text) {
      startSession({
        phase: 'preview',
        verseText: text,
        words,
        revealedWordIndices: new Set<number>(),
        startedAt: Date.now(),
        durationSeconds: 0,
        wordsRevealed: 0,
        totalWords: words.length,
      });
    }
  }, []);

  const allRevealed = words.length > 0 && revealed >= words.length;
  const canPersist = Boolean(bookId && chapter > 0 && verseNumber > 0 && text);

  const previews = useMemo(
    () => buildRatingPreviews(undefined, { locale: lang, modality: 'flashcard' }),
    [lang],
  );

  const ratingOptions = useMemo(
    () => [
      {
        value: FsrsRating.AGAIN,
        label: t('session.ratingAgain', 'À revoir'),
        hint: previews[FsrsRating.AGAIN].intervalText,
        className: 'bg-error-light text-error',
      },
      {
        value: FsrsRating.HARD,
        label: t('session.ratingHard', 'Difficile'),
        hint: previews[FsrsRating.HARD].intervalText,
        className: 'bg-warning-light text-warning',
      },
      {
        value: FsrsRating.GOOD,
        label: t('session.ratingGood', 'Bon'),
        hint: previews[FsrsRating.GOOD].intervalText,
        recommended: true,
        className: 'bg-primary text-on-primary',
      },
      {
        value: FsrsRating.EASY,
        label: t('session.ratingEasy', 'Facile'),
        hint: previews[FsrsRating.EASY].intervalText,
        className: 'bg-success-light text-success',
      },
    ],
    [t, previews],
  );

  const handleRate = async (val: string | number) => {
    if (!canPersist || saving || saved) return;
    const svc = getMemorizationService() as Partial<LocalMemorizationService>;
    if (typeof svc.recordLearningAttempt !== 'function') return;
    setSaving(true);
    setSaveFailed(false);
    try {
      await svc.recordLearningAttempt({
        bookId,
        chapterNumber: chapter,
        verseNumber,
        translationId,
        bibleVerseReference: `${bibleBookName(bookId, lang)} ${chapter}:${verseNumber}`,
        bibleVerseText: text,
        rating: val as FsrsRating,
        modality: 'flashcard',
        durationMs: Math.max(1000, Date.now() - startedAtRef.current),
        attemptId: `${attemptSeedRef.current}:${val}`,
      });
      setSaved(true);
      if (streakService && typeof streakService.incrementStreak === 'function') {
        void streakService.incrementStreak().catch(() => {});
      }
      notifyPracticeCompleted(lang);
    } catch {
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <FullScreenPage
      title={t('memory.flashcard', 'Flashcard')}
      showBack
      backPath={versePreviewBackPath(bookId, chapter)}
    >
      <div className="screen-column space-y-5">
        <Tilt3DCard tiltStrength={6.5} parallax={0.9} className="p-6">
          {/* Le verset n'est pas écrit en clair ici : les puces ci-dessous sont
              le seul chemin vers le texte, une révélation à la fois. */}
          <p className="text-sm text-text-muted">
            {t('memory.revealFromMemory', 'Retrouvez le verset mot après mot, sans le lire.')}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {words.map((w, i) => (
              <span
                key={i}
                className={
                  'rounded-lg px-2 py-1 text-sm font-semibold ' +
                  (i < revealed
                    ? 'bg-primary/15 text-primary'
                    : 'bg-surface-tint text-text-muted')
                }
              >
                {i < revealed ? w : '•••'}
              </span>
            ))}
          </div>
        </Tilt3DCard>

        <div className="h-1.5 overflow-hidden rounded-full bg-[color:var(--color-divider)]">
          <div
            className="h-full rounded-full bg-primary"
            style={{ width: (revealed / Math.max(1, words.length)) * 100 + '%' }}
          />
        </div>

        <div className="flex gap-3">
          <button
            onClick={() => setRevealed((r) => Math.min(words.length, r + 1))}
            className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-primary py-3 font-bold text-on-primary active:scale-[0.99]"
          >
            <DuoIcon icon={Eye} size={20} />
            {t('memory.reveal', 'Reveler')}
          </button>
          <button
            onClick={() => {
              attemptSeedRef.current = crypto.randomUUID();
              setRevealed(0);
              setSaved(false);
              setSaveFailed(false);
            }}
            aria-label={t('memory.restartReveal', 'Revoir depuis le début')}
            className="flex items-center justify-center gap-2 rounded-2xl border border-border px-4 text-text-secondary"
          >
            <DuoIcon icon={RotateCcw} size={20} />
          </button>
        </div>

        {allRevealed && canPersist && (
          <div className="g2 space-y-2 p-4">
            <RatingBar
              options={ratingOptions}
              disabled={saving || saved}
              onSelect={(v) => void handleRate(v)}
            />
            {saved && (
              <p role="status" className="text-xs font-semibold text-success">
                {copy.standaloneSaved}
              </p>
            )}
            {saveFailed && (
              <p role="alert" className="text-xs text-text-primary">
                {t('practice.ratingSaveError')}
              </p>
            )}
          </div>
        )}

        <button
          onClick={() => goBackSafely(navigate)}
          className="flex w-full items-center justify-center gap-2 py-3 text-sm text-text-muted"
        >
          <DuoIcon icon={ArrowLeft} size={16} className="directional" />
          {t('common.back', 'Retour')}
        </button>
      </div>
    </FullScreenPage>
  );
}
