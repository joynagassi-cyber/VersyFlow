/**
 * Citation d'un verset surligné.
 *
 * Le surlignage se lit comme une citation : barre verticale franche à la
 * teinte choisie, lavis très dilué derrière le texte, texte en serif, puis la
 * référence. La couleur n'est jamais la seule information — la pastille est
 * doublée du nom de la teinte, comme le veut la règle d'accessibilité.
 *
 * `data-hl` porte `--hl` / `--hl-wash` (voir `globals.css`) : le même bloc
 * rend la bonne teinte en clair comme en sombre, sans valeur en dur.
 */

import { useTranslation } from 'react-i18next';
import { HIGHLIGHT_THEMES, type HighlightColorId } from '@/store/highlight-store';
import { formatVerseKey } from '@/hooks/useSemanticTags';
import { DuoIcon } from '@/components/ui/DuoIcon';
import { BookOpen01Icon as BookOpen } from '@/components/ui/solar-icons';
import type { HighlightedVerse } from '@/hooks/useHighlightedVerses';
import { getTranslationDisplayInfo } from '@/services/bible-translation-names';

const LABEL_KEYS = new Map<string, string>(
  HIGHLIGHT_THEMES.map((theme) => [theme.id, theme.labelKey]),
);

export function highlightColorLabel(
  color: HighlightColorId,
  translate: (key: string) => string,
): string {
  const key = LABEL_KEYS.get(color);
  return key ? translate(key) : color;
}

function formattedTimestamp(
  timestamp: number,
  language: string,
): { iso: string; label: string } | null {
  const date = new Date(timestamp);
  if (!Number.isFinite(date.getTime())) return null;
  try {
    return {
      iso: date.toISOString(),
      label: new Intl.DateTimeFormat(language || 'fr', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(date),
    };
  } catch {
    return {
      iso: date.toISOString(),
      label: new Intl.DateTimeFormat('fr', { dateStyle: 'medium', timeStyle: 'short' }).format(
        date,
      ),
    };
  }
}

export function HighlightQuote({
  verse,
  onOpen,
  onRemove,
}: {
  verse: HighlightedVerse;
  onOpen: () => void;
  onRemove: () => void;
}) {
  const { t, i18n } = useTranslation();
  const reference = formatVerseKey(verse.key);
  const colorName = highlightColorLabel(verse.color, t);
  const openLabel = t('semantic.openVerse', 'Ouvrir le verset');
  const removeLabel = t('common.remove', 'Retirer');
  const translation = getTranslationDisplayInfo(verse.translationId);
  const timestamp =
    verse.createdAt === null
      ? null
      : formattedTimestamp(verse.createdAt, i18n.resolvedLanguage ?? i18n.language ?? 'fr');

  return (
    <blockquote data-hl={verse.color} className="hl-quote">
      {verse.text && (
        <p dir="auto" className="hl-quote-text bible-text text-text-primary">
          {verse.text}
        </p>
      )}
      <footer
        className={`${verse.text ? 'mt-2.5' : ''} flex flex-wrap items-center gap-x-3 gap-y-1.5`}
      >
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-text-secondary">
          <span aria-hidden="true" className="hl-quote-swatch" />
          {reference}
        </span>
        <span className="text-xs text-text-muted">{colorName}</span>
        <span dir="ltr" className="text-xs text-text-muted" title={translation.name}>
          {translation.abbreviation}
        </span>
        {timestamp && (
          <time dateTime={timestamp.iso} className="text-xs text-text-muted">
            {t('common.saved', 'Enregistré')} · {timestamp.label}
          </time>
        )}
        <div className="ms-auto flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={onOpen}
            className="touch-target inline-flex items-center gap-1 px-2 text-xs font-semibold text-primary"
            aria-label={`${openLabel} — ${reference}`}
          >
            <DuoIcon icon={BookOpen} size={16} />
            {openLabel}
          </button>
          <button
            type="button"
            onClick={onRemove}
            className="touch-target inline-flex items-center px-2 text-xs font-semibold text-text-secondary"
            aria-label={`${removeLabel} — ${reference}`}
            title={`${removeLabel} — ${reference}`}
          >
            {removeLabel}
          </button>
        </div>
      </footer>
    </blockquote>
  );
}
