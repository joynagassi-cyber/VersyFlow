/**
 * ModeInitials — « Rappel par initiales ».
 *
 * Remplace le mode « Référence » : là où ce dernier redemandait le texte
 * complet (donc la même chose qu'Écrire), ce mode ne montre que la *charpente*
 * du verset — la première lettre de chaque mot. L'apprenant récite à voix
 * haute, affiche le texte pour se comparer, puis s'auto-évalue.
 *
 * Pourquoi ce mode est différent :
 *  - Cartes : la référence seule, aucun indice sur la forme du texte ;
 *  - Masquer : des blancs imposés dans le texte visible ;
 *  - Initiales : la structure des mots sans les mots (rappel guidé) ;
 *  - Écrire : production totale, texte + référence, vérifiée objectivement.
 *
 * La note reste une auto-évaluation (modalité `flashcard` du moteur) : aucun
 * score fabriqué, aucune donnée inventée.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  CheckIcon as Check,
  EyeIcon,
  EyeOffIcon,
  RotateCcwIcon as RotateCcw,
} from '@/components/ui/solar-icons';
import {
  buildRatingPreviews,
  describeMemoryPhase,
  Rating as FsrsRating,
} from '@/domains/fsrs';
import type { MemorizationRecord } from '@/domains/memorization/entities';
import type { WorkspaceRateContext } from '@/hooks/useMemorizationWorkspace';
import { getMemorizationModeCopy } from '@/domains/memorization/ui-copy';
import { hapticSuccess, hapticTap } from '@/lib/haptics';
import { prefersReducedMotion } from '@/lib/motion';
import { cn } from '@/lib/utils';

export interface ModeInitialsProps {
  text: string;
  referenceLabel: string;
  record?: MemorizationRecord | null;
  onRate: (rating: FsrsRating, context?: WorkspaceRateContext) => Promise<void>;
  onRecommendNext?: (score: number) => void;
  onNextMode?: () => void;
}

interface InitialWord {
  /** Lettre(s) de tête, avec les mots très courts entiers. */
  cue: string;
  /** Ponctuation finale attachée au mot. */
  tail: string;
  /** Mot élidé (l’, d’, qu’…) : la lettre suit l’apostrophe. */
  elided: boolean;
}

const PUNCTUATION_TAIL = /[.,;:!?…»”’)"'\]—–]+$/u;

