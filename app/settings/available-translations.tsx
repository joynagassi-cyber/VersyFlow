import { createUuid } from '@/lib/uuid';
import { goBackSafely } from '@/lib/navigation';
/**
 * Fixed: Visual polish — "Détail" block now shows chapter + verse counts
 * for every translation (getTranslationStats, 24h localStorage cache),
 * and each language group sorts the 8 preferred fr/en editions first.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import { Skeleton, SkeletonRegion } from '@/components/ui/Skeleton';
import {
  BookOpen01Icon as BookOpen,
  CheckIcon as Check,
  Download01Icon as Download,
  LanguagesIcon as Languages,
  AlertCircleIcon as AlertCircle,
  ChevronRightIcon as ChevronRight,
  ChevronDownIcon as ChevronDown,
  CircleCheckIcon as CircleCheck,
  Cancel01Icon as X,
} from '@/components/ui/solar-icons';
import { cn } from '@/lib/utils';
import { useSettingsStore } from '@/store/settings-store';
import {
  BIBLE_DATASET_CATALOG,
  type BibleDatasetCatalogEntry,
  downloadAndLoadTranslationBooks,
  getTranslationStats,
  hasBundledDataset,
  isBibleAvailable,
  type TranslationStats,
} from '@/services/bible-text-service';
import {
  getTranslationDisplayInfo,
  groupTranslationsByLanguage,
} from '@/services/bible-translation-names';
import { getTranslationPreferenceRepository } from '@/services/translation-preference-service';
import { useAuthStore } from '@/store/auth-store';
import { eventBus, DomainEventTypes } from '@/services/events-service';

type DownloadState =
  | { status: 'idle' }
  | { status: 'downloading'; percent: number; receivedBytes: number }
  | { status: 'ready' }
  | { status: 'error'; message: string };

type EntryState = {
  state: DownloadState;
  /** True when the translation data is resolvable locally (cache or bundled). */
  available: boolean;
};

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.ceil(bytes / 1024)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

