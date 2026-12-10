import { GRADIENTS as LEGACY_GRADIENTS, type GradientMeta } from './tweakcn-presets';
import { GRADIENT_NAMES, pickLocalizedName } from './display-names';

export type GradientMode = 'light' | 'dark';

export interface CuratedGradient extends GradientMeta {
  mode: GradientMode;
  labelFr: string;
  labelEn: string;
  stops: [string, string, string];
  pairedId: string;
}

function meshCss(
  angle: number,
  s1: string,
  s2: string,
  s3: string,
  b1: string,
  b2: string,
): string {
  return [
    `radial-gradient(125% 95% at 14% 16%, ${s1} 0%, transparent 62%)`,
    `radial-gradient(115% 92% at 88% 22%, ${s2} 0%, transparent 60%)`,
    `radial-gradient(120% 96% at 52% 90%, ${s3} 0%, transparent 64%)`,
    `linear-gradient(${angle}deg, ${b1} 0%, ${b2} 100%)`,
  ].join(', ');
}

/** 12 dégradés mesh dédiés au Mode Clair (lumineux, soyeux, éditoriaux). */
export const LIGHT_GRADIENTS: CuratedGradient[] = [
  {
    id: 'mesh-lagune-opaline',
    className: 'grad-mesh-lagune-opaline',
    mode: 'light',
    labelFr: 'Lagune opaline',
    labelEn: 'Opaline Lagoon',
    stops: ['#73D1D3', '#BADCC3', '#DBA380'],
    pairedId: 'mesh-canopee-doree',
    css: meshCss(135, '#9CE3E5', '#CEE9D5', '#ECC2A6', '#E4F6F6', '#F8ECE2'),
  },
  {
    id: 'mesh-aurore-corail',
    className: 'grad-mesh-aurore-corail',
    mode: 'light',
    labelFr: 'Aurore corail',
    labelEn: 'Coral Dawn',
    stops: ['#DD528D', '#FF8C79', '#FBAE52'],
    pairedId: 'mesh-crepuscule-pourpre',
    css: meshCss(135, '#F49AC0', '#FFB5A8', '#FDD096', '#FDE8F1', '#FFF3E0'),
  },
  {
    id: 'mesh-ecume-terracotta',
    className: 'grad-mesh-ecume-terracotta',
    mode: 'light',
    labelFr: 'Écume & Terracotta',
    labelEn: 'Seafoam & Clay',
    stops: ['#56AEB7', '#B7CCC9', '#EE7256'],
    pairedId: 'mesh-fjord-nocturne',
    css: meshCss(140, '#96D2D8', '#D3E1DF', '#F7B09E', '#E6F4F5', '#FCEBE6'),
  },
  {
    id: 'mesh-brume-irisee',
    className: 'grad-mesh-brume-irisee',
    mode: 'light',
    labelFr: 'Brume irisée',
    labelEn: 'Iridescent Mist',
    stops: ['#73D1D3', '#A486F7', '#F1796C'],
    pairedId: 'mesh-orchidee-royale',
    css: meshCss(135, '#9EE3E5', '#C6B4FA', '#F8B1A8', '#E7F8F8', '#FDECE9'),
  },
  {
    id: 'mesh-ciel-opalin',
    className: 'grad-mesh-ciel-opalin',
    mode: 'light',
    labelFr: 'Ciel opalin',
    labelEn: 'Opaline Sky',
    stops: ['#4ABDFB', '#AD5ADC', '#F1B5E7'],
    pairedId: 'mesh-saphir-celeste',
    css: meshCss(135, '#93D8FD', '#CFA3EC', '#F7D2F1', '#E6F5FE', '#FDF0FA'),
  },
  {
    id: 'mesh-lagon-iris',
    className: 'grad-mesh-lagon-iris',
    mode: 'light',
    labelFr: 'Lagon & Iris',
    labelEn: 'Lagoon & Iris',
    stops: ['#5EE0D3', '#A486F7', '#8974E8'],
    pairedId: 'mesh-aurore-polaire',
    css: meshCss(140, '#99EDE4', '#C7B5FA', '#B9ADF2', '#E5FBF8', '#EFEBFD'),
  },
  {
    id: 'mesh-rose-boreal',
    className: 'grad-mesh-rose-boreal',
    mode: 'light',
    labelFr: 'Rose boréal',
    labelEn: 'Boreal Rose',
    stops: ['#FD6B7E', '#C97BB0', '#7D8AFA'],
    pairedId: 'mesh-velours-prune',
    css: meshCss(135, '#FDAAB5', '#E2B4D3', '#B4BCFC', '#FFEBEF', '#ECEEFE'),
  },
  {
    id: 'mesh-soleil-levant',
    className: 'grad-mesh-soleil-levant',
    mode: 'light',
    labelFr: 'Soleil levant',
    labelEn: 'Sunrise Silk',
    stops: ['#FCCD18', '#EB7195', '#B96CD9'],
    pairedId: 'mesh-ambre-byzance',
    css: meshCss(135, '#FDE27E', '#F5ADC2', '#D8ACEB', '#FFF9DF', '#F8ECFC'),
  },
  {
    id: 'mesh-prisme-menthe',
    className: 'grad-mesh-prisme-menthe',
    mode: 'light',
    labelFr: 'Prisme menthe',
    labelEn: 'Mint Prism',
    stops: ['#80FFCA', '#B594D6', '#F06BA8'],
    pairedId: 'mesh-abysse-emeraude',
    css: meshCss(135, '#AEFCDD', '#D6C2EA', '#F7ACCA', '#EAFFF6', '#FDEBF3'),
  },
  {
    id: 'mesh-sauge-miel',
    className: 'grad-mesh-sauge-miel',
    mode: 'light',
    labelFr: 'Sauge & Miel',
    labelEn: 'Sage & Honey',
    stops: ['#8ACBB5', '#CDE3B2', '#F3B562'],
    pairedId: 'mesh-braises-minuit',
    css: meshCss(140, '#B2DFCF', '#E0EECE', '#F9D4A2', '#EAF8F2', '#FEF5E6'),
  },
  {
    id: 'mesh-lin-ambre',
    className: 'grad-mesh-lin-ambre',
    mode: 'light',
    labelFr: 'Lin & Ambre doux',
    labelEn: 'Warm Linen',
    stops: ['#E8B88A', '#EAA197', '#B5AEE8'],
    pairedId: 'mesh-nuit-amethyste',
    css: meshCss(135, '#F5DBC1', '#F7C9C3', '#D6D2F5', '#FDF5EC', '#F1EFFC'),
  },
  {
    id: 'mesh-nacre-celeste',
    className: 'grad-mesh-nacre-celeste',
    mode: 'light',
    labelFr: 'Nacre céleste',
    labelEn: 'Celestial Pearl',
    stops: ['#8EC5FC', '#C2B6F8', '#F9C5D1'],
    pairedId: 'mesh-obsidienne-stellaire',
    css: meshCss(135, '#B8DAFD', '#DCD5FB', '#FCDCE3', '#ECF5FE', '#FEF0F4'),
  },
];

