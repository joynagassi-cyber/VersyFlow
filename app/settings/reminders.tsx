import { goBackSafely } from '@/lib/navigation';
/**
 * Settings — Intelligent Reminder & Spaced Accompaniment Configuration Screen
 *
 * Combines user-chosen daytime anchors with VersyFlow's humane, FSRS-aware
 * adaptive accompaniment (`J+1 → J+2 → J+4 → J+7 → J+12` spaced follow-ups
 * when days are missed, automatic same-day silence once practice is complete,
 * and 21:00–07:30 sleep protection).
 */

import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  ArrowLeft01Icon as ArrowLeft,
  BellIcon as Bell,
  BellRingIcon as BellRing,
  Clock01Icon as Clock,
  CheckIcon as Check,
  RefreshIcon as RefreshCw,
  SparklesIcon as Sparkles,
} from '@/components/ui/solar-icons';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { useAppearanceStore } from '@/store/appearance-store';
import {
  loadAdaptiveReminderSettings,
  notificationService,
} from '@/services/notification-service';
import type {
  AccompanimentSnapshot,
  ReminderCadence,
} from '@/domains/notifications/adaptive-reminder-engine';
import { getMemorizationModeCopy } from '@/domains/memorization/ui-copy';
import { WeeklyReminderPlanner } from '@/components/reminders/WeeklyReminderPlanner';
import {
  applyWeeklyPlan,
  loadWeeklyPlan,
  loadWeeklyPlanCapacityState,
  type WeeklyPlanApplyOutcome,
  type WeeklyPlanCapacityReport,
} from '@/services/weekly-reminder-plan';
import { isNativePlatform } from '@/lib/platform';
import { isMockMode } from '@/dev/mode';

const FREQUENCIES = [1, 2, 3];

