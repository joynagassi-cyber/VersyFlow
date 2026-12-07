/**
 * HeatWordsPanel — « Mots à risque », habillé avec le design maison.
 *
 * Rend visible et réversible le signal déjà collecté par `wordPerformance`
 * (alimenté par Masquer, Référence et Écrire) : les mots les plus souvent
 * ratés sur CE passage.
 *
 * Règles d'honnêteté :
 *  - aucune donnée fabriquée : sans échec enregistré, le panneau n'existe pas ;
 *  - « Maîtrisé » est une préférence d'affichage réversible
 *    (`fragileWordsAck`) — elle ne touche ni l'historique `wordPerformance`,
 *    ni l'état FSRS, ni les compteurs de révision ;
 *  - un signal interne, jamais un jugement sur la personne.
 */

import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  FlameIcon as Flame,
  ChevronRightIcon as ChevronRight,
} from '@/components/ui/solar-icons';
import { useActiveProfile } from '@/hooks/useActiveProfile';
import { getMemorizationService } from '@/services/memorization-service-factory';
import type {
  MemorizationRecord,
  WordPerformance,
} from '@/domains/memorization/entities';
import { getMemorizationModeCopy } from '@/domains/memorization/ui-copy';
import { cn } from '@/lib/utils';

export interface HeatWordsPanelProps {
  record: MemorizationRecord | null;
}

interface FragileWord {
  wordIndex: number;
  word: string;
  failedRecalls: number;
  totalAttempts: number;
  failRate: number;
}

function fragileWords(
  performance: WordPerformance[] | undefined,
  limit = 12,
): FragileWord[] {
  if (!performance?.length) return [];
  return performance
    .filter((entry) => entry.failedRecalls > 0)
    .map((entry) => {
      const total =
        (entry.totalAttempts ?? 0) || entry.correctRecalls + entry.failedRecalls;
      return {
        wordIndex: entry.wordIndex,
        word: entry.word,
        failedRecalls: entry.failedRecalls,
        totalAttempts: Math.max(total, 1),
        failRate: entry.failedRecalls / Math.max(total, 1),
      };
    })
    .sort((a, b) => b.failRate - a.failRate || b.failedRecalls - a.failedRecalls)
    .slice(0, limit);
}

export function HeatWordsPanel({ record }: HeatWordsPanelProps) {
  const { i18n } = useTranslation();
  const lang = i18n?.resolvedLanguage || i18n?.language;
  const copy = useMemo(() => getMemorizationModeCopy(lang), [lang]);
  const { activeProfile } = useActiveProfile();
  const profileId = activeProfile?.id ?? 'default';

  const fragile = useMemo(
    () => fragileWords(record?.wordPerformance),
    [record?.wordPerformance],
  );

  const recordId = record?.id ?? null;
  const persistedAck = useMemo(
    () => record?.fragileWordsAck ?? [],
    [record?.fragileWordsAck],
  );
  const [acked, setAcked] = useState<Set<number>>(() => new Set(persistedAck));
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setAcked(new Set(persistedAck));
  }, [recordId, persistedAck]);

  if (!recordId || fragile.length === 0) return null;

  const visible = fragile.filter((entry) => !acked.has(entry.wordIndex));
  const hiddenCount = fragile.length - visible.length;

  const persist = async (indices: number[], next: boolean) => {
    try {
      const ok = await getMemorizationService(profileId).setFragileWordAck(
        recordId,
        indices,
        next,
      );
      if (!ok) throw new Error('ack failed');
    } catch {
      // Un acquittement jamais stocké ne doit pas disparaître en silence.
      setAcked((previous) => {
        const nextSet = new Set(previous);
        for (const index of indices) {
          if (next) nextSet.delete(index);
          else nextSet.add(index);
        }
        return nextSet;
      });
      setFailed(true);
    }
  };

  const toggle = (indices: number[], next: boolean) => {
    setFailed(false);
    setAcked((previous) => {
      const nextSet = new Set(previous);
      for (const index of indices) {
        if (next) nextSet.add(index);
        else nextSet.delete(index);
      }
      return nextSet;
    });
    void persist(indices, next);
  };

  return (
    <section className="mem4-heat" aria-label={copy.heatWordsTitle}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls="heat-words-body"
        onClick={() => setOpen((value) => !value)}
        className="mem4-heat-head"
      >
        <DuoIcon icon={Flame} size={20} />
        <span className="mem4-heat-title">
          {copy.heatWordsTitle}
          {visible.length > 0 && (
            <span className="tabular-nums"> · {visible.length}</span>
          )}
        </span>
        <DuoIcon
          icon={ChevronRight}
          size={16}
          className={cn('mem4-heat-chevron', open && 'is-open')}
        />
      </button>

      {open && (
        <div id="heat-words-body" className="mem4-heat-body">
          <p className="mem4-heat-source">{copy.heatWordsSource}</p>

          {visible.length === 0 ? (
            <p className="mem4-heat-empty">{copy.heatWordsEmpty}</p>
          ) : (
            <ul className="mem4-heat-list">
              {visible.map((entry) => (
                <li key={entry.wordIndex} className="mem4-heat-word">
                  <span className="mem4-heat-word-label">{entry.word}</span>
                  <span className="mem4-heat-rate tabular-nums">
                    {Math.round(entry.failRate * 100)} % ·{' '}
                    {entry.failedRecalls}/{entry.totalAttempts}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggle([entry.wordIndex], true)}
                    aria-label={`${copy.heatWordsAck} — ${entry.word}`}
                    className="mem4-heat-ack"
                  >
                    {copy.heatWordsAck}
                  </button>
                </li>
              ))}
            </ul>
          )}

          {hiddenCount > 0 && (
            <button
              type="button"
              onClick={() => toggle([...acked], false)}
              className="mem4-heat-restore"
            >
              {copy.heatWordsRestore} · {copy.heatWordsHiddenCount(hiddenCount)}
            </button>
          )}

          {failed && (
            <p role="alert" className="text-xs text-error">
              {copy.heatWordsNothingSaved}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

export default HeatWordsPanel;
