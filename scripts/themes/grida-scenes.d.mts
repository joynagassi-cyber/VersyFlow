export interface GridaScene {
  id: string;
  name: string;
  category: 'grida-studio' | 'grida-matieres';
  color: string;
  repoPath: string;
  motif: string;
}

export declare const GRIDA_SCENES: GridaScene[];
export declare const GRIDA_SIZES: {
  landscape: { width: number; height: number };
  portrait: { width: number; height: number };
  thumb: { width: number; height: number };
};
