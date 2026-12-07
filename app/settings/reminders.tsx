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
import { Switch } from '@/components/ui/Switch';
import {
  ArrowLeft01Icon as ArrowLeft,
  BellIcon as Bell,
  BellRingIcon as BellRing,
  Clock01Icon as Clock,
  CheckIcon as Check,
  RefreshIcon as RefreshCw,
} from '@/components/ui/solar-icons';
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
      <header className="mb-5 flex items-center gap-3">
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

      <div className="reminders-stack">
        {isMockMode() ? (
          <p role="note" className="reminders-note">
            {t(
              'settings.remindersDemoNote',
              'Mode démo : les rappels sont enregistrés sur cet appareil uniquement, aucune notification n’est réellement programmée.',
            )}
          </p>
        ) : null}

        {/* 1 — L'interrupteur et le prochain rendez-vous, en une ligne. */}
        <section className="g2 reminders-hero">
          <div className="reminders-hero-copy">
            <span className="reminders-hero-icon" aria-hidden="true">
              <DuoIcon icon={reminderEnabled ? BellRing : Bell} size={24} />
            </span>
            <div className="min-w-0">
              <p className="reminders-hero-title">
                {t('settings.reminders', 'Rappels')}
              </p>
              <p className="reminders-hero-sub">
                {reminderEnabled
                  ? formattedNextReminder
                    ? `${
                        isNativePlatform()
                          ? copy.adaptiveNextLabel
                          : copy.adaptiveNextWebLabel
                     } · ${formattedNextReminder}`
                    : copy.adaptivePausedLabel
                  : t(
                      'settings.remindersOffHint',
                      'Les rappels restent désactivés : aucune notification ne sera envoyée sur cet appareil.',
                    )}
              </p>
            </div>
          </div>
          <Switch
            checked={reminderEnabled}
            onCheckedChange={() => {
              if (reminderEnabled) void cancelPush();
              toggleReminders();
            }}
            label={t('onboarding.reminderEnabled', 'Rappels activés')}
            className="reminders-switch"
          />
        </section>

        {/* 2 — Quand : fréquence, heure, rythme. Trois réglages, une carte. */}
        <section className="g2 reminders-card">
          <h2>{t('onboarding.reminderFrequency', 'Fréquence des rappels')}</h2>
          <div
            className="reminders-segment"
            role="group"
            aria-label={t('onboarding.reminderFrequency', 'Fréquence des rappels')}
          >
            {FREQUENCIES.map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={safeFreq === f}
                onClick={() => {
                  setReminderFrequency(f);
                  setPushStatus('idle');
                }}
                className="reminders-segment-btn"
              >
                {f}
              </button>
            ))}
          </div>

          <div className="reminders-time">
            <label htmlFor="reminder-time">
              <DuoIcon icon={Clock} size={16} aria-hidden="true" />
              {t('onboarding.reminderTime', 'Heure du rappel')}
            </label>
            <input
              id="reminder-time"
              type="time"
              aria-label={t('onboarding.reminderTime', 'Heure du rappel')}
              value={reminderTime}
              onChange={(e) => {
                if (e.target.value) {
                  setReminderTime(e.target.value);
                  setPushStatus('idle');
                }
              }}
            />
          </div>

          <div className="reminders-cadence">
            <h3>{copy.cadenceLabel}</h3>
            <div className="reminders-segment" role="group" aria-label={copy.cadenceLabel}>
              {(['adaptive', 'weekly'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={cadence === mode}
                  onClick={() => {
                    setCadence(mode);
                    setPushStatus('idle');
                  }}
                  className="reminders-segment-btn"
                >
                  {mode === 'adaptive'
                    ? copy.cadenceAdaptiveLabel
                    : copy.cadenceWeeklyLabel}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* 3 — Le planning de la semaine, organisé jour par jour. */}
        <WeeklyReminderPlanner />

        {/* 4 — Le fonctionnement et les commandes techniques, repliés. */}
        <details className="g2 reminders-card reminders-advanced">
          <summary>{t('settings.notificationPush', 'Notifications locales')}</summary>
          <div className="reminders-advanced-body">
            <h3 className="reminders-advanced-title">
              {copy.adaptiveSectionTitle}
            </h3>
            <p>{copy.adaptiveSectionSubtitle}</p>
            {snapshot && (
              <div className="reminders-snapshot">
                <p className="reminders-snapshot-headline">{snapshot.headline}</p>
                <p>{snapshot.body}</p>
                <p className="reminders-snapshot-note">{snapshot.reassurance}</p>
              </div>
            )}
            <p className="reminders-advanced-note">{copy.adaptiveQuietHoursNote}</p>
            {!isNativePlatform() && (
              <p role="note" className="reminders-advanced-note">
                {copy.adaptiveWebLimitationNote}
              </p>
            )}
            {reminderEnabled && snapshot?.capacityDiagnostics?.degraded && (
              <p role="alert" className="reminders-advanced-alert">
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
            <Button
              variant="secondary"
              className="min-h-11 w-full"
              onClick={() => void handleTestGentleReminder()}
            >
              <DuoIcon icon={BellRing} size={16} />
              {copy.adaptiveTestCta}
            </Button>
            {previewToast && (
              <div role="status" className="reminders-preview">
                <p className="reminders-preview-channel">
                  {previewToast.channel === 'native'
                    ? copy.adaptiveTestSentNative
                    : previewToast.channel === 'web'
                      ? copy.adaptiveTestSentWeb
                      : copy.adaptiveTestSentPreview}
                </p>
                <p className="reminders-preview-title">{previewToast.title}</p>
                <p>{previewToast.body}</p>
              </div>
            )}
            <div className="reminders-advanced-actions">
              <Button
                variant="default"
                className="w-full"
                onClick={() => void schedulePush()}
                disabled={
                  !reminderEnabled ||
                  pushStatus === 'scheduled' ||
                  pushStatus === 'demo'
                }
              >
                <DuoIcon icon={Check} size={16} />
                {t('settings.notificationSchedule', 'Planifier les rappels')}
              </Button>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => void cancelPush()}
              >
                <DuoIcon icon={RefreshCw} size={16} />
                {t('settings.notificationCancel', 'Annuler les rappels planifiés')}
              </Button>
            </div>
          </div>
        </details>

        {pushStatus === 'scheduled' && (
          <p role="status" className="reminders-status">
            {t('weeklyReminders.native', 'Planning enregistré et transmis à l’appareil.')}
          </p>
        )}
        {pushStatus === 'degraded' && (
          <p role="alert" className="reminders-status">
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
          <p role="status" className="reminders-status">
            {t(
              'weeklyReminders.web',
              'Planning enregistré. Sur le navigateur, les notifications en arrière-plan ne sont pas programmées.',
            )}
          </p>
        )}
        {pushStatus === 'error' && (
          <p role="status" className="reminders-status">
            {t(
              'weeklyReminders.error',
              'Impossible de programmer les rappels. Vérifiez les autorisations et réessayez.',
            )}
          </p>
        )}

        <div className="mt-2">
          <Button
            variant="outline"
            className="w-full"
            onClick={() => goBackSafely(navigate, '/tabs/settings')}
          >
            <DuoIcon icon={ArrowLeft} size={16} className="directional" />
            {t('common.back')}
          </Button>
        </div>
      </div>
    </div>
  );
}
