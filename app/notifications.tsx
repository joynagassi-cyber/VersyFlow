import { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  BellIcon as Bell,
  TrophyIcon as Trophy,
  Settings02Icon as Settings2,
  UsersIcon as Users,
  BellOffIcon as BellOff,
  CheckIcon as Check,
  PlayIcon as Play,
  SparklesIcon as Sparkles,
} from '@/components/ui/solar-icons';
import { FullScreenPage } from '@/components/layout/FullScreenPage';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton, SkeletonRegion } from '@/components/ui/Skeleton';
import { useActiveProfile } from '@/hooks/useActiveProfile';
import { getMemorizationService } from '@/services/memorization-service-factory';
import { notificationService } from '@/services/notification-service';
import type { AccompanimentSnapshot } from '@/domains/notifications/adaptive-reminder-engine';
import { getMemorizationModeCopy } from '@/domains/memorization/ui-copy';
import { StreakService } from '@/services/streak-service';
import { MilestoneService } from '@/services/milestone-service';
import { localDateKey } from '@/lib/calendar-day';
import { eventBus, DomainEventTypes, type DomainEvent } from '@/services/events-service';

interface Notification {
  id: string;
  type: 'reminder' | 'achievement' | 'system' | 'social';
  title: string;
  message: string;
  time: string;
  read: boolean;
  icon: string;
}

const READ_KEY = 'versyflow:notifications:read';

function relativeTime(ts: number, t: TFunction): string {
  const diff = Date.now() - ts;
  const min = Math.floor(diff / 60000);
  if (min < 1) return t('notifications.justNow', "A l'instant");
  if (min < 60) return t('notifications.minAgo', { min, defaultValue: 'Il y a ' + min + ' min' });
  const h = Math.floor(min / 60);
  if (h < 24) return t('notifications.hoursAgo', { h, defaultValue: 'Il y a ' + h + ' h' });
  const d = Math.floor(h / 24);
  return t('notifications.daysAgo', { d, defaultValue: 'Il y a ' + d + ' jours' });
}

function notifIcon(type: Notification['type']) {
  switch (type) {
    case 'reminder':
      return Bell;
    case 'achievement':
      return Trophy;
    case 'system':
      return Settings2;
    case 'social':
      return Users;
    default:
      return Bell;
  }
}
function notifColor(type: Notification['type']) {
  switch (type) {
    case 'reminder':
      return 'var(--color-primary)';
    case 'achievement':
      return 'var(--color-warning)';
    case 'system':
      return 'var(--color-text-muted)';
    case 'social':
      return 'var(--color-info)';
    default:
      return 'var(--color-primary)';
  }
}

