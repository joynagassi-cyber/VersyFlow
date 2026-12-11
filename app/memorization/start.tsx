/**
 * Atelier de mémoire — « Choisir une méthode ».
 *
 * Cet écran existait déjà sous `app/memory/start.tsx`, mais **aucune route ne
 * l'ouvrait avec des données** : `MemoryStartRoute` exigeait un `verseData`
 * passé dans `location.state`, qu'aucun écran ne fournissait, et redirigeait
 * sinon vers `/memorization/session`. Le choix de méthode était donc du code
 * mort, alors que la session accepte un `?strategy=` et que l'atelier
 * (`/memorization/workspace`) expose déjà les quatre modes.
 *
 * Il est désormais dans le dossier de la mémorisation (un seul vocabulaire
 * d'URL) et ses coordonnées viennent de **l'URL**, pas d'un état de routeur :
 * depuis le chapitre, le menu et l'accueil, on peut donc y entrer en profondeur.
 *   1. coordonnées complètes → verset chargé, aperçu réel, choix exécutable ;
 *   2. rien → pas d'aperçu inventé : les méthodes restent expliquées, et le
 *      bouton renvoie à l'explorateur pour choisir un verset.
 */

import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import { PLAYABLE_STRATEGIES, type PlayableStrategy } from '@/capabilities/memory/use-memory';
import {
  EyeIcon as Eye,
  SparklesIcon as Sparkles,
  BrainIcon as Brain,
  Layers01Icon as Layers,
  PenLineIcon as PenLine,
  Target01Icon as Target,
} from '@/components/ui/solar-icons';
import { FullScreenPage } from '@/components/layout/FullScreenPage';
import { EmptyState } from '@/components/ui/EmptyState';
import { Button } from '@/components/ui/button';
import { Tilt3DCard } from '@/components/ui/shader-card';
import { BibleReaderSkeleton } from '@/components/ui/ScreenSkeletons';
import { useBibleData } from '@/hooks/useBibleData';
import { cn } from '@/lib/utils';
import type { ExerciseStrategy } from '@/domains/memorization/entities';

/**
 * Les six méthodes, alignées sur `ExerciseStrategy` (le contrat du domaine) et
 * sur les modes de l'atelier de mémorisation.
 */
const STRATEGIES: { id: PlayableStrategy; key: string; detail: string }[] = [
  {
    id: 'progressive-masking',
    key: 'memory.methodProgressive',
    detail: 'memory.methodProgressiveDesc',
  },
  {
    id: 'incremental-reveal',
    key: 'memory.methodIncremental',
    detail: 'memory.methodIncrementalDesc',
  },
  { id: 'active-recall', key: 'memory.methodRecall', detail: 'memory.methodRecallDesc' },
  { id: 'flashcard', key: 'memory.methodCards', detail: 'memory.methodCardsDesc' },
  {
    id: 'recall-writing',
    key: 'memory.methodWriting',
    detail: 'memory.methodWritingDesc',
  },
  { id: 'smart-masking', key: 'memory.methodSmart', detail: 'memory.methodSmartDesc' },
];

/**
 * `ExerciseStrategy` énumère 16 valeurs, dont dix appartiennent à V1 ou au futur
 * (`cloze-deletion`, `typing-mode`, `interleaving`…). Proposer une méthode que
 * rien n'exécute serait une promesse vide : l'atelier ne liste que les six
 * stratégies que la session sait réellement jouer.
 *
 * La liste n'est plus tenue ici : elle vient de `PLAYABLE_STRATEGIES`, la table
 * qui décide aussi quelles actions existent (capacité mémoire). Une méthode
 * affichée sans bras d'exécution, ou l'inverse, ne peut donc plus arriver
 * silencieusement.
 */
const PLAYABLE = new Set<ExerciseStrategy>(PLAYABLE_STRATEGIES);

const ICONS: Partial<Record<ExerciseStrategy, typeof Eye>> = {
  'progressive-masking': Eye,
  'incremental-reveal': Sparkles,
  'active-recall': Brain,
  flashcard: Layers,
  'recall-writing': PenLine,
  'smart-masking': Target,
};

