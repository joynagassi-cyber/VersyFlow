import { DuoIcon } from '@/components/ui/DuoIcon';
import { PaletteIcon } from '@/components/ui/solar-icons';

/** One consistent symbol for appearance — no overlapping decorative glyphs. */
export function ThemeAppearanceIcon() {
  return <DuoIcon icon={PaletteIcon} size={20} className="shrink-0" />;
}
