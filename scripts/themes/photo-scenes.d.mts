export interface PhotoScene {
  id: string;
  name: string;
  nameEn: string;
  category: 'photos-nature' | 'chemins';
  color: string;
  sourcePhoto: string;
  motif: string;
  scene: string;
}

export const PHOTO_SCENES: PhotoScene[];
export const PHOTO_SIZES: {
  landscape: { width: number; height: number };
  portrait: { width: number; height: number };
  thumb: { width: number; height: number | null };
};
export function buildPrompt(
  scene: PhotoScene,
  format: 'landscape' | 'portrait',
): string;
