/**
 * GÉNÉRÉ — ne pas éditer à la main.
 *
 * Écrit par `node scripts/themes/import-photo-themes.mjs` à partir des
 * fichiers réellement présents dans `public/themes/photos-*`.
 *
 * Tant que le lot de 40 images n'est pas livré, cette liste est vide : le
 * sélecteur de thèmes n'affiche aucune catégorie photo et aucune vignette
 * cassée. Dès que les fichiers existent, relancer le script publie la
 * catégorie sans toucher au reste du catalogue.
 */

import type { PhotoThemeEntry } from './photo-themes-types';

export const PHOTO_THEMES: PhotoThemeEntry[] = [
  {
    id: 'pho-lac',
    name: "Lac des Dolomites",
    category: 'photos-nature',
    color: '#1B4F72',
    motif: "eaux émeraude d’un lac alpin reflétant les sommets des Dolomites à l’aube",
    ext: 'webp',
    importedAt: '2026-11-30T07:41:22.625Z',
  },
  {
    id: 'pho-aube-alpine',
    name: "Aube sur les cimes",
    category: 'photos-nature',
    color: '#21618C',
    motif: "crêtes dorées par le soleil levant se mirant dans un lac immobile",
    ext: 'webp',
    importedAt: '2026-11-30T07:41:22.625Z',
  },
  {
    id: 'pho-cervin',
    name: "Reflet du Cervin",
    category: 'photos-nature',
    color: '#283747',
    motif: "silhouette majestueuse du Cervin reflétée dans l’eau calme au crépuscule",
    ext: 'webp',
    importedAt: '2026-11-30T07:41:22.625Z',
  },
  {
    id: 'pho-foret-brume',
    name: "Sapins dans la brume",
    category: 'photos-nature',
    color: '#1E8449',
    motif: "versant de conifères enveloppé d’une brume matinale silencieuse",
    ext: 'webp',
    importedAt: '2026-11-30T07:41:22.625Z',
  },
  {
    id: 'pho-canopee-brume',
    name: "Canopée boréale",
    category: 'photos-nature',
    color: '#0E6655',
    motif: "forêt profonde de pins bleutés parcourue de nappes de brume légère",
    ext: 'webp',
    importedAt: '2026-11-30T07:41:22.625Z',
  },
  {
    id: 'pho-dunes',
    name: "Dunes au soleil couchant",
    category: 'photos-nature',
    color: '#B9770E',
    motif: "crêtes de sable doré sculptées par le vent dans la lumière du soir",
    ext: 'webp',
    importedAt: '2026-11-30T07:41:22.625Z',
  },
  {
    id: 'pho-sentier-oliviers',
    name: "Sentier des oliviers",
    category: 'chemins',
    color: '#27AE60',
    motif: "chemin paisible bordé de murets de pierre sèche au cœur d’une oliveraie",
    ext: 'webp',
    importedAt: '2026-11-30T07:41:22.625Z',
  },
  {
    id: 'pho-moisson-or',
    name: "Chemin des blés",
    category: 'chemins',
    color: '#CA6F1E',
    motif: "sentier traversant un champ de blé mûr sous un ciel ambré du soir",
    ext: 'webp',
    importedAt: '2026-11-30T07:41:22.625Z',
  },
  {
    id: 'pho-passage-ancien',
    name: "Arche millénaire",
    category: 'chemins',
    color: '#8D6E63',
    motif: "passage voûté en pierres patinées par les siècles invitant au silence",
    ext: 'webp',
    importedAt: '2026-11-30T07:41:22.625Z',
  },
  {
    id: 'pho-vague',
    name: "Rivage d’émeraude",
    category: 'chemins',
    color: '#0E6655',
    motif: "onde turquoise bordée d’écume blanche caressant un rivage de sable clair",
    ext: 'webp',
    importedAt: '2026-11-30T07:41:22.625Z',
  },
  {
    id: 'pho-falaise',
    name: "Falaises & Embruns",
    category: 'chemins',
    color: '#283747',
    motif: "houle argentée et embruns au pied de hautes falaises océaniques",
    ext: 'webp',
    importedAt: '2026-11-30T07:41:22.625Z',
  },
  {
    id: 'pho-horizon-desert',
    name: "Horizon du désert",
    category: 'chemins',
    color: '#7D3C98',
    motif: "ondulations du désert à perte de vue sous les lueurs roses du crépuscule",
    ext: 'webp',
    importedAt: '2026-11-30T07:41:22.625Z',
  },
];
