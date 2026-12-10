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
 *
 * Les libellés viennent de clés déjà traduites (`semantic.openVerse`) : aucune
 * clé nouvelle, donc aucune locale incomplète. Quand le chapitre n'est pas
 * livré dans la traduction active, la citation garde sa barre, sa référence et
 * son lien — sans phrase inventée à la place du texte.
 */

import { useTranslation } from 'react-i18next';
import { HIGHLIGHT_THEMES, type HighlightColorId } from '@/store/highlight-store';
import { formatVerseKey } from '@/hooks/useSemanticTags';
import { DuoIcon } from '@/components/ui/DuoIcon';
import { BookOpen01Icon as BookOpen } from '@/components/ui/solar-icons';
import type { HighlightedVerse } from '@/hooks/useHighlightedVerses';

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

export function HighlightQuote({
  verse,
  onOpen,
}: {
  verse: HighlightedVerse;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  const reference = formatVerseKey(verse.key);
  const colorName = highlightColorLabel(verse.color, t);
  const openLabel = t('semantic.openVerse', 'Ouvrir le verset');

  return (
    <blockquote data-hl={verse.color} className="hl-quote">
      {verse.text && (
        <p
          dir="auto"
          className="hl-quote-text bible-text text-text-primary"
        >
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
        <button
          type="button"
          onClick={onOpen}
          className="touch-target ms-auto inline-flex items-center gap-1 text-xs font-semibold text-primary"
          aria-label={`${openLabel} — ${reference}`}
        >
          <DuoIcon icon={BookOpen} size={16} />
          {openLabel}
        </button>
      </footer>
    </blockquote>
  );
}