/** 12 dégradés mesh dédiés au Mode Sombre (profonds, veloutés, nocturnes). */
export const DARK_GRADIENTS: CuratedGradient[] = [
  {
    id: 'mesh-canopee-doree',
    className: 'grad-mesh-canopee-doree',
    mode: 'dark',
    labelFr: 'Canopée dorée',
    labelEn: 'Golden Canopy',
    stops: ['#113035', '#5C8A58', '#D98B28'],
    pairedId: 'mesh-lagune-opaline',
    css: meshCss(135, '#13383E', '#2D4F33', '#7A4C14', '#091A1E', '#1C170B'),
  },
  {
    id: 'mesh-crepuscule-pourpre',
    className: 'grad-mesh-crepuscule-pourpre',
    mode: 'dark',
    labelFr: 'Crépuscule pourpre',
    labelEn: 'Crimson Dusk',
    stops: ['#3D156B', '#DF3562', '#FEB37A'],
    pairedId: 'mesh-aurore-corail',
    css: meshCss(135, '#3D156B', '#7D1D3B', '#7A4222', '#160729', '#260C18'),
  },
  {
    id: 'mesh-orchidee-royale',
    className: 'grad-mesh-orchidee-royale',
    mode: 'dark',
    labelFr: 'Orchidée nocturne',
    labelEn: 'Royal Orchid',
    stops: ['#560EA2', '#9B4BA6', '#E06C88'],
    pairedId: 'mesh-brume-irisee',
    css: meshCss(135, '#4A0D8C', '#63286E', '#752941', '#180530', '#240B22'),
  },
  {
    id: 'mesh-braises-minuit',
    className: 'grad-mesh-braises-minuit',
    mode: 'dark',
    labelFr: 'Braises de minuit',
    labelEn: 'Midnight Ember',
    stops: ['#383F75', '#E05A2B', '#B82218'],
    pairedId: 'mesh-sauge-miel',
    css: meshCss(140, '#2E3566', '#7A2E16', '#6E140E', '#0F1329', '#240B0A'),
  },
  {
    id: 'mesh-nuit-amethyste',
    className: 'grad-mesh-nuit-amethyste',
    mode: 'dark',
    labelFr: 'Nuit d’améthyste',
    labelEn: 'Amethyst Night',
    stops: ['#580C4A', '#B85285', '#5B3BB8'],
    pairedId: 'mesh-lin-ambre',
    css: meshCss(135, '#520B45', '#6B284B', '#382378', '#1E0419', '#120C2E'),
  },
  {
    id: 'mesh-saphir-celeste',
    className: 'grad-mesh-saphir-celeste',
    mode: 'dark',
    labelFr: 'Saphir céleste',
    labelEn: 'Celestial Sapphire',
    stops: ['#2A4DC1', '#467EC9', '#7B46B8'],
    pairedId: 'mesh-ciel-opalin',
    css: meshCss(135, '#223FA3', '#244A7A', '#4B2875', '#0A1438', '#170C2E'),
  },
  {
    id: 'mesh-velours-prune',
    className: 'grad-mesh-velours-prune',
    mode: 'dark',
    labelFr: 'Velours prune',
    labelEn: 'Plum Velvet',
    stops: ['#C94E73', '#8E3E7A', '#4E2885'],
    pairedId: 'mesh-rose-boreal',
    css: meshCss(135, '#6E2239', '#57224A', '#351A5E', '#210A15', '#130926'),
  },
  {
    id: 'mesh-aurore-polaire',
    className: 'grad-mesh-aurore-polaire',
    mode: 'dark',
    labelFr: 'Aurore polaire',
    labelEn: 'Polar Aurora',
    stops: ['#1F8AC0', '#1FA880', '#7B12AD'],
    pairedId: 'mesh-lagon-iris',
    css: meshCss(140, '#124D6E', '#115E48', '#4E0B6E', '#061726', '#190629'),
  },
  {
    id: 'mesh-ambre-byzance',
    className: 'grad-mesh-ambre-byzance',
    mode: 'dark',
    labelFr: 'Ambre & Byzance',
    labelEn: 'Byzantine Amber',
    stops: ['#D99626', '#C93E2E', '#7A188F'],
    pairedId: 'mesh-soleil-levant',
    css: meshCss(135, '#6E4910', '#732118', '#4F0F5E', '#1F1305', '#1C0624'),
  },
  {
    id: 'mesh-fjord-nocturne',
    className: 'grad-mesh-fjord-nocturne',
    mode: 'dark',
    labelFr: 'Fjord boréal',
    labelEn: 'Boreal Fjord',
    stops: ['#1E7883', '#3E6B78', '#C4523B'],
    pairedId: 'mesh-ecume-terracotta',
    css: meshCss(140, '#15545C', '#24414A', '#6E2B1E', '#071B21', '#210F0C'),
  },
  {
    id: 'mesh-abysse-emeraude',
    className: 'grad-mesh-abysse-emeraude',
    mode: 'dark',
    labelFr: 'Abysse émeraude',
    labelEn: 'Emerald Abyss',
    stops: ['#128066', '#564085', '#B01566'],
    pairedId: 'mesh-prisme-menthe',
    css: meshCss(135, '#0B5241', '#382957', '#690C3D', '#051A15', '#210615'),
  },
  {
    id: 'mesh-obsidienne-stellaire',
    className: 'grad-mesh-obsidienne-stellaire',
    mode: 'dark',
    labelFr: 'Obsidienne stellaire',
    labelEn: 'Stellar Obsidian',
    stops: ['#263B75', '#4D3085', '#1B6887'],
    pairedId: 'mesh-nacre-celeste',
    css: meshCss(135, '#1A2954', '#331F59', '#12465C', '#080D1C', '#081822'),
  },
];

