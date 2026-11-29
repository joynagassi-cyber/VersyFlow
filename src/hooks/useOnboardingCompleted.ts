import { useAuthStore } from '@/store/auth-store';
import { useSettingsStore } from '@/store/settings-store';
import { hasCompletedOnboarding } from '@/onboarding/completion';

/** Subscribe to settings so finishing setup immediately re-evaluates guards. */
export function useOnboardingCompleted(): boolean {
  const legacyCompleted = useSettingsStore((state) => state.onboardingCompleted);
  const accountId = useAuthStore((state) => state.user?.userId);
  return accountId ? hasCompletedOnboarding(accountId) : legacyCompleted;
}
