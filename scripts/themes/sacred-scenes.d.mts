export interface SacredScene {
  id: string;
  name: string;
  nameEn: string;
  category: 'architecture-sacree' | 'lumieres';
  color: string;
  sourcePhoto: string;
  motif: string;
  scene: string;
}

export const SACRED_SCENES: SacredScene[];
export const SACRED_SIZES: {
  landscape: { width: number; height: number };
  portrait: { width: number; height: number };
  thumb: { width: number; height: number };
};
export function buildSacredPrompt(
  scene: SacredScene,
  format: 'landscape' | 'portrait',
): string;
