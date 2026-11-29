import { RecallFlipCard } from '@/components/memorization/RecallFlipCard';
import { bibleBookName } from '@/lib/bible-book-name';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FullScreenPage } from '@/components/layout/FullScreenPage';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/EmptyState';
import { LocalReadError } from '@/components/ui/LocalReadError';
import { FlashcardSkeleton } from '@/components/ui/ScreenSkeletons';
import { getMemorizationService } from '@/services/memorization-service-factory';
import { useBibleBooks } from '@/hooks/useBibleBooks';
import type { MemorizationRecord } from '@/domains/memorization/entities';

/** Free recall practice. This view does not write FSRS ratings or mastery. */
export default function FlashcardScreen() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { byId } = useBibleBooks();
  const [cards, setCards] = useState<MemorizationRecord[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
    'loading',
  );
  const [attempt, setAttempt] = useState(0);
  const [position, setPosition] = useState(0);
  const [revealed, setRevealed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    void getMemorizationService()
      .getAllMemorized()
      .then((records) => {
        if (cancelled) return;
        setCards(records.filter((record) => record.bibleVerseText?.trim()));
        setPosition(0);
        setRevealed(false);
        setStatus('ready');
      })
      .catch(() => {
        if (!cancelled) setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);
  const card = cards[position];
  return (
    <FullScreenPage
      title={t('session.flashcards', 'Flashcards')}
      backPath="/tabs/home"
    >
      <div className="mx-auto max-w-prose space-y-8 py-8 pb-16">
        <p className="text-base leading-relaxed text-text-secondary">
          {t('journey.freeRecallHint')}
        </p>
        {status === 'loading' ? (
          <FlashcardSkeleton label={t('common.loading')} />
        ) : status === 'error' ? (
          <LocalReadError onRetry={() => setAttempt((n) => n + 1)} />
        ) : cards.length === 0 ? (
          <EmptyState
            tone="inline"
            title={t('session.noFlashcards')}
            description={t('session.noFlashcardsHint')}
            actionLabel={t('editorial.choosePassage')}
            onAction={() => navigate('/bible/explorer')}
          />
        ) : !card ? (
          <EmptyState
            tone="inline"
            title={t('practice.sessionEnd')}
            description={t('journey.freeRecallEnd')}
            actionLabel={t('practice.openReviewQueue')}
            onAction={() => navigate('/review/queue')}
          />
        ) : (
          <>
            <p role="status" className="text-sm text-text-secondary">
              {t('session.verseOf', {
                current: position + 1,
                total: cards.length,
              })}
            </p>
            <section className="space-y-6">
              <RecallFlipCard
                key={card.id}
                flipped={revealed}
                reference={`${byId.get(card.bookId)?.displayName ?? bibleBookName(card.bookId, i18n?.resolvedLanguage || i18n?.language || 'fr')} ${card.chapterNumber}:${card.verseNumber}`}
                text={card.bibleVerseText}
                answerId="recall-answer"
              />
              <Button
                variant={revealed ? 'outline' : 'default'}
                className="min-h-12"
                aria-expanded={revealed}
                aria-controls="recall-answer"
                onClick={() => setRevealed((value) => !value)}
              >
                {t(revealed ? 'journey.hideText' : 'journey.showText')}
              </Button>
            </section>
            {revealed && (
              <Button
                className="min-h-12"
                onClick={() => {
                  setPosition((value) => value + 1);
                  setRevealed(false);
                }}
              >
                {t(
                  position === cards.length - 1
                    ? 'journey.finishPractice'
                    : 'session.proceed',
                )}
              </Button>
            )}
          </>
        )}
      </div>
    </FullScreenPage>
  );
}