/** Les 24 dégradés mesh (12 Clair + 12 Sombre) présentés dans Apparence. */
export const MESH_GRADIENTS: CuratedGradient[] = [
  ...LIGHT_GRADIENTS,
  ...DARK_GRADIENTS,
];

/** Recettes ColorBase historiques conservées pour rétrocompatibilité complète. */
export const COLORBASE_GRADIENTS: GradientMeta[] = [
  { id: 'colorbase-velvet-dawn', className: '', css: 'linear-gradient(135deg, #FF9A9E, #FECFEF, #F6D365)' },
  { id: 'colorbase-indigo-coast', className: '', css: 'linear-gradient(120deg, #0F2027, #203A43, #2C5364)' },
  { id: 'colorbase-moss-circuit', className: '', css: 'linear-gradient(160deg, #134E5E, #71B280)' },
  { id: 'colorbase-copper-dusk', className: '', css: 'linear-gradient(210deg, #B79891, #94716B)' },
  { id: 'colorbase-paper-zephyr', className: '', css: 'linear-gradient(180deg, #F5F7FA, #C3CFE2)' },
  { id: 'colorbase-midnight-reef', className: '', css: 'linear-gradient(150deg, #000000, #434343)' },
];

/** Registre complet résolu par `resolveTheme` (historiques + ColorBase + 24 Mesh Clair/Sombre). */
export const GRADIENTS: GradientMeta[] = [
  ...LEGACY_GRADIENTS,
  ...COLORBASE_GRADIENTS,
  ...MESH_GRADIENTS,
];