export default function NotificationsScreen() {
  const { t, i18n } = useTranslation();
  const tRef = useRef(t);
  tRef.current = t;
  const lang = i18n?.resolvedLanguage || i18n?.language || 'fr';
  const copy = useMemo(() => getMemorizationModeCopy(lang), [lang]);
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [accompaniment, setAccompaniment] = useState<AccompanimentSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const { activeProfile } = useActiveProfile();
  const profileId = activeProfile?.id ?? 'default';

  const unreadCount = notifications.filter((n) => !n.read).length;
  const filtered = filter === 'unread' ? notifications.filter((n) => !n.read) : notifications;

  const persistRead = (ids: string[]) => {
    try {
      localStorage.setItem(READ_KEY, JSON.stringify(ids));
    } catch {
      /* in-memory only */
    }
  };

  const markAsRead = (id: string) => {
    setNotifications((prev) => {
      const next = prev.map((n) => (n.id === id ? { ...n, read: true } : n));
      persistRead(next.filter((n) => n.read).map((n) => n.id));
      return next;
    });
  };

  const markAllAsRead = () => {
    setNotifications((prev) => {
      const next = prev.map((n) => ({ ...n, read: true }));
      persistRead(next.map((n) => n.id));
      return next;
    });
  };

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setFailed(false);
      // Share one device-local civil-day snapshot across the asynchronous load.
      const today = localDateKey(Date.now());
      try {
        const service = getMemorizationService(profileId);
        const items: Notification[] = [];
        const [streak, snap] = await Promise.all([
          new StreakService(service, profileId).calculateStreak(today),
          notificationService.syncIntelligentSchedule({ locale: lang }),
        ]);

        if (!cancelled) {
          setAccompaniment(snap);
        }

        if (snap.dueCount > 0 && !snap.completedToday) {
          items.push({
            id: 'adaptive-due-' + today,
            type: 'reminder',
            title: snap.headline,
            message: snap.body,
            time: tRef.current('notifications.today', "Aujourd'hui"),
            read: false,
            icon: 'time',
          });
        }

        if (streak > 1) {
          items.push({
            id: 'streak-' + streak,
            type: 'system',
            title: tRef.current('notifications.streakTitle', {
              count: streak,
              defaultValue: streak + ' jours de suite',
            }),
            message: snap.reassurance,
            time: tRef.current('notifications.today', "Aujourd'hui"),
            read: true,
            icon: 'flame',
          });
        }

        const milestones = await new MilestoneService(service, profileId).checkAndEmitMilestones();
        for (const m of milestones) {
          items.push({
            id: 'milestone-' + m.type,
            type: 'achievement',
            title: tRef.current('notifications.milestoneTitle', 'Jalon atteint'),
            message: tRef.current('notifications.milestoneMessage', {
              count: m.totalVerses,
              defaultValue: m.totalVerses + ' verset(s) memorise(s)',
            }),
            time: relativeTime(m.reachedAt, tRef.current),
            read: true,
            icon: 'trophy',
          });
        }
        if (cancelled) return;
        try {
          const raw = localStorage.getItem(READ_KEY);
          const readIds: string[] = raw ? (JSON.parse(raw) as string[]) : [];
          for (const n of items) n.read = n.read || readIds.includes(n.id);
        } catch {
          /* none */
        }
        setNotifications(items);
      } catch (e) {
        console.error('[Notifications] data load failed:', e);
        if (!cancelled) setFailed(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();

    const toLive = (type: Notification['type'], title: string, message: string) => {
      const item: Notification = {
        id: 'live-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
        type,
        title,
        message,
        time: tRef.current('notifications.justNow', "A l'instant"),
        read: false,
        icon: 'notifications',
      };
      setNotifications((prev) => [item, ...prev].slice(0, 30));
    };
    const payloadOf = (ev: DomainEvent): Record<string, unknown> => ev.payload;
    // `unknown` ne doit jamais être stringifié à l'aveugle : un payload
    // malformé afficherait « [object Object] » dans la notification.
    const payloadText = (value: unknown): string =>
      typeof value === 'string' || typeof value === 'number' ? String(value) : '';
    const onMemorized = (ev: DomainEvent) =>
      toLive(
        'reminder',
        tRef.current('notifications.memorizedTitle', 'Verset memorise'),
        payloadText(payloadOf(ev).reference),
      );
    const onReview = (ev: DomainEvent) =>
      toLive(
        'system',
        tRef.current('notifications.reviewDoneTitle', 'Revision terminee'),
        payloadText(payloadOf(ev).reference),
      );
    const onMilestone = () =>
      toLive(
        'achievement',
        tRef.current('notifications.milestoneTitle', 'Jalon atteint'),
        tRef.current('notifications.milestoneLive', 'Nouveau jalon debloque'),
      );
    const onStreak = (ev: DomainEvent) =>
      toLive(
        'system',
        tRef.current('notifications.streakLive', 'Serie prolongee'),
        payloadText(payloadOf(ev).streak),
      );
    eventBus.on(DomainEventTypes.VERSE_MEMORIZED, onMemorized);
    eventBus.on(DomainEventTypes.REVIEW_COMPLETED, onReview);
    eventBus.on(DomainEventTypes.PROGRESS_MILESTONE_REACHED, onMilestone);
    eventBus.on(DomainEventTypes.STREAK_INCREMENTED, onStreak);

    return () => {
      cancelled = true;
      eventBus.off(DomainEventTypes.VERSE_MEMORIZED, onMemorized);
      eventBus.off(DomainEventTypes.REVIEW_COMPLETED, onReview);
      eventBus.off(DomainEventTypes.PROGRESS_MILESTONE_REACHED, onMilestone);
      eventBus.off(DomainEventTypes.STREAK_INCREMENTED, onStreak);
    };
  }, [profileId, lang]);

  return (
    <FullScreenPage
      title={t('nav.notifications', 'Notifications')}
      showBack
      right={
        <button
          onClick={markAllAsRead}
          className="flex items-center gap-1 text-sm font-semibold text-primary"
        >
          <DuoIcon icon={Check} size={16} />
          {t('notifications.markAllRead', 'Tout lire')}
        </button>
      }
    >
      <div className="screen-column space-y-4">
        {!loading && accompaniment && (
          <section className="g2 space-y-3 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <DuoIcon icon={Sparkles} size={20} className="text-primary" />
                <h2 className="text-sm font-bold text-text-primary">
                  {copy.notificationsCompanionTitle}
                </h2>
              </div>
              <span className="rounded-full bg-surface-tint px-3 py-1 text-xs font-semibold text-primary">
                {accompaniment.completedToday
                  ? copy.notificationsTodayDoneBadge
                  : accompaniment.stageBadge}
              </span>
            </div>
            <p className="text-base font-semibold text-text-primary">{accompaniment.headline}</p>
            <p className="text-sm leading-relaxed text-text-secondary">{accompaniment.body}</p>
            <p className="text-xs text-text-muted">{copy.notificationsSpacedRuleBody}</p>
            {accompaniment.capacityDiagnostics?.degraded && (
              <p
                role="alert"
                className="rounded-xl border border-border bg-surface-tint px-3 py-2 text-xs font-medium leading-relaxed text-text-primary"
              >
                {accompaniment.capacityDiagnostics.status === 'horizon-reduced'
                  ? copy.weeklyCapacityHorizonReduced(
                      accompaniment.capacityDiagnostics.minDeferredHorizonWeeks ?? 1,
                    )
                  : copy.adaptiveCapacityWarning(
                      accompaniment.capacityDiagnostics.scheduledAdaptiveCount +
                        accompaniment.capacityDiagnostics.scheduledWeeklySlots,
                      accompaniment.capacityDiagnostics.requestedAdaptiveCount +
                        accompaniment.capacityDiagnostics.requestedWeeklySlots,
                    )}
              </p>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              {accompaniment.dueCount > 0 && !accompaniment.completedToday && (
                <Button
                  className="min-h-11 flex-1"
                  onClick={() =>
                    navigate(
                      `/review/session?gentle=1&limit=${Math.max(1, accompaniment.recommendedSessionSize)}`,
                    )
                  }
                >
                  <DuoIcon icon={Play} size={16} />
                  {copy.notificationsStartGentle}
                </Button>
              )}
              <Button
                variant="outline"
                className="min-h-11 flex-1"
                onClick={() => navigate('/settings/reminders')}
              >
                <DuoIcon icon={Settings2} size={16} />
                {copy.notificationsAdjustRhythm}
              </Button>
            </div>
          </section>
        )}

        {unreadCount > 0 && (
          <span className="inline-block rounded-full bg-primary px-3 py-1 text-xs font-bold text-on-primary">
            {unreadCount} {t('notifications.unread', 'non lues')}
          </span>
        )}

        <div className="flex gap-2">
          <button
            onClick={() => setFilter('all')}
            className={
              'flex-1 rounded-full py-2 text-sm font-medium ' +
              (filter === 'all'
                ? 'bg-primary text-on-primary'
                : 'bg-surface-tint text-text-secondary')
            }
          >
            {t('notifications.allTab', 'Toutes')} ({notifications.length})
          </button>
          <button
            onClick={() => setFilter('unread')}
            className={
              'flex-1 rounded-full py-2 text-sm font-medium ' +
              (filter === 'unread'
                ? 'bg-primary text-on-primary'
                : 'bg-surface-tint text-text-secondary')
            }
          >
            {t('notifications.unreadTab', 'Non lues')} ({unreadCount})
          </button>
        </div>

        {loading ? (
          <SkeletonRegion
            label={t('notifications.loading', 'Chargement des notifications…')}
            contentClassName="space-y-2"
          >
            <ul className="space-y-2">
              {[0, 1, 2].map((i) => (
                <li key={i} className="g2 flex items-start gap-3 p-4">
                  <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-2/3 rounded-full" />
                    <Skeleton className="h-3 w-1/2 rounded-full" />
                  </div>
                </li>
              ))}
            </ul>
          </SkeletonRegion>
        ) : failed ? (
          <p className="rounded-2xl bg-surface p-4 text-sm text-text-secondary" role="alert">
            {t(
              'notifications.unavailable',
              'Vos notifications n’ont pas pu etre lues. Vos donnees sont intactes : reessayez plus tard.',
            )}
          </p>
        ) : filtered.length > 0 ? (
          <div className="space-y-2">
            {filtered.map((n) => {
              const Icon = notifIcon(n.type);
              const color = notifColor(n.type);
              return (
                <button
                  key={n.id}
                  onClick={() => markAsRead(n.id)}
                  className={
                    'g2 flex w-full items-start gap-3 p-4 text-start ' +
                    (n.read ? '' : 'ring-1 ring-[color:var(--color-divider)]')
                  }
                >
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                    style={{ color, backgroundColor: color.replace(')', '') + '20' }}
                  >
                    <DuoIcon icon={Icon} size={20} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span
                        className={
                          'text-sm ' +
                          (n.read ? 'font-medium text-text-primary' : 'font-bold text-text-primary')
                        }
                      >
                        {n.title}
                      </span>
                      <span className="shrink-0 text-xs text-text-muted">{n.time}</span>
                    </span>
                    <span className="mt-0.5 line-clamp-2 text-sm text-text-secondary">
                      {n.message}
                    </span>
                  </span>
                  {!n.read && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary" />}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="py-8">
            <EmptyState
              title={t('notifications.empty', 'Aucune notification')}
              description={
                filter === 'unread'
                  ? t('notifications.emptyUnread', 'Vous avez tout lu !')
                  : t('notifications.emptyAll', 'Vos notifications apparaitront ici')
              }
              icon={<DuoIcon icon={BellOff} size={32} className="text-text-muted" />}
              actionLabel={
                filter === 'unread'
                  ? t('notifications.allTab', 'Toutes')
                  : t('settings.reminders', 'Rappels')
              }
              onAction={() =>
                filter === 'unread' ? setFilter('all') : navigate('/settings/reminders')
              }
              showLogo={false}
            />
          </div>
        )}
      </div>
    </FullScreenPage>
  );
}
