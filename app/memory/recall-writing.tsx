import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  RotateCcwIcon as RotateCcw,
  ScaleIcon as Scale,
} from '@/components/ui/solar-icons';
import { FullScreenPage } from '@/components/layout/FullScreenPage';
import { Button } from '@/components/ui/button';
import { RatingBar } from '@/components/ui/RatingBar';
import { useLocalSearchParams } from '@/hooks/useIonicNavigation';
import { useMemoryCapability } from '@/capabilities/memory/store';
import {
  compareWrittenRecall,
  getComparisonEngine,
} from '@/services/recall-comparison-service';
import type { WrittenRecallResult } from '@/services/recall-comparison-service';
import type { WordOccurrenceDiagnostic } from '@/domains/memorization/comparison-engine';
import {
  Rating as FsrsRating,
  buildRatingPreviews,
  evaluateLearningAttempt,
} from '@/domains/fsrs';
import { getMemorizationService } from '@/services/memorization-service-factory';
import type { LocalMemorizationService } from '@/services/local-memorization-service';
import { notifyPracticeCompleted } from '@/services/notification-service';
import { streakService } from '@/services/streak-service';
import { getMemorizationModeCopy } from '@/domains/memorization/ui-copy';
import { bibleBookName } from '@/lib/bible-book-name';
import { useSettingsStore } from '@/store/settings-store';

type WordDiff = WrittenRecallResult['wordDiffs'][number];

function chipClass(type: WordDiff['type']) {
  switch (type) {
    case 'correct':
      return 'bg-success/15 text-success';
    case 'wrong':
      return 'bg-error/15 text-error';
    case 'missing':
      return 'bg-warning/15 text-warning';
    case 'extra':
    default:
      return 'bg-surface-tint text-text-muted';
  }
}

