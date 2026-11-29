import { useTranslation } from 'react-i18next';

/** The reverse stays mounted for a physical flip, but is excluded from the
 * accessibility tree until revealed. Neither face contains focusable content. */
export function RecallFlipCard({
  flipped,
  reference,
  text,
  answerId,
}: {
  flipped: boolean;
  reference: string;
  text: string;
  answerId: string;
}) {
  const { t } = useTranslation();
  return (
    <div className="recall-card-scene" data-flipped={flipped}>
      <div className="recall-card-rotor">
        <div
          className="recall-card-face recall-card-front"
          aria-hidden={flipped}
        >
          <span className="text-xs uppercase tracking-widest text-text-secondary">
            {t('practicePolish.cardFront')}
          </span>
          <h3 className="font-serif text-3xl text-text-primary">{reference}</h3>
          <p className="text-base text-text-secondary">
            {t('journey.recallBeforeReveal')}
          </p>
        </div>
        <div
          className="recall-card-face recall-card-back"
          aria-hidden={!flipped}
        >
          <span className="text-xs uppercase tracking-widest text-text-secondary">
            {t('practicePolish.cardBack')}
          </span>
          <blockquote
            id={answerId}
            className="whitespace-pre-wrap font-serif text-2xl leading-relaxed text-text-primary"
          >
            {text}
          </blockquote>
        </div>
      </div>
    </div>
  );
}
