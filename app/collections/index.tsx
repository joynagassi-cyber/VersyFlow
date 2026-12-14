import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { FullScreenPage } from '@/components/layout/FullScreenPage';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/EmptyState';
import { LocalReadError } from '@/components/ui/LocalReadError';
import { SkeletonLines } from '@/components/ui/Skeleton';
import { getMemorizationService } from '@/services/memorization-service-factory';
import { parseReference } from '@/domains/bible';
import { useBibleBooks } from '@/hooks/useBibleBooks';
import { eventBus, DomainEventTypes } from '@/services/events-service';
import type { MemorizationRecord } from '@/domains/memorization/entities';

const STORAGE_KEY = 'versyflow:collections';
// Preserve historical metadata and never silently replace malformed storage.
const CollectionSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    verses: z.array(z.string()),
    description: z.string().default(''),
    verseCount: z.number().default(0),
    lastUpdated: z.string().default(''),
    color: z.string().default('var(--color-primary)'),
    icon: z.enum(['heart', 'musicalNotes', 'book', 'bulb']).default('book'),
  })
  .passthrough();
type Collection = z.infer<typeof CollectionSchema>;

export default function CollectionsScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { byId } = useBibleBooks();
  const [collections, setCollections] = useState<Collection[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [tab, setTab] = useState<'all' | 'favorites'>('all');
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [favorites, setFavorites] = useState<MemorizationRecord[]>([]);
  const [favoriteStatus, setFavoriteStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [favoriteAttempt, setFavoriteAttempt] = useState(0);

  useEffect(() => {
    setStatus('loading');
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      setCollections(z.array(CollectionSchema).parse(raw ? JSON.parse(raw) : []));
      setStatus('ready');
    } catch {
      setStatus('error');
    }
  }, [attempt]);
  useEffect(() => {
    let cancelled = false;
    const read = async () => {
      setFavoriteStatus('loading');
      try {
        const all = await getMemorizationService().getAllMemorized();
        if (!cancelled) {
          setFavorites(all.filter((item) => item.favorite));
          setFavoriteStatus('ready');
        }
      } catch {
        if (!cancelled) setFavoriteStatus('error');
      }
    };
    void read();
    const refresh = () => {
      void read();
    };
    eventBus.on(DomainEventTypes.FAVORITE_TOGGLED, refresh);
    return () => {
      cancelled = true;
      eventBus.off(DomainEventTypes.FAVORITE_TOGGLED, refresh);
    };
  }, [favoriteAttempt]);

  const openReference = (reference: string) => {
    const parsed = parseReference(reference);
    navigate(
      parsed
        ? `/bible/explorer/${parsed.bookId}/${parsed.chapter}?verse=${parsed.verse ?? 1}`
        : '/bible/explorer',
    );
  };
  const create = (event: React.FormEvent) => {
    event.preventDefault();
    const clean = name.trim();
    if (!clean || clean.length > 60) {
      setFormError(t('journey.collectionNameError'));
      return;
    }
    if (collections.some((item) => item.name.toLocaleLowerCase() === clean.toLocaleLowerCase())) {
      setFormError(t('journey.collectionDuplicate'));
      return;
    }
    const collection: Collection = {
      id: crypto.randomUUID(),
      name: clean,
      description: '',
      verses: [],
      verseCount: 0,
      lastUpdated: new Date().toISOString(),
      color: 'var(--color-primary)',
      icon: 'book',
    };
    const next = [...collections, collection];
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setCollections(next);
      setName('');
      setFormError(null);
      setCreating(false);
      setExpanded(collection.id);
    } catch {
      setFormError(t('journey.collectionSaveError'));
    }
  };

  return (
    <FullScreenPage title={t('nav.collections')} backPath="/tabs/home">
      <div className="screen-column-narrow mx-auto max-w-prose space-y-8 py-6 pb-16">
        <p className="text-base leading-relaxed text-text-secondary">
          {t('journey.collectionsIntro')}
        </p>
        <div
          role="group"
          aria-label={t('nav.collections')}
          className="flex flex-wrap gap-4 border-b border-border"
        >
          {(['all', 'favorites'] as const).map((value) => (
            <button
              type="button"
              key={value}
              aria-pressed={tab === value}
              onClick={() => setTab(value)}
              className={`touch-target min-h-12 border-b-2 px-1 py-3 text-sm ${tab === value ? 'border-primary text-text-primary' : 'border-transparent text-text-secondary'}`}
            >
              {t(value === 'all' ? 'collections.all' : 'collections.favorites')}
            </button>
          ))}
        </div>
        {tab === 'favorites' ? (
          favoriteStatus === 'loading' ? (
            <div role="status" aria-busy="true">
              <span className="sr-only">{t('common.loading')}</span>
              <SkeletonLines lines={4} />
            </div>
          ) : favoriteStatus === 'error' ? (
            <LocalReadError onRetry={() => setFavoriteAttempt((n) => n + 1)} />
          ) : favorites.length === 0 ? (
            <EmptyState
              tone="inline"
              title={t('collections.emptyFavorites')}
              description={t('collections.emptyFavoritesHint')}
            />
          ) : (
            <ul className="divide-y divide-border">
              {favorites.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className="touch-target w-full py-5 text-start"
                    onClick={() =>
                      navigate(
                        `/bible/explorer/${item.bookId}/${item.chapterNumber}?verse=${item.verseNumber}`,
                      )
                    }
                  >
                    <span className="block font-serif text-xl">
                      {byId.get(item.bookId)?.displayName ?? item.bookId} {item.chapterNumber}:
                      {item.verseNumber}
                    </span>
                    <span className="mt-2 block text-base leading-relaxed text-text-secondary">
                      {item.bibleVerseText}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )
        ) : status === 'loading' ? (
          <div role="status" aria-busy="true">
            <span className="sr-only">{t('common.loading')}</span>
            <SkeletonLines lines={4} />
          </div>
        ) : status === 'error' ? (
          <LocalReadError onRetry={() => setAttempt((n) => n + 1)} />
        ) : (
          <>
            {!creating && (
              <Button className="min-h-12" onClick={() => setCreating(true)}>
                {t('collections.create')}
              </Button>
            )}
            {creating && (
              <form onSubmit={create} className="space-y-4 border-y border-border py-6">
                <label htmlFor="collection-name" className="block text-sm font-medium">
                  {t('collections.namePlaceholder')}
                </label>
                <input
                  autoFocus
                  aria-label={t('collections.namePlaceholder')}
                  id="collection-name"
                  value={name}
                  maxLength={60}
                  aria-invalid={Boolean(formError)}
                  aria-describedby="collection-name-hint collection-name-error"
                  onChange={(event) => {
                    setName(event.target.value);
                    setFormError(null);
                  }}
                  className="min-h-12 w-full rounded-sm border border-border bg-background px-3 text-base text-text-primary"
                />
                <p id="collection-name-hint" className="text-sm text-text-secondary">
                  {t('journey.collectionNameHint')}
                </p>
                <p
                  id="collection-name-error"
                  role={formError ? 'alert' : undefined}
                  className="text-sm text-error"
                >
                  {formError}
                </p>
                <div className="flex flex-wrap gap-3">
                  <Button type="submit" className="min-h-12">
                    {t('collections.create')}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    className="min-h-12"
                    onClick={() => {
                      setCreating(false);
                      setFormError(null);
                    }}
                  >
                    {t('common.cancel')}
                  </Button>
                </div>
              </form>
            )}
            {collections.length === 0 ? (
              <p className="py-6 text-base leading-relaxed text-text-secondary">
                {t('collections.emptyHint')}
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {collections.map((collection) => (
                  <li key={collection.id} className="py-2">
                    <button
                      type="button"
                      className="touch-target w-full py-4 text-start"
                      aria-expanded={expanded === collection.id}
                      aria-controls={`collection-${collection.id}`}
                      onClick={() => setExpanded(expanded === collection.id ? null : collection.id)}
                    >
                      <span className="block break-words font-serif text-2xl">
                        {collection.name}
                      </span>
                      <span className="mt-2 block text-sm text-text-secondary">
                        {collection.verses.length} {t('collections.verses')} ·{' '}
                        {t(expanded === collection.id ? 'journey.collapse' : 'journey.expand')}
                      </span>
                    </button>
                    {expanded === collection.id && (
                      <div id={`collection-${collection.id}`} className="pb-6">
                        {collection.verses.length === 0 ? (
                          <p className="text-base text-text-secondary">
                            {t('collections.noVerses')}
                          </p>
                        ) : (
                          <ul>
                            {collection.verses.map((reference) => (
                              <li key={reference}>
                                <button
                                  type="button"
                                  className="touch-target min-h-12 py-3 text-start text-primary underline underline-offset-4"
                                  onClick={() => openReference(reference)}
                                >
                                  {reference}
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </FullScreenPage>
  );
}
