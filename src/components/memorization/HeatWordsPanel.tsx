/**
 * HeatWordsPanel — « Mots à risque » (M-006, Horizon 1 #2).
 *
 * Rend visible et réversible le signal déjà collecté par `wordPerformance`
 * (alimenté par Masquer / Écrire / Référence) : les mots les plus souvent
 * ratés sur CE verset. Le masquage prioritaire existe déjà dans Masquer
 * (`forgottenFirst`) ; ce panneau ferme le circuit erreur → visibilité →
 * décision de l'apprenant.
 *
 * Règles d'honnêteté :
 *  - aucune donnée n'est fabriquée : sans aucun échec enregistré, le panneau
 *    ne s'affiche pas ;
 *  - « Marquer comme maîtrisé » est une préférence d'affichage réversible
 *    (`fragileWordsAck` sur le record) — elle ne modifie ni l'historique
 *    `wordPerformance`, ni l'état FSRS, ni les compteurs de révision ;
 *  - un signal interne, jamais un jugement sur la personne.
 */

import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  FlameIcon as Flame,
  ChevronRightIcon as ChevronRight,
  UndoIcon as Undo,
} from '@/components/ui/solar-icons';
import { useActiveProfile } from '@/hooks/useActiveProfile';
import { getMemorizationService } from '@/services/memorization-service-factory';
import type { MemorizationRecord, WordPerformance } from '@/domains/memorization/entities';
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
    .sort(
      (a, b) => b.failRate - a.failRate || b.failedRecalls - a.failedRecalls,
    )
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

  // Local, optimistic acknowledgement state — initialized from the record,
  // written through to storage on every toggle, fully reversible.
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
      // Roll back the optimistic update — an acknowledgement that was never
      // stored must not vanish silently.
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
    <section
      aria-label={copy.heatWordsTitle}
      className="rounded-2xl border border-border bg-surface-tint px-4 py-3"
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls="heat-words-body"
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-12 w-full items-center gap-2 text-start"
      >
        <DuoIcon icon={Flame} size={18} className="text-warning" />
        <span className="flex-1 text-xs font-semibold text-text-primary">
          {copy.heatWordsTitle}
          {visible.length > 0 && (
            <span className="tabular-nums"> · {visible.length}</span>
          )}
        </span>
        <DuoIcon
          icon={ChevronRight}
          size={16}
          className={cn(
            'text-text-muted transition-transform duration-[var(--dur-tap,221ms)]',
            open && 'rotate-90',
          )}
        />
      </button>

      {open && (
        <div id="heat-words-body" className="border-t border-border pt-3">
          <p className="text-2xs leading-relaxed text-text-muted">
            {copy.heatWordsSource}
          </p>

          {visible.length === 0 ? (
            <p className="mt-2 text-xs text-text-secondary">{copy.heatWordsEmpty}</p>
          ) : (
            <ul className="mt-2 flex flex-wrap gap-2">
              {visible.map((entry) => (
                <li
                  key={entry.wordIndex}
                  className="flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1.5"
                >
                  <span className="text-sm font-medium text-text-primary">
                    {entry.word}
                  </span>
                  <span className="text-2xs tabular-nums text-text-muted">
                    {Math.round(entry.failRate * 100)} %·{' '}
                    {entry.failedRecalls}/{entry.totalAttempts}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggle([entry.wordIndex], true)}
                    aria-label={`${copy.heatWordsAck} — ${entry.word}`}
                    className="min-h-9 rounded-full px-2 text-2xs font-semibold text-text-secondary outline-none transition-colors hover:text-text-primary focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    {copy.heatWordsAck}
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-2 flex flex-wrap items-center gap-3">
            {hiddenCount > 0 && (
              <button
                type="button"
                onClick={() =>
                  toggle(
                    fragile
                      .filter((entry) => acked.has(entry.wordIndex))
                      .map((entry) => entry.wordIndex),
                    false,
                  )
                }
                className="flex min-h-9 items-center gap-1.5 rounded-full px-2 text-2xs font-semibold text-text-secondary outline-none transition-colors hover:text-text-primary focus-visible:ring-2 focus-visible:ring-primary"
              >
                <DuoIcon icon={Undo} size={12} />
                {copy.heatWordsRestore} ({copy.heatWordsHiddenCount(hiddenCount)})
              </button>
            )}
            {failed && (
              <p role="alert" className="text-2xs font-semibold text-error">
                {i18n?.resolvedLanguage?.startsWith('fr')
                  ? 'Enregistrement impossible — réessayez.'
                  : 'Saving failed — try again.'}
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

export default HeatWordsPanel;
