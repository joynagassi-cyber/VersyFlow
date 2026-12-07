import { forwardRef, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import { RepeatIcon as Repeat } from '@/components/ui/solar-icons';
import { cn } from '@/lib/utils';

function splitScriptureReference(reference: string): {
  book: string;
  chapter: string;
  verses: string;
} | null {
  const match = /^(.+?)\s+(\d+):(.+)$/u.exec(reference.trim());
  if (!match) return null;
  return {
    book: match[1].trim(),
    chapter: match[2].trim(),
    verses: match[3].trim(),
  };
}

export interface RecallFlipCardProps {
  flipped: boolean;
  reference: string;
  text: string;
  answerId: string;
  translationLabel?: string;
  flipAriaLabel?: string;
  gone?: boolean;
  disabled?: boolean;
  onFlip?: () => void;
}

/**
 * §4.4 — Carte typographique sobre à double face physique (`rotateY(180deg)`).
 * La face masquée porte `aria-hidden="true"` afin de ne jamais fuir aux lecteurs d'écran.
 */
export const RecallFlipCard = forwardRef<HTMLButtonElement, RecallFlipCardProps>(
  function RecallFlipCard(
    {
      flipped,
      reference,
      text,
      answerId,
      translationLabel = 'LSG',
      flipAriaLabel,
      gone = false,
      disabled = false,
      onFlip,
    },
    ref,
  ) {
    const { t } = useTranslation();
    const parsed = useMemo(() => splitScriptureReference(reference), [reference]);
    const compactNumbers = Boolean(
      parsed && (parsed.chapter.length + parsed.verses.length > 4),
    );
    const isLongVerse = text.length > 230;

    const faces = (
      <div className="recall-card-rotor">
        <div
          className="recall-card-face mem4-face recall-card-front"
          aria-hidden={flipped}
        >
          <div className="mem4-lab">
            <span>{t('workspace.cardFrontSide', 'Recto')}</span>
            <span>{t('workspace.cardFrontPrompt', 'Retrouvez le texte')}</span>
          </div>

          <div className="mem4-ctr">
            <h3 className="sr-only">{reference}</h3>
            {parsed ? (
              <div aria-hidden="true">
                <p className="mem4-bn">{parsed.book}</p>
                <p className={cn('mem4-num', compactNumbers && 'is-compact')}>
                  {parsed.chapter}
                  <span>:</span>
                  {parsed.verses}
                </p>
              </div>
            ) : (
              <p aria-hidden="true" className="mem4-num is-compact">
                {reference}
              </p>
            )}
          </div>

          <p className="mem4-tap">
            <DuoIcon icon={Repeat} size={16} />
            <span>{t('workspace.cardTapToFlip', 'Touchez pour retourner')}</span>
          </p>
        </div>

        <div
          className="recall-card-face mem4-face recall-card-back"
          aria-hidden={!flipped}
        >
          <div className="mem4-lab">
            <span>{t('workspace.cardBackSide', 'Verso')}</span>
            <span>{translationLabel}</span>
          </div>

          <div className="mem4-cv-wrap">
            <i aria-hidden="true" className="mem4-cv-quote-mark">
              “
            </i>
            <blockquote
              id={answerId}
              className="recall-card-quote"
              data-length={isLongVerse ? 'long' : undefined}
            >
              {text}
            </blockquote>
          </div>

          <div className="mem4-rl">{reference}</div>
        </div>
      </div>
    );

    if (onFlip) {
      return (
        <div
          className="recall-card-scene select-none"
          data-flipped={flipped}
        >
          <button
            ref={ref}
            type="button"
            disabled={disabled}
            aria-label={flipAriaLabel ?? t('workspace.flip', 'Retourner la carte')}
            aria-expanded={flipped}
            aria-controls={answerId}
            onClick={onFlip}
            className={cn('mem4-fc', gone && 'is-gone')}
          >
            {faces}
          </button>
        </div>
      );
    }

    return (
      <div className="recall-card-scene" data-flipped={flipped}>
        {faces}
      </div>
    );
  },
);
export default RecallFlipCard;