function toInitials(text: string): InitialWord[] {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((token) => {
      const tail = PUNCTUATION_TAIL.exec(token)?.[0] ?? '';
      const body = tail ? token.slice(0, -tail.length) : token;
      const apostrophe = body.search(/['’]/);
      if (apostrophe > -1 && apostrophe < body.length - 1) {
        const head = body.slice(0, apostrophe + 1);
        const rest = body.slice(apostrophe + 1);
        return {
          cue: `${head}${Array.from(rest)[0] ?? ''}`,
          tail,
          elided: true,
        };
      }
      const letters = Array.from(body);
      const cue =
        letters.length <= 2 ? body : (letters[0] ?? '').toUpperCase();
      return { cue, tail, elided: false };
    });
}

export function ModeInitials({
  text,
  referenceLabel,
  record,
  onRate,
  onRecommendNext,
}: ModeInitialsProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n?.resolvedLanguage || i18n?.language;
  const copy = useMemo(() => getMemorizationModeCopy(lang), [lang]);

  const initials = useMemo(() => toInitials(text), [text]);
  const wordCount = initials.length;

  const [revealed, setRevealed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [failed, setFailed] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const startedAtRef = useRef<number>(Date.now());
  const lockAfterSave = useRef(false);

  useEffect(() => {
    const timer = toast ? window.setTimeout(() => setToast(null), 1800) : null;
    return () => {
      if (timer) window.clearTimeout(timer);
    };
  }, [toast]);

  const phase = useMemo(
    () => describeMemoryPhase(record?.fsrsState, undefined, lang),
    [record?.fsrsState, lang],
  );

  const previews = useMemo(
    () =>
      buildRatingPreviews(record?.fsrsState, {
        locale: lang,
        modality: 'flashcard',
      }),
    [record?.fsrsState, lang],
  );

  const reveal = useCallback(() => {
    hapticTap();
    setRevealed(true);
    setFailed(false);
    // Le rappel guidé est terminé : la suite naturelle est l'écriture.
    onRecommendNext?.(1);
  }, [onRecommendNext]);

  const hide = useCallback(() => {
    hapticTap();
    setRevealed(false);
  }, []);

  const restart = useCallback(() => {
    setRevealed(false);
    setSaved(false);
    setFailed(false);
    startedAtRef.current = Date.now();
  }, []);

  const rate = async (value: FsrsRating) => {
    if (!revealed || saving || lockAfterSave.current) return;
    lockAfterSave.current = true;
    setSaving(true);
    setFailed(false);
    try {
      await onRate(value, {
        modality: 'flashcard',
        durationMs: Math.max(1000, Date.now() - startedAtRef.current),
      });
      if (!prefersReducedMotion()) hapticSuccess();
      setSaved(true);
      setToast(
        value === FsrsRating.AGAIN
          ? t('workspace.againReviewToast', 'À revoir dans {{interval}}', {
              interval: previews[value].intervalText,
            })
          : t(
              'workspace.nextReviewToast',
              'Prochaine révision dans {{interval}}',
              { interval: previews[value].intervalText },
            ),
      );
    } catch {
      setFailed(true);
    } finally {
      lockAfterSave.current = false;
      setSaving(false);
    }
  };

  const options = useMemo(
    () => [
      { value: FsrsRating.AGAIN, key: 'session.ratingAgain' },
      { value: FsrsRating.HARD, key: 'session.ratingHard' },
      { value: FsrsRating.GOOD, key: 'session.ratingGood' },
      { value: FsrsRating.EASY, key: 'session.ratingEasy' },
    ],
    [],
  );

  return (
    <section aria-label={copy.initialsTitle}>
      <div className="mem4-card">
        <div className="mem4-meta">
          <span className="mem4-eyebrow">{copy.initialsTitle}</span>
          <span className="tabular-nums">{copy.initialsWords(wordCount)}</span>
        </div>

        <div className="mem4-init-prompt">
          <span className="mem4-init-ref">{referenceLabel}</span>
          <span className="mem4-init-hint">{copy.initialsHint}</span>
        </div>

        <p className="mem4-init-grid" data-revealed={revealed ? 'true' : undefined}>
          {initials.map((word, index) => (
            <span
              key={`${word.cue}-${index}`}
              className={cn('mem4-init-word', word.elided && 'is-elided')}
            >
              <span className="mem4-init-cue">{word.cue}</span>
              {word.tail ? <span className="mem4-init-tail">{word.tail}</span> : null}
            </span>
          ))}
        </p>

        {revealed ? (
          <p className="mem4-init-text">{text}</p>
        ) : (
          <p className="mem4-init-legend">{copy.initialsPrompt}</p>
        )}
      </div>

      <div className="mem4-dk">
        {!revealed ? (
          <button type="button" className="mem4-pri" onClick={reveal}>
            <DuoIcon icon={EyeIcon} size={20} />
            <span>{copy.initialsReveal}</span>
          </button>
        ) : saved || failed ? (
          <button type="button" className="mem4-pri" onClick={restart}>
            <DuoIcon icon={RotateCcw} size={20} />
            <span>{t('workspace.retry', 'Réessayer')}</span>
          </button>
        ) : (
          <button type="button" className="mem4-pri" onClick={hide}>
            <DuoIcon icon={EyeOffIcon} size={20} />
            <span>{copy.initialsHide}</span>
          </button>
        )}
      </div>

      {revealed && (
        <div className="mem4-fsrs-panel">
          <div className={cn('mem4-rt', !saving && 'is-on')}>
            {options.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-label={t(option.key)}
                disabled={saving}
                data-recommended={
                  option.value === FsrsRating.GOOD ? 'true' : undefined
                }
                onClick={() => void rate(option.value)}
              >
                <span>{t(option.key)}</span>
                <small aria-hidden="true">
                  {previews[option.value].intervalText}
                </small>
              </button>
            ))}
          </div>

          {saved && (
            <p className="mem4-init-saved">
              <DuoIcon icon={Check} size={16} />
              {copy.initialsSaved}
            </p>
          )}

          {failed && (
            <p role="alert" className="text-sm text-error">
              {t('practice.ratingSaveError')}
            </p>
          )}

          <aside className="mem4-pedagogy" aria-label={copy.initialsPedagogy}>
            <ul>
              <li>{phase.badge}</li>
              <li>{copy.initialsScoreFsrs}</li>
            </ul>
          </aside>
        </div>
      )}

      <div
        role="status"
        aria-live="polite"
        className={cn('mem4-toast', Boolean(toast) && 'is-on')}
      >
        {toast ?? ''}
      </div>
    </section>
  );
}

export default ModeInitials;
