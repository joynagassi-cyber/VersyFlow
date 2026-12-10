/**
 * Noms d'affichage des thèmes.
 *
 * Les catalogues (`grida-themes.generated.ts`, `sacred-themes.generated.ts`,
 * `photo-themes.generated.ts`, `vendored-themes.ts`, `tweakcn-presets.ts`)
 * gardent le nom d'origine : c'est la trace de la source importée (« ShaderGradient
 * 93 Twilight Blue », « Lara Red »…) et les scripts de génération la réécrivent.
 * L'écran Apparence n'affiche plus ces libellés de fiche technique mais les noms
 * courts ci-dessous : un ou deux mots, FR et EN, alignés sur la matière ou la
 * couleur réellement visible — c'est le seul endroit à éditer pour renommer.
 */
export interface LocalizedName {
  fr: string;
  en: string;
}

type NameMap = Record<string, LocalizedName>;

/** Un nom reste lisible en étiquette de vignette : deux mots au plus. */
export const MAX_WORDS = 2;

export function pickLocalizedName(
  entry: LocalizedName | undefined,
  language?: string,
): string | undefined {
  if (!entry) return undefined;
  return language?.toLowerCase().startsWith('en') ? entry.en : entry.fr;
}

/** Collections du sélecteur de fonds. */
export const CATEGORY_NAMES: NameMap = {
  'grida-studio': { fr: 'Studio', en: 'Studio' },
  'grida-matieres': { fr: 'Matières', en: 'Materials' },
  'architecture-sacree': { fr: 'Sanctuaires', en: 'Sanctuaries' },
  lumieres: { fr: 'Lumières', en: 'Light' },
  'photos-nature': { fr: 'Nature', en: 'Nature' },
  chemins: { fr: 'Chemins', en: 'Paths' },
};

/** 46 fonds photographiques et shaders. */
export const THEME_NAMES: NameMap = {
  // Studio
  'gri-onde-soie': { fr: 'Soie', en: 'Silk' },
  'gri-bleu-crepuscule': { fr: 'Crépuscule', en: 'Dusk' },
  'gri-halo-solaire': { fr: 'Halo', en: 'Halo' },
  'gri-brume-iris': { fr: 'Iris', en: 'Iris' },
  'gri-interstella': { fr: 'Nébuleuse', en: 'Nebula' },
  'gri-nuit-indigo': { fr: 'Indigo', en: 'Indigo' },
  'gri-spirale-poudree': { fr: 'Poudre', en: 'Powder' },
  'gri-lueur-emeraude': { fr: 'Émeraude', en: 'Emerald' },
  'gri-brume-lavande': { fr: 'Lavande', en: 'Lavender' },
  'gri-aqua-noir': { fr: 'Lagon', en: 'Lagoon' },
  // Matières
  'gri-tahoe-azur': { fr: 'Tahoe', en: 'Tahoe' },
  'gri-rubans-albatre': { fr: 'Albâtre', en: 'Alabaster' },
  'gri-cristal-rosee': { fr: 'Rosée', en: 'Dew' },
  'gri-anneau-emeraude': { fr: 'Jade', en: 'Jade' },
  'gri-quartz-rose': { fr: 'Quartz', en: 'Quartz' },
  'gri-arc-nocturne': { fr: 'Saphir', en: 'Sapphire' },
  'gri-soie-poudree': { fr: 'Satin', en: 'Satin' },
  'gri-nacre-fluide': { fr: 'Nacre', en: 'Pearl' },
  'gri-prisme-opalin': { fr: 'Opale', en: 'Opal' },
  'gri-velin-or': { fr: 'Vélin', en: 'Vellum' },
  // Sanctuaires
  'arc-cathedrale-lumiere': { fr: 'Nef', en: 'Nave' },
  'arc-sanctuaire-bois': { fr: 'Bois', en: 'Timber' },
  'arc-vitrail-grace': { fr: 'Vitrail', en: 'Stained glass' },
  'arc-cloitre-olivier': { fr: 'Cloître', en: 'Cloister' },
  'arc-chapelle-colline': { fr: 'Chapelle', en: 'Chapel' },
  'arc-chapelle-cotiere': { fr: 'Côte', en: 'Coast' },
  'arc-maison-paisible': { fr: 'Havre', en: 'Haven' },
  'arc-arche-jerusalem': { fr: 'Jérusalem', en: 'Jerusalem' },
  // Lumières
  'lum-pages-aube': { fr: 'Aube', en: 'Dawn' },
  'lum-veillee-parole': { fr: 'Veillée', en: 'Vigil' },
  'lum-olivier-or': { fr: 'Couchant', en: 'Sundown' },
  'lum-feuillage-soleil': { fr: 'Feuillage', en: 'Foliage' },
  'lum-voute-pierre': { fr: 'Voûte', en: 'Vault' },
  'lum-ciel-etoile': { fr: 'Étoiles', en: 'Starry' },
  // Nature
  'pho-lac': { fr: 'Miroir', en: 'Mirror' },
  'pho-aube-alpine': { fr: 'Alpage', en: 'Alpine' },
  'pho-cervin': { fr: 'Sommet', en: 'Summit' },
  'pho-foret-brume': { fr: 'Brume', en: 'Mist' },
  'pho-canopee-brume': { fr: 'Canopée', en: 'Canopy' },
  'pho-dunes': { fr: 'Dunes', en: 'Dunes' },
  // Chemins
  'pho-sentier-oliviers': { fr: 'Oliviers', en: 'Olives' },
  'pho-moisson-or': { fr: 'Moisson', en: 'Harvest' },
  'pho-passage-ancien': { fr: 'Passage', en: 'Gateway' },
  'pho-vague': { fr: 'Écume', en: 'Foam' },
  'pho-falaise': { fr: 'Falaises', en: 'Cliffs' },
  'pho-horizon-desert': { fr: 'Horizon', en: 'Horizon' },
};

