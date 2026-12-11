/**
 * Définition des 20 thèmes d'image officiels issus du dépôt open-source Grida
 * (`https://github.com/gridaco/grida`, licence Apache-2.0), répartis en deux
 * collections professionnelles :
 *
 *   1. `grida-studio`   — Grida · Studio (10 fonds ShaderGradient 3D grainés & onde de soie de `apps/backgrounds`)
 *   2. `grida-matieres` — Grida · Verre & Matières (10 sculptures de verre 3D, soie, vélin doré & anse de Tahoe)
 */

export const GRIDA_SCENES = [
  /* ── 1. Grida · Studio (`apps/backgrounds` & `editor/public/images`) ───── */
  {
    id: 'gri-onde-soie',
    name: 'Onde de soie',
    category: 'grida-studio',
    color: '#5B7CFA',
    repoPath: 'editor/public/images/abstract-placeholder.jpg',
    motif: 'Onde fluide bleu-violet soyeuse — collection studio Grida',
  },
  {
    id: 'gri-bleu-crepuscule',
    name: 'Bleu crépusculaire',
    category: 'grida-studio',
    color: '#3B669A',
    repoPath: 'apps/backgrounds/public/preview/shadergradient-93.png',
    motif:
      'ShaderGradient 93 Twilight Blue — dégradé grainé 3D bleu d’ardoise et sable chaud (Grida)',
  },
  {
    id: 'gri-halo-solaire',
    name: 'Halo ambré',
    category: 'grida-studio',
    color: '#E05A1E',
    repoPath: 'apps/backgrounds/public/preview/shadergradient-00.png',
    motif: 'ShaderGradient 00 Halo — lumière ambrée, sable rosé et lilas grainé (Grida)',
  },
  {
    id: 'gri-brume-iris',
    name: 'Brume pensive',
    category: 'grida-studio',
    color: '#7C6CF2',
    repoPath: 'apps/backgrounds/public/preview/shadergradient-01.png',
    motif: 'ShaderGradient 01 Pensive — aura iris, azur et violet optique à grain fin (Grida)',
  },
  {
    id: 'gri-interstella',
    name: 'Interstella',
    category: 'grida-studio',
    color: '#C96B1B',
    repoPath: 'apps/backgrounds/public/preview/shadergradient-03.png',
    motif: 'ShaderGradient 03 Interstella — obscurité veloutée traversée d’un arc cuivré (Grida)',
  },
  {
    id: 'gri-nuit-indigo',
    name: 'Nuit d’indigo',
    category: 'grida-studio',
    color: '#3C3B9E',
    repoPath: 'apps/backgrounds/public/preview/shadergradient-04.png',
    motif: 'ShaderGradient 04 Nightly Night — onde indigo profonde sur velours nocturne (Grida)',
  },
  {
    id: 'gri-spirale-poudree',
    name: 'Spirale poudrée',
    category: 'grida-studio',
    color: '#D89A8E',
    repoPath: 'apps/backgrounds/public/preview/shadergradient-86.png',
    motif: 'ShaderGradient 86 Blush Spiral — voile pêche, rose poudré et ivoire lumineux (Grida)',
  },
  {
    id: 'gri-lueur-emeraude',
    name: 'Lueur d’émeraude',
    category: 'grida-studio',
    color: '#1E6F5C',
    repoPath: 'apps/backgrounds/public/preview/shadergradient-90.png',
    motif: 'ShaderGradient 90 Emerald Glow — halo émeraude profond et ivoire grainé (Grida)',
  },
  {
    id: 'gri-brume-lavande',
    name: 'Brume lavande',
    category: 'grida-studio',
    color: '#7D7CE8',
    repoPath: 'apps/backgrounds/public/preview/shadergradient-95.png',
    motif: 'ShaderGradient 95 Lavender Mist — brume lavande aérienne sur fond nacré (Grida)',
  },
  {
    id: 'gri-aqua-noir',
    name: 'Aqua noir',
    category: 'grida-studio',
    color: '#0D7A8C',
    repoPath: 'apps/backgrounds/public/preview/shadergradient-96.png',
    motif: 'ShaderGradient 96 Aqua Noir — courant turquoise profond sur obsidienne grainée (Grida)',
  },

  /* ── 2. Grida · Verre & Matières (`editor/public/*`) ───────────────────── */
  {
    id: 'gri-tahoe-azur',
    name: 'Anse de Tahoe',
    category: 'grida-matieres',
    color: '#1D749B',
    repoPath: 'editor/public/assets/macos/wallpapers/tahoe-beach.webp',
    motif: 'Eaux cristallines turquoise, rochers granitiques et sommets enneigés (Grida Tahoe)',
  },
  {
    id: 'gri-rubans-albatre',
    name: 'Rubans d’albâtre',
    category: 'grida-matieres',
    color: '#6C8494',
    repoPath: 'editor/public/mock/thumbnails/image-01.png',
    motif: 'Sculpture 3D de rubans d’albâtre satinés soulignés d’un filet doré (Grida)',
  },
  {
    id: 'gri-cristal-rosee',
    name: 'Cristal de rosée',
    category: 'grida-matieres',
    color: '#5C7F93',
    repoPath: 'editor/public/mock/thumbnails/image-04.png',
    motif: 'Courbes de verre dépoli translucide perlées de gouttes limpides (Grida)',
  },
  {
    id: 'gri-anneau-emeraude',
    name: 'Anneau d’émeraude',
    category: 'grida-matieres',
    color: '#2F7D4E',
    repoPath: 'editor/public/mock/thumbnails/image-06.png',
    motif: 'Tore sculptural en cristal vert d’eau sur fond céladon apaisant (Grida)',
  },
  {
    id: 'gri-quartz-rose',
    name: 'Quartz rose',
    category: 'grida-matieres',
    color: '#A65E66',
    repoPath: 'editor/public/mock/thumbnails/image-09.png',
    motif: 'Ruban torsadé en verre quartz rose et reflets nacrés (Grida)',
  },
  {
    id: 'gri-arc-nocturne',
    name: 'Arc nocturne',
    category: 'grida-matieres',
    color: '#1E4C8A',
    repoPath: 'editor/public/mock/thumbnails/image-12.png',
    motif: 'Arcs lumineux saphir et argent sur velours nocturne grainé (Grida)',
  },
  {
    id: 'gri-soie-poudree',
    name: 'Soie poudrée',
    category: 'grida-matieres',
    color: '#B86B77',
    repoPath: 'editor/public/mock/thumbnails/image-14.png',
    motif: 'Drapé de soie rose poudré aux reflets nacrés doux (Grida)',
  },
  {
    id: 'gri-nacre-fluide',
    name: 'Nacre fluide',
    category: 'grida-matieres',
    color: '#9A6B9E',
    repoPath: 'editor/public/mock/thumbnails/image-15.png',
    motif: 'Marbrure fluide nacrée mêlant corail tendre, lilas et opale (Grida)',
  },
  {
    id: 'gri-prisme-opalin',
    name: 'Prisme opalin',
    category: 'grida-matieres',
    color: '#5E7CE2',
    repoPath: 'editor/public/templates/sample-brand-prism/collection/003.png',
    motif: 'Sculpture annulaire 3D irisée bleu-menthe et lavande (Grida Prism)',
  },
  {
    id: 'gri-velin-or',
    name: 'Vélin doré',
    category: 'grida-matieres',
    color: '#A67C2E',
    repoPath: 'editor/public/www/.print/materials/03.png',
    motif: 'Feuille de papier vélin doré grainé en lumière rasante d’atelier (Grida Materials)',
  },
];

export const GRIDA_SIZES = {
  landscape: { width: 1248, height: 832 },
  portrait: { width: 832, height: 1248 },
  thumb: { width: 320, height: 213 },
};