export function findCuratedGradient(
  id: string | null | undefined,
): CuratedGradient | null {
  if (!id) return null;
  return MESH_GRADIENTS.find((g) => g.id === id) ?? null;
}

export function gradientDisplayName(
  gradient: GradientMeta,
  language?: string,
): string {
  const curatedName = pickLocalizedName(GRADIENT_NAMES[gradient.id], language);
  if (curatedName) return curatedName;
  if ('labelFr' in gradient && 'labelEn' in gradient) {
    const curated = gradient as CuratedGradient;
    return language?.toLowerCase().startsWith('en')
      ? curated.labelEn
      : curated.labelFr;
  }
  return gradient.id.replace(/^colorbase-|^mesh-/, '').replace(/-/g, ' ');
}

/** Find the least neutral veil that keeps both primary and secondary text
 * readable across the gradient's interpolated sRGB stops. */
export function gradientSurfaceWash(css: string, dark: boolean): number {
  const surface = dark ? [23, 23, 23] : [255, 255, 255];
  const ink = dark ? [195, 195, 195] : [91, 74, 87];
  const stops = (css.match(/#[0-9a-fA-F]{6}\b/g) ?? []).map((hex) =>
    [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16)),
  );
  if (!stops.length) return 100;
  const samples: number[][] = [];
  for (let i = 0; i < stops.length - 1; i += 1) {
    for (let n = 0; n <= 10; n += 1)
      samples.push(
        stops[i].map((v, j) => v + ((stops[i + 1][j] - v) * n) / 10),
      );
  }
  if (stops.length === 1) samples.push(stops[0]);
  const luminance = (rgb: number[]) =>
    rgb.reduce((sum, channel, i) => {
      const c = channel / 255;
      return (
        sum +
        (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4) *
          [0.2126, 0.7152, 0.0722][i]
      );
    }, 0);
  const textLuminance = luminance(ink);
  for (let wash = 20; wash <= 100; wash += 1) {
    const safe = samples.every((rgb) => {
      const bg = luminance(
        rgb.map(
          (channel, i) => channel * (1 - wash / 100) + surface[i] * (wash / 100),
        ),
      );
      return (
        (Math.max(textLuminance, bg) + 0.05) /
          (Math.min(textLuminance, bg) + 0.05) >=
        5
      );
    });
    if (safe) return wash;
  }
  return 100;
}

/** Preserve each selected stop while allowing the blurred backdrop to show through. */
export function translucentGradient(css: string): string {
  return css.replace(
    /#[0-9a-fA-F]{6}\b/g,
    (color) =>
      `color-mix(in srgb, ${color} calc(var(--glass-alpha, .42) * 100%), transparent)`,
  );
}