export default function RecallWritingScreen() {
  const { t, i18n } = useTranslation();
  const lang = i18n?.resolvedLanguage || i18n?.language || 'fr';
  const copy = useMemo(() => getMemorizationModeCopy(lang), [lang]);
  const params = useLocalSearchParams();
  const { sessionState, startSession } = useMemoryCapability();
  const [text, setText] = useState('');
  const [result, setResult] = useState<WrittenRecallResult | null>(null);
  const [occDiag, setOccDiag] = useState<WordOccurrenceDiagnostic | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const startedAtRef = useRef<number>(Date.now());
  const attemptSeedRef = useRef<string>(crypto.randomUUID());

  const expectedVerse = (params.verse as string) ?? sessionState?.verseText ?? '';
  const bookId = (params.bookId as string) ?? '';
  const chapter = Number(params.chapter ?? 0);
  const verseNum = Number(params.verseNumber ?? 0);
  const translationId =
    (params.translationId as string) ||
    useSettingsStore.getState().bibleTranslation ||
    'lsg';

  useEffect(() => {
    const verse = (params.verse as string) ?? expectedVerse;
    if (!sessionState && verse) {
      const words = verse.split(' ').filter(Boolean);
      startSession({
        phase: 'preview',
        verseText: verse,
        words,
        revealedWordIndices: new Set<number>(),
        startedAt: Date.now(),
        durationSeconds: 0,
        wordsRevealed: 0,
        totalWords: words.length,
      });
    }
  }, []);

  const handleCompare = () => {
    if (!text.trim() || !expectedVerse) return;
    attemptSeedRef.current = crypto.randomUUID();
    setResult(compareWrittenRecall(text, expectedVerse));
    setOccDiag(getComparisonEngine().evaluateWordOccurrences(expectedVerse, text));
    setSaved(false);
    setSaveFailed(false);
  };

  const handleReset = () => {
    attemptSeedRef.current = crypto.randomUUID();
    setText('');
    setResult(null);
    setOccDiag(null);
    setSaved(false);
    setSaveFailed(false);
    startedAtRef.current = Date.now();
  };

  const pedagogy = useMemo(
    () =>
      evaluateLearningAttempt(
        {
          modality: 'write',
          accuracy: result?.matchScore ?? 0,
          repeatedOccurrenceMisses: occDiag?.repeatedOccurrenceMisses ?? 0,
        },
        lang,
      ),
    [result?.matchScore, occDiag?.repeatedOccurrenceMisses, lang],
  );

  const previews = useMemo(
    () => buildRatingPreviews(undefined, { locale: lang, modality: 'write' }),
    [lang],
  );

  const ratingOptions = useMemo(
    () => [
      {
        value: FsrsRating.AGAIN,
        label: t('session.ratingAgain', 'À revoir'),
        hint: previews[FsrsRating.AGAIN].intervalText,
        recommended: pedagogy.recommendedRating === FsrsRating.AGAIN,
        className: 'bg-error-light text-error',
      },
      {
        value: FsrsRating.HARD,
        label: t('session.ratingHard', 'Difficile'),
        hint: previews[FsrsRating.HARD].intervalText,
        recommended: pedagogy.recommendedRating === FsrsRating.HARD,
        className: 'bg-warning-light text-warning',
      },
      {
        value: FsrsRating.GOOD,
        label: t('session.ratingGood', 'Bon'),
        hint: previews[FsrsRating.GOOD].intervalText,
        recommended: pedagogy.recommendedRating === FsrsRating.GOOD,
        className: 'bg-primary text-on-primary',
      },
      {
        value: FsrsRating.EASY,
        label: t('session.ratingEasy', 'Facile'),
        hint: previews[FsrsRating.EASY].intervalText,
        recommended: pedagogy.recommendedRating === FsrsRating.EASY,
        className: 'bg-success-light text-success',
      },
    ],
    [t, previews, pedagogy.recommendedRating],
  );

  const canSaveVerse = Boolean(bookId && chapter > 0 && verseNum > 0 && expectedVerse);

  const handleRate = async (val: string | number) => {
    if (!canSaveVerse || saving || saved) return;
    const svc = getMemorizationService() as Partial<LocalMemorizationService>;
    if (typeof svc.recordLearningAttempt !== 'function') return;
    setSaving(true);
    setSaveFailed(false);
    try {
      await svc.recordLearningAttempt({
        bookId,
        chapterNumber: chapter,
        verseNumber: verseNum,
        translationId,
        bibleVerseReference: `${bibleBookName(bookId, lang)} ${chapter}:${verseNum}`,
        bibleVerseText: expectedVerse,
        rating: val as FsrsRating,
        modality: 'write',
        wordObservations: occDiag?.outcomes.map((o) => ({
          wordIndex: o.wordIndex,
          word: o.surfaceWord,
          recalled: o.matched,
        })),
        durationMs: Math.max(1500, Date.now() - startedAtRef.current),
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
      title={t('recallWriting.title', 'Ecriture de memoire')}
      showBack
      backPath="/tabs/home"
    >
      <div className="screen-column space-y-4">
        {/* Aucun texte attendu en haut de l'écran : il serait la réponse à la
            question posée. Il n'apparaît qu'après « Comparer ». */}
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t('recallWriting.placeholder', 'Ecrivez le verset de memoire...')}
          className="g2 min-h-[150px] w-full resize-y p-4 text-base text-text-primary outline-none focus:ring-2 focus:ring-[color:var(--color-primary)]"
        />

        <div className="flex gap-3">
          <Button
            variant="default"
            className="flex-1"
            onClick={handleCompare}
            disabled={!text.trim() || !expectedVerse}
          >
            <DuoIcon icon={Scale} size={20} />
            {t('recallWriting.compare', 'Comparer')}
          </Button>
          {result && (
            <Button variant="secondary" className="flex-1" onClick={handleReset}>
              <DuoIcon icon={RotateCcw} size={20} />
              {t('recallWriting.reset', 'Recommencer')}
            </Button>
          )}
        </div>

        {result && (
          <div className="g2 p-4">
            <div className="mb-3">
              <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-text-muted">
                {t('semantic.expected', 'Texte attendu')}
              </p>
              <p className="font-serif text-base leading-relaxed text-text-primary">
                {expectedVerse}
              </p>
            </div>
            <div className="mb-4 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-text-muted">
                {t('recallWriting.matchScore', 'Similarite')}
              </span>
              <span className="stat-value text-3xl">
                {Math.round(result.matchScore * 100)}%
              </span>
            </div>

            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-muted">
              {t('semantic.verses', 'Verset')}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {result.wordDiffs
                .filter((d) => d.type !== 'extra')
                .map((d, i) => (
                  <span key={i} className={'rounded px-2 py-0.5 text-sm ' + chipClass(d.type)}>
                    {d.word}
                  </span>
                ))}
            </div>

            {result.wordDiffs.some((d) => d.type === 'extra') && (
              <div className="mt-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-muted">
                  {t('recallWriting.extraWords', 'Mots en trop')}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {result.wordDiffs
                    .filter((d) => d.type === 'extra')
                    .map((d, i) => (
                      <span key={i} className={'rounded px-2 py-0.5 text-sm ' + chipClass(d.type)}>
                        {d.word}
                      </span>
                    ))}
                </div>
              </div>
            )}

            {(occDiag?.repeatedOccurrenceMisses ?? 0) > 0 && (
              <p className="mt-3 rounded-xl bg-surface-tint px-3 py-2 text-xs text-text-secondary">
                {copy.repeatedWordNotice(occDiag!.repeatedOccurrenceMisses)}
              </p>
            )}

            <div className="mt-4 rounded-xl bg-surface-tint p-3">
              <p className="text-xs font-semibold text-text-primary">{pedagogy.headline}</p>
              <p className="mt-0.5 text-xs text-text-secondary">{pedagogy.guidance}</p>
            </div>

            {canSaveVerse && (
              <div className="mt-4 space-y-2">
                <RatingBar
                  options={ratingOptions}
                  disabled={saving || saved}
                  onSelect={(v) => void handleRate(v)}
                />
                {saved && (
                  <p role="status" className="text-xs font-semibold text-success">
                    {copy.writeSaved}
                  </p>
                )}
                {saveFailed && (
                  <p role="alert" className="text-xs text-text-primary">
                    {t('practice.ratingSaveError')}
                  </p>
                )}
              </div>
            )}

            <div className="mt-4 space-y-1.5">
              {(['correct', 'wrong', 'missing'] as const).map((type) => (
                <div key={type} className="flex items-center gap-2">
                  <span className={'rounded px-1.5 text-sm opacity-70 ' + chipClass(type)}>•</span>
                  <span className="text-sm text-text-muted">
                    {type === 'correct'
                      ? t('recallWriting.correct', 'Correct')
                      : type === 'wrong'
                        ? t('recallWriting.wrong', 'Incorrect')
                        : t('recallWriting.missing', 'Manquant')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </FullScreenPage>
  );
}
