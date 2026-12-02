/**
 * Moteur de typographie française (Dossier Premium §8.4 & D6).
 *
 * Règles de l'Imprimerie nationale :
 *  - Espace fine insécable (U+202F) avant `;`, `!`, `?`
 *  - Espace insécable normale (U+00A0) avant `:`, après `«` et avant `»`
 *  - Apostrophe typographique `’` (U+2019) entre lettres / élisions françaises
 *  - Points de suspension typographiques `…` (U+2026)
 *
 * Préserve strictement les URLs (`https://...`), les références numériques
 * (`3:16`, `10:30`), et ne modifie jamais les mots de l'Écriture.
 */

export const NARROW_NO_BREAK_SPACE = '\u202F';
export const NO_BREAK_SPACE = '\u00A0';

export function formatFrenchTypography(input: string, locale = 'fr'): string {
  if (!input) return input;
  const normalizedLocale = locale.toLowerCase();
  if (!normalizedLocale.startsWith('fr')) return input;

  let out = input;
  // Points de suspension ASCII -> caractère unique …
  out = out.replace(/\.{3}/g, '…');
  // Apostrophe droite d'élision entre lettres -> apostrophe typographique ’
  out = out.replace(/([\p{L}])'([\p{L}])/gu, '$1’$2');
  // Guillemets français : espace insécable normale (U+00A0) à l'intérieur
  out = out.replace(/«[\s\u00A0\u202F]*/g, `«${NO_BREAK_SPACE}`);
  out = out.replace(/[\s\u00A0\u202F]*»/g, `${NO_BREAK_SPACE}»`);
  // Signes doubles à espace fine insécable (U+202F) : ; ! ?
  out = out.replace(/[\t \u00A0\u202F]+([;!?])/g, `${NARROW_NO_BREAK_SPACE}$1`);
  // Deux-points : espace insécable normale (U+00A0), hors schémas d'URL et chiffres (3:16)
  out = out.replace(/([^\d:/\s])[\t \u202F]+:/g, `$1${NO_BREAK_SPACE}:`);

  return out;
}

/**
 * Formate une référence biblique (« Psaume 23:1 », « 1 Jean 4:8 ») avec
 * espaces insécables entre le numéro de tome, le nom du livre et le chapitre
 * (§4.7 D6 : ne coupe jamais « Psaume » et « 23:1 » sur deux lignes).
 */
export function formatScriptureReference(reference: string): string {
  if (!reference) return reference;
  return reference
    .replace(/^([1-3])\s+(?=\p{L})/u, `$1${NO_BREAK_SPACE}`)
    .replace(/(\p{L})\s+(\d+(?:[:.,–-]\d+)*)/gu, `$1${NO_BREAK_SPACE}$2`);
}
