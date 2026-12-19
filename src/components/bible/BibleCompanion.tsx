import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  ArrowRight01Icon,
  Cancel01Icon,
  GitCompareIcon,
  NoteIcon,
  SparklesIcon,
} from '@/components/ui/solar-icons';
import { getVerseNote } from '@/services/verse-note-service';
import {
  conceptLabel,
  formatVerseKey,
  normalizeVerseKey,
  useChapterSemanticTags,
} from '@/hooks/useSemanticTags';
import VerseSemanticTags from '@/components/semantic/VerseSemanticTags';
import { cn } from '@/lib/utils';

interface BibleCompanionProps {
  bookId: string;
  bookName: string;
  chapter: number;
  translationLabel: string;
  selectedVerses?: number[];
  onClose?: () => void;
  className?: string;
}

function verseHref(key: string): string {
  const [bookId, chapter, verse] = normalizeVerseKey(key).split(':');
  return `/bible/explorer/${bookId}/${chapter}?verse=${verse}`;
}

/**
 * Compagnon d'étude du lecteur.
 *
 * Il ne fabrique aucun contenu : il rassemble ce que l'application sait déjà
 * (texte du verset, concepts sémantiques, note locale, passages liés) et les
 * actions qui en découlent. Les sections vides le disent explicitement.
 */