export default function AvailableTranslationsScreen() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const bibleTranslation = useSettingsStore((s) => s.bibleTranslation);
  const setBibleTranslation = useSettingsStore((s) => s.setBibleTranslation);

  const [entries] = useState<BibleDatasetCatalogEntry[]>(BIBLE_DATASET_CATALOG);
  const [states, setStates] = useState<Record<string, EntryState>>({});
  const abortRef = useRef<AbortController | null>(null);

  // "Détail" chapter/verse counts, fetched lazily per row on expand.
  const [stats, setStats] = useState<Record<string, TranslationStats | null>>({});
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const loadStatsFor = (id: string) => {
    if (Object.prototype.hasOwnProperty.call(stats, id)) return; // already fetched (even null = not available)
    void getTranslationStats(id)
      .then((result) => {
        setStats((prev) => ({ ...prev, [id]: result }));
      })
      .catch(() => setStats((prev) => ({ ...prev, [id]: null })));
  };
  const toggleDetail = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    loadStatsFor(id);
  };

  // Auto-open the detail of the active translation so the user sees its
  // chapter/verse count without an extra tap.
  useEffect(() => {
    if (bibleTranslation) {
      setExpanded((prev) => new Set(prev).add(bibleTranslation));
      loadStatsFor(bibleTranslation);
    }
  }, [bibleTranslation]);

  // Sonde de disponibilité : on lit l'index de la traduction (structure seule),
  // pas son corpus — 56 traductions × 31 000 versets n'ont pas à être parsées
  // pour afficher une pastille « en local ».
  // La sonde ne renseignait rien : pendant son exécution, TOUTES les versions
  // étaient classées « à télécharger », y compris celles déjà sur l'appareil.
  // Un classement faux pendant une seconde reste un classement faux.
  const [probing, setProbing] = useState(true);
  const [probeFailed, setProbeFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    setProbing(true);
    void Promise.all(
      entries.map(async (entry) => ({
        id: entry.id,
        available: await isBibleAvailable(entry.id),
      })),
    )
      .then((results) => {
        if (cancelled) return;
        setStates(
          Object.fromEntries(
            results.map((r) => [r.id, { state: { status: 'idle' }, available: r.available }]),
          ),
        );
        setProbing(false);
      })
      .catch(() => {
        // Une sonde qui échoue classait TOUTES les traductions « à télécharger »,
        // y compris celle déjà sur l'appareil. Le classement faux doit se voir.
        if (!cancelled) {
          setProbeFailed(true);
          setProbing(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [entries]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const handleDownload = async (id: string) => {
    // Garde de STRUCTURE : ce build ne sert aucun corpus hors `lsg`. Lancer le
    // parcours des 1 189 chapitres pour échouer au premier coûtait 10 Mo de
    // requêtes et affichait « Télécharger » sur un bouton qui ne peut pas
    // aboutir. On refuse en une fois, avec un message utile.
    if (!isDownloadable(id)) {
      setStates((prev) => ({
        ...prev,
        [id]: {
          state: {
            status: 'error',
            message: t(
              'settings.translationNotInBuild',
              'Cette version n’est pas incluse dans cette build : elle ne peut pas être téléchargée.',
            ),
          },
          available: prev[id]?.available ?? false,
        },
      }));
      return;
    }
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setStates((prev) => ({
      ...prev,
      [id]: {
        state: { status: 'downloading', percent: 0, receivedBytes: 0 },
        available: prev[id]?.available ?? false,
      },
    }));
    try {
      await downloadAndLoadTranslationBooks(
        id,
        (percent, receivedBytes) => {
          setStates((prev) => ({
            ...prev,
            [id]: {
              state: { status: 'downloading', percent, receivedBytes },
              available: prev[id]?.available ?? false,
            },
          }));
        },
        { signal: controller.signal },
      );
      setStates((prev) => ({ ...prev, [id]: { state: { status: 'ready' }, available: true } }));
    } catch (error) {
      if (controller.signal.aborted) {
        // User cancelled — back to idle.
        setStates((prev) => ({
          ...prev,
          [id]: { state: { status: 'idle' }, available: prev[id]?.available ?? false },
        }));
        return;
      }
      setStates((prev) => ({
        ...prev,
        [id]: {
          state: {
            status: 'error',
            message: error instanceof Error ? error.message : String(error),
          },
          available: prev[id]?.available ?? false,
        },
      }));
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
    }
  };

  const handleCancel = (id: string) => {
    abortRef.current?.abort();
    setStates((prev) => ({
      ...prev,
      [id]: { state: { status: 'idle' }, available: prev[id]?.available ?? false },
    }));
  };

  const handleSelect = async (id: string) => {
    const prevTranslation = bibleTranslation;
    const entryState = states[id];
    if (!entryState?.available) {
      // Pas résolvable en local : on ne peut l'activer que si ce build sert son
      // corpus. Sinon on sortirait de l'écran après avoir activé une
      // traduction dont le lecteur afficherait « Texte indisponible ».
      if (!isDownloadable(id)) {
        setStates((prev) => ({
          ...prev,
          [id]: {
            state: {
              status: 'error',
              message: t(
                'settings.translationNotInBuild',
                'Cette version n’est pas incluse dans cette build : elle ne peut pas être téléchargée.',
              ),
            },
            available: prev[id]?.available ?? false,
          },
        }));
        return;
      }
      try {
        await downloadAndLoadTranslationBooks(id);
      } catch {
        return; // le parcours a échoué ; la ligne porte déjà l'erreur
      }
    }
    setBibleTranslation(id);
    void getTranslationPreferenceRepository()
      .set(
        id,
        BIBLE_DATASET_CATALOG.map((e) => e.id),
      )
      .catch(() => {
        /* Offline / no session — the local value already applied. */
      });
    eventBus.emit({
      id: createUuid(),
      type: DomainEventTypes.TRANSLATION_CHANGED,
      timestamp: Date.now(),
      payload: {
        fromTranslationId: prevTranslation,
        toTranslationId: id,
        changedByUser: true,
      },
    });
    navigate('/bible/explorer');
  };

  /**
   * Une traduction peut-elle être téléchargée par CE build ?
   *
   * Oui quand son corpus est livré (déjà là, on le sélectionne simplement) ou
   * quand il est servi dans `public/data/bible/<id>/`. Non pour les 56 entrées
   * seulement cataloguées : elles ne sont ni livrées ni servies.
   */
  const isDownloadable = (id: string) => hasBundledDataset(id);

  const localCount = useMemo(
    () => entries.filter((e) => states[e.id]?.available ?? false).length,
    [entries, states],
  );

  // Languages in stable display order, each with its dataset ids.
  const languageGroups = useMemo(
    () => groupTranslationsByLanguage(entries.map((e) => e.id)),
    [entries],
  );

  const renderRow = (entry: BibleDatasetCatalogEntry) => {
    const st = states[entry.id] ?? { state: { status: 'idle' }, available: false };
    const isActive = bibleTranslation === entry.id;
    const state = st.state;
    const info = getTranslationDisplayInfo(entry.id);
    const isLocal = st.available;
    const downloading = state.status === 'downloading';
    return (
      <div
        key={entry.id}
        className={cn(
          'g2 p-4 transition',
          isActive && 'ring-2 ring-primary',
          downloading && 'ring-1 ring-primary/30',
        )}
      >
        <div className="flex items-start gap-3">
          <span
            className={cn(
              'flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl',
              isActive ? 'bg-primary text-on-primary' : 'bg-surface-tint text-primary',
            )}
          >
            <DuoIcon icon={BookOpen} size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="card-title">
                {info.abbreviation}
                {info.abbreviation !== info.name && (
                  <span className="ms-1.5 text-sm font-medium text-text-muted">{info.name}</span>
                )}
              </h3>
              {isActive && (
                <span className="rounded-full bg-primary px-2 py-0.5 text-3xs font-bold uppercase tracking-wide text-on-primary">
                  {t('common.active', 'Active')}
                </span>
              )}
              {isLocal && !isActive && (
                <span className="inline-flex items-center gap-1 rounded-full bg-success-light px-2 py-0.5 text-3xs font-bold uppercase tracking-wide text-success">
                  <DuoIcon icon={CircleCheck} size={16} />
                  {t('settings.localAvailable', 'En local')}
                </span>
              )}
            </div>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-text-muted">
              {info.abbreviation}
              {info.language ? ` · ${info.language}` : ''} · {formatBytes(entry.sizeBytes)}
            </p>

            {/* Real streaming progress — percent + Mo reçus / total + cancel */}
            {downloading && (
              <div className="mt-2.5">
                <div className="mb-1 flex items-center justify-between text-2xs font-semibold">
                  <span className="text-primary">{Math.round(state.percent)} %</span>
                  <span className="tabular-nums text-text-muted">
                    {formatBytes(state.receivedBytes)} / {formatBytes(entry.sizeBytes)}
                  </span>
                </div>
                <div
                  className="h-1.5 w-full overflow-hidden rounded-full bg-surface-tint"
                  role="progressbar"
                  aria-valuenow={Math.round(state.percent)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="h-full rounded-full bg-primary transition-[width] duration-200 ease-out"
                    style={{ width: `${Math.max(2, state.percent)}%` }}
                  />
                </div>
              </div>
            )}

            {state.status === 'error' && (
              <p className="mt-1.5 flex items-center gap-1 text-xs text-error">
                <DuoIcon icon={AlertCircle} size={16} /> {state.message}
              </p>
            )}

            {/* "Détail" — chapter & verse counts, loaded on demand + cached 24 h */}
            <button
              type="button"
              onClick={() => toggleDetail(entry.id)}
              aria-expanded={expanded.has(entry.id)}
              aria-controls={`translation-detail-${entry.id}`}
              className="touch-target mt-2 flex min-h-12 items-center gap-2 text-sm font-semibold text-primary"
            >
              <DuoIcon
                icon={ChevronDown}
                size={16}
                className={cn('transition-transform', expanded.has(entry.id) && 'rotate-180')}
              />
              {t('settings.translationDetail', 'Détail')}
            </button>
            {expanded.has(entry.id) && (
              <div
                id={`translation-detail-${entry.id}`}
                className="mt-2 border-t border-border py-3 text-sm text-text-secondary"
              >
                {!Object.prototype.hasOwnProperty.call(stats, entry.id) ? (
                  <SkeletonRegion label={t('common.loading')}>
                    <Skeleton className="h-4 w-40" />
                  </SkeletonRegion>
                ) : stats[entry.id] ? (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span>
                      {t('settings.translationChapters', { count: stats[entry.id]!.chapters })}
                    </span>
                    <span>
                      {t('settings.translationVerses', { count: stats[entry.id]!.verses })}
                    </span>
                    {stats[entry.id]!.year && (
                      <span className="text-text-muted">{stats[entry.id]!.year}</span>
                    )}
                  </div>
                ) : (
                  <p className="text-text-muted">
                    {t('settings.translationNotAvailable', 'Statistiques indisponibles')}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Per-row action */}
          {downloading ? (
            <button
              onClick={() => handleCancel(entry.id)}
              className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-surface-tint px-3.5 text-xs font-bold text-text-secondary transition active:scale-95"
            >
              <DuoIcon icon={X} size={16} />
              {t('common.cancel', 'Annuler')}
            </button>
          ) : isLocal ? (
            <button
              onClick={() => void handleSelect(entry.id)}
              className={cn(
                'flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition active:scale-95',
                isActive ? 'bg-primary text-on-primary' : 'bg-surface-tint text-primary',
              )}
            >
              <DuoIcon icon={Check} size={16} />
              {t('common.select', 'Utiliser')}
            </button>
          ) : !isDownloadable(entry.id) ? (
            // Bouton DÉSACTIVÉ, pas un bouton qui échoue : « Télécharger »
            // promet une action que ce build ne peut pas tenir.
            <button
              type="button"
              disabled
              aria-disabled="true"
              title={t(
                'settings.translationNotInBuildHint',
                'Cette version n’est pas incluse dans cette build.',
              )}
              className="flex h-10 shrink-0 cursor-not-allowed items-center gap-2 rounded-full bg-surface-tint px-4 text-sm font-semibold text-text-muted opacity-60"
            >
              <DuoIcon icon={Download} size={16} />
              {t('settings.notInBuild', 'Non incluse')}
            </button>
          ) : (
            <button
              onClick={() => void handleDownload(entry.id)}
              className="flex h-10 shrink-0 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-on-primary shadow-sm transition active:scale-95"
            >
              <DuoIcon icon={Download} size={16} />
              {t('common.download', 'Télécharger')}
            </button>
          )}
        </div>
      </div>
    );
  };

  // Render one language section: header with count + local/remote split.
  // An empty language (unknown translation id fallback) is shown as a plain
  // "Autres" group so a row is never filed under a fake "Bible" language.
  const renderLanguageSection = (language: string, ids: string[]) => {
    const langEntries = entries.filter((e) => ids.includes(e.id));
    const local = langEntries.filter((e) => states[e.id]?.available ?? false);
    const remote = langEntries.filter((e) => !(states[e.id]?.available ?? false));
    const groupLabel = language || t('settings.unknownLanguageGroup', 'Autres versions');
    return (
      <section key={language || 'unknown'} className="mb-6">
        <div className="g2 mb-3 flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/12 text-primary">
              <DuoIcon icon={Languages} size={20} />
            </span>
            <div>
              <p className="text-sm font-bold text-text-primary">{groupLabel}</p>
              <p className="text-2xs text-text-muted">
                {t('settings.langVersionsCount', { count: ids.length })}
              </p>
            </div>
          </div>
          {local.length > 0 && (
            <span className="rounded-full bg-success-light px-2.5 py-1 text-3xs font-bold uppercase tracking-wide text-success">
              {local.length} {t('settings.localAvailable', 'en local')}
            </span>
          )}
        </div>

        {local.length > 0 && (
          <div className="mb-2 flex items-center gap-1.5 px-1 text-2xs font-bold uppercase tracking-wide text-text-tertiary">
            <DuoIcon icon={CircleCheck} size={16} className="text-success" />
            {t('settings.localVersions', 'Disponible en local')}
          </div>
        )}
        <div className="flex flex-col gap-3">{local.map(renderRow)}</div>

        {remote.length > 0 && (
          <>
            <div className="mt-3 mb-2 flex items-center gap-1.5 px-1 text-2xs font-bold uppercase tracking-wide text-text-tertiary">
              <DuoIcon icon={Download} size={16} />
              {t('settings.toDownload', 'À télécharger')}
            </div>
            <div className="flex flex-col gap-3">{remote.map(renderRow)}</div>
          </>
        )}
      </section>
    );
  };

  return (
    <div className="screen-column-narrow h-full overflow-y-auto bg-background p-4 pb-24">
      <div className="mb-4 flex items-center gap-2">
        <button
          onClick={() => goBackSafely(navigate)}
          className="rounded-full p-2 text-text-muted active:bg-surface-tint"
          aria-label={t('common.back', 'Retour')}
        >
          <DuoIcon icon={ChevronRight} size={20} className="directional rotate-180" />
        </button>
        <div>
          <h1 className="page-title">
            {t('settings.availableTranslations', 'Versions de la Bible')}
          </h1>
          <p className="text-xs text-text-muted">
            {t('settings.langCount', { count: languageGroups.length })} ·{' '}
            {t('settings.localCount', { count: localCount })}
          </p>
        </div>
      </div>

      <p className="mb-5 px-1 text-sm text-text-muted">
        {t(
          'settings.availableTranslationsHint',
          'Les versions incluses dans l’application fonctionnent hors ligne. Les autres sont annoncées pour information et ne peuvent pas encore être téléchargées.',
        )}
      </p>

      {probing ? (
        <SkeletonRegion
          label={t(
            'settings.probingTranslations',
            'Verification des versions deja sur cet appareil…',
          )}
          contentClassName="space-y-3"
        >
          {[0, 1, 2].map((i) => (
            <div key={i} className="g2 flex items-center gap-3 px-4 py-3">
              <Skeleton className="h-9 w-9 shrink-0 rounded-xl" />
              <Skeleton className="h-4 w-4/5 rounded-full" />
            </div>
          ))}
        </SkeletonRegion>
      ) : (
        <>
          {probeFailed && (
            <div role="alert" className="g2 mb-4 flex items-start gap-3 p-4">
              <DuoIcon icon={AlertCircle} size={20} className="shrink-0 text-error" />
              <p className="text-xs text-text-secondary">
                {t(
                  'settings.probeFailed',
                  'Le classement « en local / à télécharger » n’a pas pu être établi. Les traductions incluses dans cette build restent utilisables.',
                )}
              </p>
            </div>
          )}
          {languageGroups.map((group) => renderLanguageSection(group.language, group.ids))}
        </>
      )}

      {isAuthenticated && (
        <p className="mt-6 px-1 text-center text-xs text-text-tertiary">
          {t('common.online', 'Préférence synchronisée avec votre compte')}
        </p>
      )}
    </div>
  );
}