export default function SettingsRemindersScreen() {
  const { t, i18n } = useTranslation();
  const lang = i18n?.resolvedLanguage || i18n?.language || 'fr';
  const copy = useMemo(() => getMemorizationModeCopy(lang), [lang]);
  const navigate = useNavigate();

  const reminderFrequency = useAppearanceStore((s) => s.reminderFrequency);
  const reminderEnabled = useAppearanceStore((s) => s.reminderEnabled);
  const reminderTime = useAppearanceStore((s) => s.reminderTime);
  const setReminderFrequency = useAppearanceStore((s) => s.setReminderFrequency);
  const toggleReminders = useAppearanceStore((s) => s.toggleReminders);
  const setReminderTime = useAppearanceStore((s) => s.setReminderTime);

  const [cadence, setCadence] = useState<ReminderCadence>(
    () => loadAdaptiveReminderSettings().cadence ?? 'adaptive',
  );
  const [pushStatus, setPushStatus] = useState<
    'idle' | 'scheduled' | 'degraded' | 'web' | 'demo' | 'error'
  >('idle');
  const [snapshot, setSnapshot] = useState<AccompanimentSnapshot | null>(null);
  const [weeklyCapacity, setWeeklyCapacity] = useState<WeeklyPlanCapacityReport | null>(
    () => loadWeeklyPlanCapacityState()?.capacity ?? null,
  );
  const [previewToast, setPreviewToast] = useState<{
    channel: 'native' | 'web' | 'in-app';
    title: string;
    body: string;
  } | null>(null);

  const safeFreq: 1 | 2 | 3 = reminderFrequency >= 3 ? 3 : reminderFrequency === 2 ? 2 : 1;

  useEffect(() => {
    let cancelled = false;
    void notificationService
      .syncIntelligentSchedule({
        settings: {
          enabled: reminderEnabled,
          frequency: safeFreq,
          time: reminderTime,
          cadence,
        },
        locale: lang,
      })
      .then((snap) => {
        if (!cancelled) {
          setSnapshot(snap);
          setWeeklyCapacity(loadWeeklyPlanCapacityState()?.capacity ?? null);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [reminderEnabled, safeFreq, reminderTime, cadence, lang]);

  const schedulePush = async () => {
    try {
      const initialEnabled = useAppearanceStore.getState().reminderEnabled;
      if (!initialEnabled) {
        setPushStatus('idle');
        return;
      }
      if (isNativePlatform() && !isMockMode()) {
        if (!(await notificationService.ensurePermissions(initialEnabled))) {
          throw new Error('permission-denied');
        }
      } else if (!isNativePlatform() && !isMockMode()) {
        await notificationService.ensurePermissions(true);
      }
      if (!useAppearanceStore.getState().reminderEnabled) {
        setPushStatus('idle');
        return;
      }
      const nextSnap = await notificationService.syncIntelligentSchedule({
        settings: {
          enabled: true,
          frequency: safeFreq,
          time: reminderTime,
          cadence,
        },
        locale: lang,
      });
      if (!useAppearanceStore.getState().reminderEnabled) {
        setPushStatus('idle');
        return;
      }
      const weeklyPlan = loadWeeklyPlan();
      let weeklyOutcome: WeeklyPlanApplyOutcome | null = null;
      if (weeklyPlan.review.enabled || weeklyPlan.memorization.enabled) {
        weeklyOutcome = await applyWeeklyPlan(
          weeklyPlan,
          {
            review: t('weeklyReminders.reviewBody', 'Prenez un moment pour réviser les versets que vous apprenez.'),
            memorization: t('weeklyReminders.memorizationBody', 'Prenez un moment pour mémoriser un passage biblique.'),
          },
          {
            globalEnabled: useAppearanceStore.getState().reminderEnabled,
            completedToday: nextSnap.completedToday,
          },
        );
      }
      const latestCapacityState = loadWeeklyPlanCapacityState();
      if (
        !useAppearanceStore.getState().reminderEnabled ||
        latestCapacityState?.globallyEnabled === false
      ) {
        setPushStatus('idle');
        return;
      }
      const latestWeeklyCap = latestCapacityState?.capacity ?? null;
      setWeeklyCapacity(latestWeeklyCap);
      setSnapshot(nextSnap);
      const isDegraded =
        Boolean(nextSnap.capacityDiagnostics?.degraded) ||
        (weeklyOutcome !== null &&
          weeklyOutcome !== 'native' &&
          weeklyOutcome !== 'web' &&
          weeklyOutcome !== 'demo');
      setPushStatus(
        isMockMode()
          ? 'demo'
          : isNativePlatform()
            ? isDegraded
              ? 'degraded'
              : 'scheduled'
            : 'web',
      );
    } catch {
      setPushStatus('error');
    }
  };

  const cancelPush = async () => {
    await notificationService.cancelAll();
    if (useAppearanceStore.getState().reminderEnabled) {
      return;
    }
    const nextSnap = await notificationService.syncIntelligentSchedule({
      settings: { enabled: false },
      locale: lang,
    });
    if (useAppearanceStore.getState().reminderEnabled) {
      return;
    }
    setSnapshot(nextSnap);
    setPushStatus('idle');
  };

  const handleTestGentleReminder = async () => {
    const res = await notificationService.sendGentleTestNotification(lang);
    setPreviewToast({
      channel: res.deliveredChannel,
      title: res.title,
      body: res.body,
    });
  };

  const formattedNextReminder = useMemo(() => {
    if (!snapshot?.nextReminderAt || !reminderEnabled) return null;
    try {
      return new Intl.DateTimeFormat(lang, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(snapshot.nextReminderAt);
    } catch {
      return snapshot.nextReminderAt.toLocaleString();
    }
  }, [snapshot?.nextReminderAt, reminderEnabled, lang]);

  return (
    <div className="screen-column-narrow reminders-page flex h-full flex-col overflow-y-auto p-6 pb-24">
      <header className="mb-6 flex items-center gap-3">
        <button
          type="button"
          onClick={() => goBackSafely(navigate, '/tabs/settings')}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-surface shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          aria-label={t('common.back')}
        >
          <DuoIcon icon={ArrowLeft} size={20} className="directional text-text-secondary" />
        </button>
        <h1 className="page-title">{t('settings.reminders', 'Rappels')}</h1>
      </header>

      {isMockMode() ? (
        <p role="note" className="mb-5 rounded-2xl border border-border bg-surface-tint px-4 py-3 text-xs text-text-secondary">
          {t('settings.remindersDemoNote', 'Mode démo : les rappels sont enregistrés sur cet appareil uniquement, aucune notification n’est réellement programmée.')}
        </p>
      ) : null}

      <div className="flex flex-1 flex-col gap-6">
        <button
          onClick={() => {
            if (reminderEnabled) void cancelPush();
            toggleReminders();
          }}
          aria-pressed={reminderEnabled}
          className={cn(
            'flex items-center gap-4 rounded-2xl border-2 p-4 text-start transition-colors',
            reminderEnabled
              ? 'border-primary bg-surface-tint'
              : 'border-transparent bg-surface shadow-sm',
          )}
        >
          <div
            className={cn(
              'flex h-12 w-12 shrink-0 items-center justify-center rounded-full',
              reminderEnabled ? 'bg-primary text-on-primary' : 'bg-surface-tint text-primary',
            )}
          >
            {reminderEnabled ? <DuoIcon icon={BellRing} size={24} /> : <DuoIcon icon={Bell} size={24} />}
          </div>
          <div className="flex-1">
            <p className="text-base font-semibold text-text-primary">
              {t('onboarding.reminderEnabled')}
            </p>
            <p className="mt-1 text-sm text-text-secondary">
              {reminderEnabled ? t('common.on') : t('common.off')}
            </p>
          </div>

          <div
            className={cn(
              'flex h-6 w-6 items-center justify-center rounded-full border-2',
              reminderEnabled ? 'border-primary bg-primary' : 'border-text-muted',
            )}
          >
            {reminderEnabled && <DuoIcon icon={Check} size={16} className="text-on-primary" />}
          </div>
        </button>

        {/* Intelligent & Spaced Accompaniment Status Card */}
        <section className="space-y-3 rounded-2xl border border-border bg-surface p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <DuoIcon icon={Sparkles} size={20} className="text-primary" />
              <h2 className="text-sm font-bold text-text-primary">
                {copy.adaptiveSectionTitle}
              </h2>
            </div>
            {snapshot && (
              <span className="rounded-full bg-surface-tint px-3 py-1 text-xs font-semibold text-primary">
                {snapshot.stageBadge}
              </span>
            )}
          </div>
          <p className="text-xs leading-relaxed text-text-secondary">
            {copy.adaptiveSectionSubtitle}
          </p>

          {snapshot && (
            <div className="rounded-xl bg-surface-tint p-3">
              <p className="text-sm font-semibold text-text-primary">{snapshot.headline}</p>
              <p className="mt-1 text-xs leading-relaxed text-text-secondary">{snapshot.body}</p>
              <p className="mt-2 text-xs text-text-muted">{snapshot.reassurance}</p>
              <p className="mt-2 border-t border-border pt-2 text-xs font-medium text-text-secondary">
                {reminderEnabled && formattedNextReminder
                  ? `${isNativePlatform() ? copy.adaptiveNextLabel : copy.adaptiveNextWebLabel} : ${formattedNextReminder}`
                  : copy.adaptivePausedLabel}
              </p>
            </div>
          )}

          <p className="text-xs text-text-muted">{copy.adaptiveQuietHoursNote}</p>
          {reminderEnabled && snapshot?.capacityDiagnostics?.degraded && (
            <p
              role="alert"
              className="rounded-xl border border-border bg-surface-tint px-3 py-2 text-xs font-medium leading-relaxed text-text-primary"
            >
              {snapshot.capacityDiagnostics.status === 'horizon-reduced'
                ? copy.weeklyCapacityHorizonReduced(
                    snapshot.capacityDiagnostics.minDeferredHorizonWeeks ?? 1,
                  )
                : copy.adaptiveCapacityWarning(
                    snapshot.capacityDiagnostics.scheduledAdaptiveCount +
                      snapshot.capacityDiagnostics.scheduledWeeklySlots,
                    snapshot.capacityDiagnostics.requestedAdaptiveCount +
                      snapshot.capacityDiagnostics.requestedWeeklySlots,
                  )}
            </p>
          )}
          {!isNativePlatform() && (
            <p role="note" className="rounded-xl border border-border bg-surface-tint px-3 py-2 text-xs leading-relaxed text-text-secondary">
              {copy.adaptiveWebLimitationNote}
            </p>
          )}

          <Button
            variant="secondary"
            className="min-h-11 w-full"
            onClick={() => void handleTestGentleReminder()}
          >
            <DuoIcon icon={BellRing} size={16} />
            {copy.adaptiveTestCta}
          </Button>

          {previewToast && (
            <div role="status" className="rounded-xl border border-primary/30 bg-surface-tint p-3">
              <p className="text-xs font-semibold text-primary">
                {previewToast.channel === 'native'
                  ? copy.adaptiveTestSentNative
                  : previewToast.channel === 'web'
                    ? copy.adaptiveTestSentWeb
                    : copy.adaptiveTestSentPreview}
              </p>
              <p className="mt-1 text-xs font-bold text-text-primary">{previewToast.title}</p>
              <p className="mt-0.5 text-xs text-text-secondary">{previewToast.body}</p>
            </div>
          )}
        </section>

        {!reminderEnabled && (
          <p className="mt-2 text-sm text-text-muted" id="reminder-off-hint">
            {t(
              'settings.remindersOffHint',
              'Activez le rappel ci-dessus pour régler la fréquence et l’heure.',
            )}
          </p>
        )}
        <div
          className={cn(!reminderEnabled && 'opacity-40')}
          aria-describedby={!reminderEnabled ? 'reminder-off-hint' : undefined}
        >
          <div className="mb-3 flex items-center gap-2">
            <DuoIcon icon={Bell} size={20} className="text-primary" />
            <span className="text-base font-semibold text-text-primary">
              {copy.cadenceLabel}
            </span>
          </div>
          <div className="mb-5 flex flex-wrap gap-2">
            {(['adaptive', 'weekly'] as const).map((mode) => {
              const selected = cadence === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  disabled={!reminderEnabled}
                  aria-pressed={selected}
                  onClick={() => {
                    setCadence(mode);
                    setPushStatus('idle');
                  }}
                  className={cn(
                    'flex h-11 items-center justify-center rounded-2xl border-2 px-4 text-sm font-semibold transition-colors disabled:opacity-40',
                    selected
                      ? 'border-primary bg-surface-tint text-primary'
                      : 'border-transparent bg-surface text-text-secondary shadow-sm',
                  )}
                >
                  {mode === 'adaptive' ? copy.cadenceAdaptiveLabel : copy.cadenceWeeklyLabel}
                  {selected && <DuoIcon icon={Check} className="ms-1.5" size={16} />}
                </button>
              );
            })}
          </div>

          <div className="mb-3 flex items-center gap-2">
            <DuoIcon icon={Bell} size={20} className="text-primary" />
            <span className="text-base font-semibold text-text-primary">
              {t('onboarding.reminderFrequency')}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {FREQUENCIES.map((f) => {
              const selected = safeFreq === f;
              return (
                <button
                  key={f}
                  disabled={!reminderEnabled}
                  onClick={() => {
                    setReminderFrequency(f);
                    setPushStatus('idle');
                  }}
                  className={cn(
                    'flex h-14 min-w-14 items-center justify-center rounded-2xl border-2 px-4 text-lg font-semibold transition-colors disabled:opacity-40',
                    selected
                      ? 'border-primary bg-surface-tint text-primary'
                      : 'border-transparent bg-surface text-text-secondary shadow-sm',
                  )}
                >
                  {f}
                  {selected && <DuoIcon icon={Check} className="ms-1" size={16} />}
                </button>
              );
            })}
          </div>
        </div>

        <div className={cn('flex items-center gap-4', !reminderEnabled && 'opacity-40')}>
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-surface-tint">
            <DuoIcon icon={Clock} size={24} className="text-primary" />
          </div>
          <div className="flex-1">
            <p className="text-base font-semibold text-text-primary">
              {t('onboarding.reminderTime')}
            </p>
            <input
              aria-label={t('onboarding.reminderTime')}
              type="time"
              value={reminderTime}
              disabled={!reminderEnabled}
              onChange={(e) => {
                if (e.target.value) {
                  setReminderTime(e.target.value);
                  setPushStatus('idle');
                }
              }}
              className="mt-1 h-11 rounded-lg border border-border bg-surface px-3 text-base text-text-primary disabled:opacity-40"
            />
          </div>
        </div>

        <div className="glass rounded-2xl p-4">
          <div className="mb-3 flex items-center gap-2">
            <DuoIcon icon={BellRing} size={20} className="text-primary" />
            <span className="text-base font-semibold text-text-primary">
              {t('settings.notificationPush', 'Notifications locales')}
            </span>
          </div>
          <p className="mb-3 text-xs text-text-muted">
            {t(
              'settings.notificationPushHint',
              'Active des rappels de push sur cet appareil (sans serveur) en fonction des horaires ci-dessus.',
            )}
          </p>
          <div className="flex flex-col gap-2">
            <Button
              variant="default"
              className="w-full"
              onClick={() => void schedulePush()}
              disabled={!reminderEnabled || pushStatus === 'scheduled' || pushStatus === 'demo'}
            >
              <DuoIcon icon={Check} size={16} />
              {t('settings.notificationSchedule', 'Planifier les rappels')}
            </Button>
            <Button variant="outline" className="w-full" onClick={() => void cancelPush()}>
              <DuoIcon icon={RefreshCw} size={16} />
              {t('settings.notificationCancel', 'Annuler les rappels planifiés')}
            </Button>
          </div>
        </div>
      </div>
      {pushStatus === 'scheduled' && (
        <p role="status" className="weekly-planner-hint">
          {t('weeklyReminders.native', 'Planning enregistré et transmis à l’appareil.')}
        </p>
      )}
      {pushStatus === 'degraded' && (
        <p role="alert" className="weekly-planner-hint">
          {weeklyCapacity?.status === 'unscheduled'
            ? copy.weeklyCapacityUnscheduled(weeklyCapacity.requestedSlots)
            : weeklyCapacity?.status === 'partial'
              ? copy.weeklyCapacityPartial(
                  weeklyCapacity.scheduledSlots,
                  weeklyCapacity.requestedSlots,
                )
              : weeklyCapacity?.status === 'horizon-reduced'
                ? copy.weeklyCapacityHorizonReduced(
                    weeklyCapacity.minDeferredHorizonWeeks ?? 1,
                  )
                : copy.adaptiveCapacityWarning(
                    (snapshot?.capacityDiagnostics?.scheduledAdaptiveCount ?? 0) +
                      (snapshot?.capacityDiagnostics?.scheduledWeeklySlots ?? 0),
                    (snapshot?.capacityDiagnostics?.requestedAdaptiveCount ?? 0) +
                      (snapshot?.capacityDiagnostics?.requestedWeeklySlots ?? 0),
                  )}
        </p>
      )}
      {pushStatus === 'web' && (
        <p role="status" className="weekly-planner-hint">
          {t(
            'weeklyReminders.web',
            'Planning enregistré. Sur le navigateur, les notifications en arrière-plan ne sont pas programmées.',
          )}
        </p>
      )}
      {pushStatus === 'error' && (
        <p role="status" className="weekly-planner-hint">
          {t(
            'weeklyReminders.error',
            'Impossible de programmer les rappels. Vérifiez les autorisations et réessayez.',
          )}
        </p>
      )}
      <WeeklyReminderPlanner />
      <div className="mt-6 flex gap-4">
        <Button
          variant="outline"
          className="flex-1"
          onClick={() => goBackSafely(navigate, '/tabs/settings')}
        >
          <DuoIcon icon={ArrowLeft} size={16} className="directional" />
          {t('common.back')}
        </Button>
      </div>
    </div>
  );
}