export default function MemorizationStartScreen() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { t } = useTranslation();

  const bookId = params.get('bookId') ?? '';
  const chapter = Number(params.get('chapter') ?? 0);
  const verseStart = Number(params.get('verseStart') ?? params.get('verse') ?? 0);
  const verseEnd = Number(params.get('verseEnd') ?? 0) || verseStart;
  const hasCoordinates =
    Boolean(bookId) &&
    Number.isInteger(chapter) &&
    chapter > 0 &&
    Number.isInteger(verseStart) &&
    verseStart > 0 &&
    Number.isInteger(verseEnd) &&
    verseEnd >= verseStart;

  const requested = params.get('strategy') as ExerciseStrategy | null;
  const [selected, setSelected] = useState<ExerciseStrategy>(
    requested && PLAYABLE.has(requested) ? requested : 'progressive-masking',
  );
  const [verseText, setVerseText] = useState<string>('');
  const [loading, setLoading] = useState(hasCoordinates);

  const { getChapter, status, reload } = useBibleData();
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);

  // L'aperçu vient du texte réel de la traduction active. Rien n'est fabriqué :
  // si le chapitre est absent, l'aperçu disparaît et l'écran le dit.
  useEffect(() => {
    let cancelled = false;
    setVerseText('');
    setFailed(false);
    if (!hasCoordinates) {
      setLoading(false);
      return;
    }
    setLoading(true);
    if (status === 'loading') return;
    if (status !== 'ready') {
      setFailed(true);
      setLoading(false);
      return;
    }
    void getChapter(bookId, chapter)
      .then((data) => {
        if (cancelled) return;
        const verses = (data?.verses ?? []).filter(
          (v) => v.number >= verseStart && v.number <= verseEnd,
        );
        if (verses.length !== verseEnd - verseStart + 1) {
          setFailed(true);
          return;
        }
        setVerseText(verses.map((v) => v.text.trim()).join(' '));
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [bookId, chapter, verseStart, verseEnd, hasCoordinates, getChapter, status, attempt]);

  const start = () => {
    if (!hasCoordinates) {
      navigate('/bible/explorer');
      return;
    }
    if (loading || failed || !verseText) return;
    const qs = new URLSearchParams({
      strategy: selected,
      bookId,
      chapter: String(chapter),
      verseStart: String(verseStart),
      verseEnd: String(verseEnd),
    });
    navigate(`/memorization/session?${qs.toString()}`);
  };

  const backPath = hasCoordinates ? `/bible/explorer/${bookId}/${chapter}` : '/tabs/home';

  return (
    <FullScreenPage
      title={t('memory.chooseMethod', 'Choisir une méthode')}
      showBack
      backPath={backPath}
    >
      <div className="screen-column space-y-5">
        {loading && <BibleReaderSkeleton label={t('common.loading', 'Chargement du verset…')} />}

        {!loading && verseText && (
          <div className="border-b border-border py-6">
            <p className="text-sm font-semibold text-primary">
              {bookId} {chapter}:{verseStart}
              {verseEnd !== verseStart ? `-${verseEnd}` : ''}
            </p>
            <p className="mt-4 max-w-prose font-serif text-xl leading-relaxed text-text-primary">
              {verseText}
            </p>
          </div>
        )}

        {!loading && failed && (
          <EmptyState
            tone="inline"
            title={t('practice.passageUnavailable')}
            description={t('practice.passageUnavailableHint')}
            actionLabel={t('common.retry')}
            onAction={() => {
              reload();
              setAttempt((value) => value + 1);
            }}
          />
        )}
        {!loading && !hasCoordinates && (
          <p className="max-w-prose text-base leading-relaxed text-text-secondary">
            {t(
              'memory.noVerseChosenHint',
              'Choisissez un verset dans la Bible : la méthode s’appliquera à son texte.',
            )}
          </p>
        )}

        <fieldset>
          <legend className="mb-4 font-serif text-xl">
            {t('memory.chooseMethod', 'Choisir une méthode')}
          </legend>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {STRATEGIES.map((s) => {
              const active = selected === s.id;
              const Icon = ICONS[s.id] ?? Eye;
              return (
                <Tilt3DCard
                  key={s.id}
                  tiltStrength={6.5}
                  parallax={0.9}
                  className={cn(
                    'transition-colors',
                    active && 'border-primary ring-1 ring-primary/40',
                  )}
                >
                  <label className="flex min-h-20 cursor-pointer items-start gap-4 p-4 text-start">
                    <input
                      type="radio"
                      name="memory-method"
                      value={s.id}
                      checked={active}
                      onChange={() => setSelected(s.id)}
                      className="mt-1 h-5 w-5 shrink-0 accent-primary"
                    />
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-tint text-primary">
                      <DuoIcon icon={Icon} size={20} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="card-title block">{t(s.key, s.id)}</span>
                      <span className="mt-1 block text-sm text-text-muted">
                        {t(s.detail, s.id)}
                      </span>
                    </span>
                  </label>
                </Tilt3DCard>
              );
            })}
          </div>
        </fieldset>

        {hasCoordinates && (loading || failed) && (
          <p id="method-blocked" className="text-sm text-text-secondary">
            {t('practice.startBlocked')}
          </p>
        )}
        <Button
          variant="default"
          className="min-h-12 w-full whitespace-normal"
          disabled={hasCoordinates && (loading || failed || !verseText)}
          aria-describedby={hasCoordinates && (loading || failed) ? 'method-blocked' : undefined}
          onClick={start}
        >
          {hasCoordinates
            ? t('memory.start', 'Commencer')
            : t('memory.chooseVerse', 'Choisir un verset')}
        </Button>
      </div>
    </FullScreenPage>
  );
}
