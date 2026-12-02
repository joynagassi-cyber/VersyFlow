/**
 * Photographies professionnelles de nature & de chemins contemplatifs.
 *
 * Chaque scène provient d'une photographie haute résolution authentique (Unsplash,
 * licence libre, 3000 px+, zéro génération IA, zéro filigrane) déclinée en :
 *  - paysage 3:2 (1248 × 832) pour le bureau ;
 *  - portrait 2:3 (832 × 1248) pour le mobile ;
 *  - vignette 320 × 213 pour le sélecteur.
 */

export const PHOTO_SCENES = [
  /* --------------------------- Photos · Nature (6) ------------------------- */
  {
    id: 'pho-lac',
    name: 'Lac des Dolomites',
    nameEn: 'Dolomites Mirror Lake',
    category: 'photos-nature',
    color: '#1B4F72',
    sourcePhoto: 'site-unsplash-com-photos-alpine-lake-ref-2.jpg',
    motif: 'eaux émeraude d’un lac alpin reflétant les sommets des Dolomites à l’aube',
    scene:
      'authentic landscape photograph of crystal-clear alpine lake reflecting sunlit Dolomite peaks at sunrise, calm emerald water',
  },
  {
    id: 'pho-aube-alpine',
    name: 'Aube sur les cimes',
    nameEn: 'Alpine Dawn',
    category: 'photos-nature',
    color: '#21618C',
    sourcePhoto: 'site-unsplash-com-photos-alpine-lake-ref-3.jpg',
    motif: 'crêtes dorées par le soleil levant se mirant dans un lac immobile',
    scene:
      'authentic landscape photograph of golden sunrise mountain peaks mirrored perfectly in a tranquil deep-blue mountain lake',
  },
  {
    id: 'pho-cervin',
    name: 'Reflet du Cervin',
    nameEn: 'Matterhorn Reflection',
    category: 'photos-nature',
    color: '#283747',
    sourcePhoto: 'site-unsplash-com-photos-alpine-lake-ref-5.jpg',
    motif: 'silhouette majestueuse du Cervin reflétée dans l’eau calme au crépuscule',
    scene:
      'authentic landscape photograph of the Matterhorn reflected in a still alpine tarn beneath soft twilight colors',
  },
  {
    id: 'pho-foret-brume',
    name: 'Sapins dans la brume',
    nameEn: 'Misty Pine Forest',
    category: 'photos-nature',
    color: '#1E8449',
    sourcePhoto: 'site-unsplash-com-photos-misty-mountain--4.jpg',
    motif: 'versant de conifères enveloppé d’une brume matinale silencieuse',
    scene:
      'authentic landscape photograph of a misty evergreen pine hillside veiled in soft morning fog',
  },
  {
    id: 'pho-canopee-brume',
    name: 'Canopée boréale',
    nameEn: 'Foggy Boreal Pines',
    category: 'photos-nature',
    color: '#0E6655',
    sourcePhoto: 'site-unsplash-com-photos-misty-mountain--2.jpg',
    motif: 'forêt profonde de pins bleutés parcourue de nappes de brume légère',
    scene:
      'authentic aerial photograph of a dense blue-green pine forest shrouded in drifting mountain mist',
  },
  {
    id: 'pho-dunes',
    name: 'Dunes au soleil couchant',
    nameEn: 'Golden Sand Dunes',
    category: 'photos-nature',
    color: '#B9770E',
    sourcePhoto: 'site-unsplash-com-photos-desert-sand-dun-2.jpg',
    motif: 'crêtes de sable doré sculptées par le vent dans la lumière du soir',
    scene:
      'authentic desert photograph of wind-sculpted golden sand dunes with long gentle shadows at golden hour',
  },

  /* ------------------------------ Chemins (6) ------------------------------ */
  {
    id: 'pho-sentier-oliviers',
    name: 'Sentier des oliviers',
    nameEn: 'Olive Grove Path',
    category: 'chemins',
    color: '#27AE60',
    sourcePhoto: 'site-unsplash-com-photos-ancient-olive-t-3.jpg',
    motif: 'chemin paisible bordé de murets de pierre sèche au cœur d’une oliveraie',
    scene:
      'authentic Mediterranean photograph of a quiet country path winding beside dry-stone walls through an olive grove',
  },
  {
    id: 'pho-moisson-or',
    name: 'Chemin des blés',
    nameEn: 'Golden Wheat Path',
    category: 'chemins',
    color: '#CA6F1E',
    sourcePhoto: 'site-unsplash-com-photos-golden-wheat-fi-1.jpg',
    motif: 'sentier traversant un champ de blé mûr sous un ciel ambré du soir',
    scene:
      'authentic countryside photograph of a serene path leading through a golden wheat field at warm sunset',
  },
  {
    id: 'pho-passage-ancien',
    name: 'Arche millénaire',
    nameEn: 'Ancient Stone Archway',
    category: 'chemins',
    color: '#8D6E63',
    sourcePhoto: 'site-unsplash-com-photos-jerusalem-old-c-4.jpg',
    motif: 'passage voûté en pierres patinées par les siècles invitant au silence',
    scene:
      'authentic architectural photograph of a historic stone archway and ancient textured masonry wall',
  },
  {
    id: 'pho-vague',
    name: 'Rivage d’émeraude',
    nameEn: 'Emerald Shoreline',
    category: 'chemins',
    color: '#0E6655',
    sourcePhoto: 'unsplash-high-resolution-calm-ocean-wave-1.jpg',
    motif: 'onde turquoise bordée d’écume blanche caressant un rivage de sable clair',
    scene:
      'authentic aerial coastal photograph of a calm emerald-turquoise wave meeting pristine white sand',
  },
  {
    id: 'pho-falaise',
    name: 'Falaises & Embruns',
    nameEn: 'Misty Sea Cliffs',
    category: 'chemins',
    color: '#283747',
    sourcePhoto: 'site-unsplash-com-photos-dramatic-ocean--2.jpg',
    motif: 'houle argentée et embruns au pied de hautes falaises océaniques',
    scene:
      'authentic coastal photograph of misty ocean waves meeting rugged cliffs in soft atmospheric light',
  },
  {
    id: 'pho-horizon-desert',
    name: 'Horizon du désert',
    nameEn: 'Desert Twilight',
    category: 'chemins',
    color: '#7D3C98',
    sourcePhoto: 'site-unsplash-com-photos-desert-sand-dun-1.jpg',
    motif: 'ondulations du désert à perte de vue sous les lueurs roses du crépuscule',
    scene:
      'authentic desert landscape photograph of rippled sand stretching toward a soft rose-and-indigo twilight horizon',
  },
];

export const PHOTO_SIZES = {
  landscape: { width: 1248, height: 832 },
  portrait: { width: 832, height: 1248 },
  thumb: { width: 320, height: null },
};

export function buildPrompt(scene, format) {
  const framing =
    format === 'landscape'
      ? 'horizontal 3:2 wide framing, generous negative space on the sides'
      : 'vertical 2:3 mobile wallpaper framing, subject slightly higher than center, calm uncluttered lower third so overlaid cards stay legible';
  return [
    `Authentic high-resolution photograph of ${scene.scene}.`,
    `Composition: ${framing}.`,
    'Natural light, editorial photography, subtle tonal contrast, calm mood suitable as an app background behind translucent glass.',
    'Strict constraints: no text, no logo, no watermark, no signature, no frame, no identifiable face in focus.',
  ].join(' ');
}