export function BibleCompanion({
  bookId,
  bookName,
  chapter,
  translationLabel,
  selectedVerses = [],
  onClose,
  className,
}: BibleCompanionProps) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { tags, loading } = useChapterSemanticTags(bookId, chapter);
  const [note, setNote] = useState('');
  const selectedVerse = selectedVerses[0] ?? null;
  const lang = i18n.resolvedLanguage || i18n.language || 'fr';

  useEffect(() => {
    let cancelled = false;
    if (selectedVerse == null) {
      setNote('');
      return;
    }
    void getVerseNote(bookId, chapter, selectedVerse).then((value) => {
      if (!cancelled) setNote(value);
    });
    return () => {
      cancelled = true;
    };
  }, [bookId, chapter, selectedVerse]);

  const selectedConcepts = useMemo(
    () =>
      selectedVerse == null
        ? []
        : (tags?.entries.find((entry) => entry.verse === selectedVerse)?.concepts ?? []),
    [selectedVerse, tags],
  );

  const selectedText = selectedVerse == null ? '' : (tags?.verseTexts[selectedVerse] ?? '');

  const chapterEntries = useMemo(() => (tags?.entries ?? []).slice(0, 6), [tags]);
  const crossRefs = useMemo(() => {
    const seen = new Set<string>();
    return (tags?.crossRefs ?? [])
      .filter((ref) => {
        if (seen.has(ref.targetKey)) return false;
        seen.add(ref.targetKey);
        return true;
      })
      .slice(0, 4);
  }, [tags]);

  const memorizeSelection = () => {
    if (selectedVerses.length === 0) return;
    const params = new URLSearchParams({
      bookId,
      chapter: String(chapter),
      verses: selectedVerses.join(','),
    });
    void navigate(`/memorization/workspace?${params.toString()}`);
  };

  return (
    <aside
      id="bible-companion"
      className={cn('bible-companion', className)}
      aria-label={t('bible.companion', 'Compagnon d’étude')}
    >
      <header className="bible-companion-header">
        <div className="min-w-0">
          <p className="bible-companion-kicker">{t('bible.companion', 'Compagnon')}</p>
          <h2 className="bible-companion-title">
            {bookName} {chapter}
          </h2>
          <p className="bible-companion-meta">{translationLabel}</p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close', 'Fermer')}
            className="bible-companion-close touch-target"
          >
            <DuoIcon icon={Cancel01Icon} size={20} aria-hidden="true" />
          </button>
        )}
      </header>

      <div className="bible-companion-scroll">
        <section className="bible-companion-section" aria-labelledby="companion-verse">
          <h3 id="companion-verse" className="bible-companion-heading">
            {t('bible.selectedVerse', 'Verset sélectionné')}
          </h3>
          {selectedVerse != null ? (
            <>
              <p className="bible-companion-reference">
                {bookName} {chapter}:{selectedVerse}
              </p>
              {selectedText && (
                <blockquote className="bible-companion-verse">{selectedText}</blockquote>
              )}
            </>
          ) : (
            <p className="bible-companion-empty">
              {t(
                'bible.noVerseSelected',
                'Touchez un verset dans le texte pour voir son contexte.',
              )}
            </p>
          )}
        </section>

        <section className="bible-companion-section" aria-labelledby="companion-concepts">
          <h3 id="companion-concepts" className="bible-companion-heading">
            {t('bible.concepts', 'Concepts')}
          </h3>
          {loading ? (
            <p className="bible-companion-empty" aria-busy="true">
              {t('common.loading', 'Chargement…')}
            </p>
          ) : selectedVerse != null ? (
            selectedConcepts.length > 0 ? (
              <VerseSemanticTags concepts={selectedConcepts} />
            ) : (
              <p className="bible-companion-empty">
                {t('bible.noConcepts', 'Aucun concept associé à ce verset pour le moment.')}
              </p>
            )
          ) : chapterEntries.length > 0 ? (
            <div className="bible-companion-concepts">
              {chapterEntries.map((entry) => (
                <button
                  key={entry.verse}
                  type="button"
                  className="bible-companion-concept-row"
                  onClick={() =>
                    void navigate(`/bible/explorer/${bookId}/${chapter}?verse=${entry.verse}`)
                  }
                >
                  <span className="bible-companion-concept-verse">v. {entry.verse}</span>
                  <span className="truncate">
                    {entry.concepts.map((concept) => conceptLabel(concept, lang)).join(' · ')}
                  </span>
                  <DuoIcon
                    icon={ArrowRight01Icon}
                    size={16}
                    className="directional"
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>
          ) : (
            <div className="bible-companion-empty">
              <p>
                {t('bible.noChapterConcepts', 'Aucun concept n’est encore associé à ce chapitre.')}
              </p>
              <button
                type="button"
                className="bible-companion-link"
                onClick={() => void navigate('/semantic')}
              >
                {t('bible.openSemantic', 'Explorer la mémoire sémantique')}
              </button>
            </div>
          )}
        </section>

        <section className="bible-companion-section" aria-labelledby="companion-note">
          <h3 id="companion-note" className="bible-companion-heading">
            {t('bible.yourNote', 'Votre note')}
          </h3>
          {selectedVerse == null ? (
            <p className="bible-companion-empty">
              {t('bible.noteNoVerse', 'Sélectionnez un verset pour lire sa note personnelle.')}
            </p>
          ) : note ? (
            <p className="bible-companion-note">{note}</p>
          ) : (
            <p className="bible-companion-empty">
              {t('bible.noNote', 'Aucune note personnelle sur ce verset.')}
            </p>
          )}
          <button
            type="button"
            className="bible-companion-link"
            onClick={() => void navigate('/notes')}
          >
            <DuoIcon icon={NoteIcon} size={16} aria-hidden="true" />
            {t('bible.openNotes', 'Voir toutes mes notes')}
          </button>
        </section>

        <section className="bible-companion-section" aria-labelledby="companion-related">
          <h3 id="companion-related" className="bible-companion-heading">
            {t('bible.relatedPassages', 'Passages liés')}
          </h3>
          {crossRefs.length > 0 ? (
            <div className="bible-companion-concepts">
              {crossRefs.map((ref) => (
                <button
                  key={ref.targetKey}
                  type="button"
                  className="bible-companion-concept-row"
                  onClick={() => void navigate(verseHref(ref.targetKey))}
                  title={ref.type}
                >
                  <span className="truncate">{formatVerseKey(ref.targetKey, lang)}</span>
                  <DuoIcon
                    icon={ArrowRight01Icon}
                    size={16}
                    className="directional"
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>
          ) : (
            <p className="bible-companion-empty">
              {t('bible.noRelated', 'Aucun passage lié n’est encore disponible pour ce chapitre.')}
            </p>
          )}
        </section>

        <section className="bible-companion-section" aria-labelledby="companion-actions">
          <h3 id="companion-actions" className="bible-companion-heading">
            {t('bible.companionActions', 'Actions')}
          </h3>
          <div className="bible-companion-actions">
            <button
              type="button"
              className="bible-companion-primary"
              onClick={memorizeSelection}
              disabled={selectedVerses.length === 0}
            >
              <DuoIcon icon={SparklesIcon} size={20} aria-hidden="true" />
              {selectedVerses.length === 0
                ? t('bible.selectVerseFirst', 'Sélectionnez d’abord un verset')
                : t('bible.memorizePassage', 'Mémoriser ce passage')}
            </button>
            <button
              type="button"
              className="bible-companion-secondary"
              onClick={() =>
                void navigate(
                  `/comparison/translation?bookId=${bookId}&chapter=${chapter}${
                    selectedVerse != null ? `&verse=${selectedVerse}` : ''
                  }`,
                )
              }
            >
              <DuoIcon icon={GitCompareIcon} size={20} aria-hidden="true" />
              {t('bible.compareTranslations', 'Comparer les traductions')}
            </button>
          </div>
        </section>
      </div>
    </aside>
  );
}

export default BibleCompanion;
