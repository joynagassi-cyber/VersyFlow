/**
 * Haptique sémantique (Dossier Premium §7 / D12).
 *
 * Un module unique d'événements sémantiques (`tap`, `selection`, `success`,
 * `warning`) qui choisit la bonne implémentation :
 *  - Capacitor natif (iOS / Android) via `@capacitor/haptics` ;
 *  - Vibration Web (`navigator.vibrate`) sur Chromium Android après geste utilisateur ;
 *  - Silence propre ailleurs (Safari/WebKit iOS, bureau, Firefox), sans jamais lever d'exception.
 *
 * Règle absolue : aucune information n'est portée par l'haptique seule, et le
 * réglage utilisateur (`hapticsEnabled` dans `appearance-store`) coupe tout retour.
 */
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { useAppearanceStore } from '@/store/appearance-store';

export type HapticSemanticEvent = 'tap' | 'selection' | 'success' | 'warning';

const WEB_PATTERNS: Record<HapticSemanticEvent, number | number[]> = {
  tap: 8,
  selection: 5,
  success: [10, 36, 14],
  warning: [14, 28, 14],
};

function canUseWebVibrate(): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return false;
  }
  const activation = (navigator as Navigator & { userActivation?: { hasBeenActive?: boolean } })
    .userActivation;
  if (activation && activation.hasBeenActive === false) {
    return false;
  }
  return true;
}

export async function triggerHaptic(event: HapticSemanticEvent): Promise<void> {
  try {
    const state = useAppearanceStore.getState();
    if (!state.hapticsEnabled) return;

    if (Capacitor.isNativePlatform()) {
      switch (event) {
        case 'tap':
          await Haptics.impact({ style: ImpactStyle.Light });
          return;
        case 'selection':
          await Haptics.selectionChanged();
          return;
        case 'success':
          await Haptics.notification({ type: NotificationType.Success });
          return;
        case 'warning':
          await Haptics.notification({ type: NotificationType.Warning });
          return;
      }
    }

    if (canUseWebVibrate()) {
      navigator.vibrate(WEB_PATTERNS[event]);
    }
  } catch {
    /* Appareil sans moteur haptique ou permission absente : no-op silencieux. */
  }
}

export const hapticTap = () => void triggerHaptic('tap');
export const hapticSelection = () => void triggerHaptic('selection');
export const hapticSuccess = () => void triggerHaptic('success');
export const hapticWarning = () => void triggerHaptic('warning');
