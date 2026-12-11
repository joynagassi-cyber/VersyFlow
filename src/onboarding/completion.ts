/** Durable, account-scoped completion, independent of preference resets. */
import { useSettingsStore, settingsStorePersist } from '@/store/settings-store';

const PREFIX = 'versyflow:onboarding:completed:v2:';
export function hasCompletedOnboarding(accountId: string | null | undefined): boolean {
  if (!accountId) return false;
  try {
    const value: unknown = JSON.parse(localStorage.getItem(PREFIX + accountId) || 'null');
    return (
      !!value &&
      typeof value === 'object' &&
      'accountId' in value &&
      value.accountId === accountId &&
      'version' in value &&
      value.version === 2
    );
  } catch {
    return false;
  }
}

export function rememberOnboardingCompletion(accountId: string): void {
  if (!accountId) throw new Error('An account is required');
  localStorage.setItem(PREFIX + accountId, JSON.stringify({ version: 2, accountId }));
}

/** A successful returning login never replays setup. Signup calls no such action. */
export async function completeOnboardingForAccount(accountId: string): Promise<void> {
  // The account marker is authoritative even if an unrelated preference write fails.
  rememberOnboardingCompletion(accountId);
  useSettingsStore.setState({ onboardingCompleted: true });
  await settingsStorePersist.save();
}

/** Migrate the legacy flag only against the identity present at boot. */
export function restoreOnboardingCompletion(accountId: string | null | undefined): void {
  if (!accountId) return;
  if (useSettingsStore.getState().onboardingCompleted) rememberOnboardingCompletion(accountId);
  else if (hasCompletedOnboarding(accountId))
    useSettingsStore.setState({ onboardingCompleted: true });
}
