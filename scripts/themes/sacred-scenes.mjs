/**
 * Photographies professionnelles d'architecture sacrée & de lumière contemplative.
 *
 * Chaque scène provient d'une photographie haute résolution authentique (Unsplash,
 * licence libre, 3000 px+, zéro génération IA, zéro filigrane) déclinée en :
 *  - paysage 3:2 (1248 × 832) pour le bureau ;
 *  - portrait 2:3 (832 × 1248) pour le mobile ;
 *  - vignette 320 × 213 pour le sélecteur.
 */

export const SACRED_SCENES = [
  /* ---------------------- Architecture & Sanctuaires (8) ------------------- */
  {
    id: 'arc-cathedrale-lumiere',
    name: 'Nef de lumière',
    nameEn: 'Nave of Light',
    category: 'architecture-sacree',
    color: '#B7950B',
    sourcePhoto: 'site-unsplash-com-photos-cathedral-inter-2.jpg',
    motif:
      'faisceaux de lumière naturelle traversant les hautes fenêtres d’une basilique de pierre',
    scene:
      'authentic architectural photograph of natural sunbeams streaming diagonally through high arched clerestory windows inside a historic stone basilica',
  },
  {
    id: 'arc-sanctuaire-bois',
    name: 'Sanctuaire & Recueillement',
    nameEn: 'Quiet Sanctuary',
    category: 'architecture-sacree',
    color: '#8D6E63',
    sourcePhoto: 'site-unsplash-com-photos-cathedral-inter-1.jpg',
    motif: 'nef romane en pierre blonde et chœur baigné d’une douce lumière dorée',
    scene:
      'authentic architectural photograph of a serene Romanesque abbey nave in warm limestone leading toward sunlit apse lancet windows',
  },
  {
    id: 'arc-vitrail-grace',
    name: 'Rosace & Vitrail',
    nameEn: 'Rose Window & Stained Glass',
    category: 'architecture-sacree',
    color: '#7D3C98',
    sourcePhoto: 'site-unsplash-com-photos-stained-glass-w-1.jpg',
    motif: 'verrières gothiques aux éclats saphir, ambre et rubis dans la pierre sculptée',
    scene:
      'authentic architectural photograph of ornate Gothic stained-glass lancet windows glowing with jewel-toned sapphire, ruby, and amber daylight',
  },
  {
    id: 'arc-cloitre-olivier',
    name: 'Cloître & Arches',
    nameEn: 'Cloister & Arches',
    category: 'architecture-sacree',
    color: '#B9770E',
    sourcePhoto: 'site-unsplash-com-photos-monastery-clois-2.jpg',
    motif: 'colonnades de pierre dorée et jeux d’ombres paisibles sous les voûtes d’un cloître',
    scene:
      'authentic architectural photograph of a historic monastery cloister walkway with golden stone arches and calm afternoon shadows',
  },
  {
    id: 'arc-chapelle-colline',
    name: 'Voûte de lumière',
    nameEn: 'Hillside Chapel',
    category: 'architecture-sacree',
    color: '#7F8C8D',
    sourcePhoto: 'site-unsplash-com-photos-cathedral-inter-4.jpg',
    motif: 'rayon de soleil limpide franchissant une fenêtre ogivale sous une voûte gothique',
    scene:
      'authentic architectural photograph of a single clear beam of morning sunlight entering through a Gothic stone lancet window',
  },
  {
    id: 'arc-chapelle-cotiere',
    name: 'Chapelle sur la mer',
    nameEn: 'Chapel by the Sea',
    category: 'architecture-sacree',
    color: '#1F618D',
    sourcePhoto: 'site-unsplash-com-photos-mediterranean-c-2.jpg',
    motif: 'chapelle blanchie à la chaux au dôme bleu dominant la mer Égée au soleil couchant',
    scene:
      'authentic coastal photograph of a whitewashed blue-domed Cycladic chapel overlooking tranquil Aegean waters in warm evening light',
  },
  {
    id: 'arc-maison-paisible',
    name: 'Cloître sculpté',
    nameEn: 'Peaceful Dwelling',
    category: 'architecture-sacree',
    color: '#CA6F1E',
    sourcePhoto: 'site-unsplash-com-photos-monastery-clois-3.jpg',
    motif: 'dentelle de pierre blonde et galeries voûtées d’un monastère historique',
    scene:
      'authentic architectural photograph of finely carved golden limestone cloister galleries bathed in warm Mediterranean sunlight',
  },
  {
    id: 'arc-arche-jerusalem',
    name: 'Pierres de Jérusalem',
    nameEn: 'Stones of Jerusalem',
    category: 'architecture-sacree',
    color: '#A04000',
    sourcePhoto: 'site-unsplash-com-photos-jerusalem-old-c-1.jpg',
    motif: 'degrés et passages voûtés en pierre de Jérusalem dans la vieille ville',
    scene:
      'authentic street photograph of historic Jerusalem limestone steps rising beneath ancient vaulted stone arches',
  },

  /* ------------------------- Lumière & Méditation (6) ---------------------- */
  {
    id: 'lum-pages-aube',
    name: 'Pages dans la lumière',
    nameEn: 'Sunlit Pages',
    category: 'lumieres',
    color: '#B9770E',
    sourcePhoto: 'site-unsplash-com-photos-open-book-woode-2.jpg',
    motif: 'livre ouvert dont les pages effleurées d’or émergent d’une pénombre paisible',
    scene:
      'authentic still-life photograph of an open book with pages softly illuminated by warm golden window light against a quiet dark background',
  },
  {
    id: 'lum-veillee-parole',
    name: 'Veillée d’étude',
    nameEn: 'Candlelit Study',
    category: 'lumieres',
    color: '#A04000',
    sourcePhoto: 'site-unsplash-com-photos-open-book-woode-3.jpg',
    motif: 'pages ouvertes sur une table de bois près d’une flamme douce au crépuscule',
    scene:
      'authentic still-life photograph of an open book resting on a warm wooden desk beside soft candlelight',
  },
  {
    id: 'lum-olivier-or',
    name: 'Olivier au couchant',
    nameEn: 'Golden Hour Olive Tree',
    category: 'lumieres',
    color: '#9A7D0A',
    sourcePhoto: 'site-unsplash-com-photos-ancient-olive-t-2.jpg',
    motif: 'silhouette d’olivier centenaire traversée par l’or du soleil couchant',
    scene:
      'authentic landscape photograph of an ancient Mediterranean olive tree silhouetted against warm golden sunset light',
  },
  {
    id: 'lum-feuillage-soleil',
    name: 'Clarté dans les rameaux',
    nameEn: 'Sunlit Olive Branches',
    category: 'lumieres',
    color: '#1E8449',
    sourcePhoto: 'site-unsplash-com-photos-ancient-olive-t-5.jpg',
    motif: 'feuillage vert tendre traversé par la clarté limpide du matin',
    scene:
      'authentic botanical photograph of crisp morning sunlight filtering gently through layered green leaves',
  },
  {
    id: 'lum-voute-pierre',
    name: 'Voûte dorée',
    nameEn: 'Golden Stone Vault',
    category: 'lumieres',
    color: '#B7950B',
    sourcePhoto: 'site-unsplash-com-photos-cathedral-inter-5.jpg',
    motif: 'nervures gothiques en pierre claire illuminées par le soleil du soir',
    scene:
      'authentic architectural photograph of ornate vaulted Gothic ceilings and warm stone walls framed through a dark stone arch',
  },
  {
    id: 'lum-ciel-etoile',
    name: 'Voûte étoilée',
    nameEn: 'Starry Heavens',
    category: 'lumieres',
    color: '#1B4F72',
    sourcePhoto: 'site-unsplash-com-photos-starry-night-mi-1.jpg',
    motif: 'Voie lactée scintillante au-dessus de la silhouette silencieuse des montagnes',
    scene:
      'authentic astrophotography of the Milky Way galaxy arching over calm mountain silhouettes under a clear night sky',
  },
];

export const SACRED_SIZES = {
  landscape: { width: 1248, height: 832 },
  portrait: { width: 832, height: 1248 },
  thumb: { width: 320, height: 213 },
};

export function buildSacredPrompt(scene, format) {
  const framing =
    format === 'landscape'
      ? 'horizontal 3:2 wide editorial framing (1248x832), balanced calm negative space'
      : 'vertical 2:3 mobile portrait framing (832x1248), serene upper sky/vault and calm lower third for readable glass cards';
  return [
    `Authentic high-resolution photograph: ${scene.scene}.`,
    `Framing: ${framing}.`,
    'Real optical photography, natural daylight, zero AI artifacts, no text, no logo, no watermark, no identifiable face in focus.',
  ].join(' ');
}