/** 24 dégradés de fond (12 clairs, 12 sombres). */
export const GRADIENT_NAMES: NameMap = {
  'mesh-lagune-opaline': { fr: 'Lagune', en: 'Lagoon' },
  'mesh-aurore-corail': { fr: 'Corail', en: 'Coral' },
  'mesh-ecume-terracotta': { fr: 'Terracotta', en: 'Terracotta' },
  'mesh-brume-irisee': { fr: 'Irisé', en: 'Iridescent' },
  'mesh-ciel-opalin': { fr: 'Céleste', en: 'Celestial' },
  'mesh-lagon-iris': { fr: 'Iris', en: 'Iris' },
  'mesh-rose-boreal': { fr: 'Boréal', en: 'Boreal' },
  'mesh-soleil-levant': { fr: 'Levant', en: 'Sunrise' },
  'mesh-prisme-menthe': { fr: 'Menthe', en: 'Mint' },
  'mesh-sauge-miel': { fr: 'Miel', en: 'Honey' },
  'mesh-lin-ambre': { fr: 'Lin', en: 'Linen' },
  'mesh-nacre-celeste': { fr: 'Nacre', en: 'Pearl' },
  'mesh-canopee-doree': { fr: 'Doré', en: 'Golden' },
  'mesh-crepuscule-pourpre': { fr: 'Pourpre', en: 'Crimson' },
  'mesh-orchidee-royale': { fr: 'Orchidée', en: 'Orchid' },
  'mesh-braises-minuit': { fr: 'Braise', en: 'Ember' },
  'mesh-nuit-amethyste': { fr: 'Améthyste', en: 'Amethyst' },
  'mesh-saphir-celeste': { fr: 'Saphir', en: 'Sapphire' },
  'mesh-velours-prune': { fr: 'Prune', en: 'Plum' },
  'mesh-aurore-polaire': { fr: 'Aurore', en: 'Aurora' },
  'mesh-ambre-byzance': { fr: 'Byzance', en: 'Byzance' },
  'mesh-fjord-nocturne': { fr: 'Fjord', en: 'Fjord' },
  'mesh-abysse-emeraude': { fr: 'Abysse', en: 'Abyss' },
  'mesh-obsidienne-stellaire': { fr: 'Obsidienne', en: 'Obsidian' },
};

/** 39 couleurs de preset (tweakcn + presets historiques). */
export const PRESET_NAMES: NameMap = {
  'lara-red': { fr: 'Rubis', en: 'Ruby' },
  emerald: { fr: 'Émeraude', en: 'Emerald' },
  'blue-enterprise': { fr: 'Azur', en: 'Azure' },
  'neutral-minimal': { fr: 'Encre', en: 'Ink' },
  'deep-purple': { fr: 'Violette', en: 'Violet' },
  'orange-autoblog': { fr: 'Mandarine', en: 'Tangerine' },
  'cyan-future-teal': { fr: 'Turquoise', en: 'Turquoise' },
  'neon-pink-black': { fr: 'Néon', en: 'Neon' },
  'dark-green': { fr: 'Prairie', en: 'Meadow' },
  'violet-amber': { fr: 'Améthyste', en: 'Amethyst' },
  'cream-space': { fr: 'Crème', en: 'Cream' },
  'sand-lifeos': { fr: 'Sable', en: 'Sand' },
  'yellow-sun': { fr: 'Soleil', en: 'Sun' },
  lara: { fr: 'Coquelicot', en: 'Poppy' },
  'modern-minimal': { fr: 'Minimal', en: 'Minimal' },
  'clean-slate': { fr: 'Ardoise', en: 'Slate' },
  'violet-bloom': { fr: 'Lilas', en: 'Lilac' },
  't3-chat': { fr: 'Framboise', en: 'Raspberry' },
  'mocha-mousse': { fr: 'Moka', en: 'Mocha' },
  'amethyst-haze': { fr: 'Brume', en: 'Haze' },
  'kodama-grove': { fr: 'Mousse', en: 'Moss' },
  'cosmic-night': { fr: 'Cosmos', en: 'Cosmos' },
  'quantum-rose': { fr: 'Rose', en: 'Rose' },
  'elegant-luxury': { fr: 'Bordeaux', en: 'Bordeaux' },
  'amber-minimal': { fr: 'Ambre', en: 'Amber' },
  'solar-dusk': { fr: 'Cuivre', en: 'Copper' },
  'pastel-dreams': { fr: 'Pastel', en: 'Pastel' },
  'ocean-breeze': { fr: 'Océan', en: 'Ocean' },
  'midnight-bloom': { fr: 'Minuit', en: 'Midnight' },
  'northern-lights': { fr: 'Boréale', en: 'Boreal' },
  'vintage-paper': { fr: 'Parchemin', en: 'Parchment' },
  'sunset-horizon': { fr: 'Crépuscule', en: 'Dusk' },
  'starry-night': { fr: 'Nocturne', en: 'Nocturne' },
  'soft-pop': { fr: 'Indigo', en: 'Indigo' },
  'alabaster-zen': { fr: 'Albâtre', en: 'Alabaster' },
  'obsidian-meridian': { fr: 'Obsidienne', en: 'Obsidian' },
  'velvet-terracotta': { fr: 'Terracotta', en: 'Terracotta' },
  'pastel-reverie': { fr: 'Rêverie', en: 'Reverie' },
  'quartz-deco': { fr: 'Quartz', en: 'Quartz' },
};
