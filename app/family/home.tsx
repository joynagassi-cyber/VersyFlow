import { normalizeLocaleCode } from '@/domains/i18n/config';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/EmptyState';
import { SkeletonLines } from '@/components/ui/Skeleton';
import { FamilyHubPage, MemberAvatar } from '@/components/family/FamilyKit';
import { WeekCalendar } from '@/components/home/WeekCalendar';
import { useFamilyRoom } from '@/hooks/useFamilyRoom';
import { useFamilySyncStore } from '@/store/family-sync-store';
import { useFamilyRoomStore } from '@/store/family-room-store';

/** Supplied V2 Famille: calendar, focused challenge, activity. Only local facts. */
export default function FamilyHomeScreen() {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const locale = normalizeLocaleCode(i18n.resolvedLanguage || i18n.language);
  const { family, familyId, members, loading, error, reload, signedOut } =
    useFamilyRoom();
  const families = useFamilySyncStore((state) => state.families);
  const setActiveFamily = useFamilySyncStore((state) => state.setActiveFamily);
  const activities = useFamilyRoomStore((state) => state.activities);
  const challenges = useFamilyRoomStore((state) => state.challenges);
  const react = useFamilyRoomStore((state) => state.react);
  const [cheered, setCheered] = useState<Set<string>>(new Set());
  const scopedActivities = useMemo(
    () =>
      activities
        .filter((entry) => entry.familyId === familyId)
        .sort((a, b) => b.at - a.at),
    [activities, familyId],
  );
  const runningChallenge = challenges.find(
    (challenge) =>
      challenge.familyId === familyId && challenge.status === 'active',
  );
  const entries = scopedActivities.slice(0, 5);
  return (
    <FamilyHubPage
      title={family?.name ?? t('family.contextFamily', 'Ma famille')}
      subtitle={t('homeDesign.familyIntro')}
      backPath="/tabs/home"
      right={
        family ? (
          <Button
            variant="outline"
            className="min-h-12 rounded-xl"
            onClick={() => navigate('/family/invite')}
          >
            {t('homeDesign.invite')}
          </Button>
        ) : undefined
      }
    >
      <div className="mx-auto max-w-5xl space-y-6 pb-8 pt-3">
        <p className="text-xs font-semibold uppercase tracking-widest text-text-secondary">
          {new Date().toLocaleDateString(locale, {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          })}
        </p>
        {loading ? (
          <div role="status" aria-busy="true">
            <span className="sr-only">{t('common.loading')}</span>
            <SkeletonLines lines={5} />
          </div>
        ) : error ? (
          <EmptyState
            tone="inline"
            title={t('editorial.loadError')}
            description={t('editorial.localErrorHint')}
            actionLabel={t('common.retry')}
            onAction={reload}
          />
        ) : family ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <ul
                className="flex flex-wrap gap-2"
                aria-label={t('homeDesign.members')}
              >
                {members.slice(0, 8).map((member) => (
                  <li key={member.accountId}>
                    <button
                      className="touch-target rounded-full"
                      aria-label={member.name}
                      onClick={() =>
                        navigate(
                          `/family/member/${encodeURIComponent(member.accountId)}`,
                        )
                      }
                    >
                      <MemberAvatar name={member.name} size={44} />
                    </button>
                  </li>
                ))}
              </ul>
              <button
                className="touch-target text-sm text-text-secondary underline underline-offset-4"
                onClick={() => navigate('/family/members')}
              >
                {t('familyPlus.membersCount', '{{count}} membres', {
                  count: members.length,
                })}
              </button>
            </div>
            <WeekCalendar
              family
              events={scopedActivities.map((entry) => ({
                at: entry.at,
                actor: entry.actor,
              }))}
            />
            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <section
                className="rounded-3xl bg-text-primary p-6 text-background md:p-8"
                aria-labelledby="family-challenge"
              >
                <h2
                  id="family-challenge"
                  className="text-xs font-semibold uppercase tracking-widest opacity-75"
                >
                  {t('homeDesign.challenge')}
                </h2>
                <p className="my-5 break-words font-serif text-3xl leading-snug">
                  {runningChallenge?.title ?? t('homeDesign.noChallenge')}
                </p>
                {runningChallenge && (
                  <>
                    <p className="mb-3 text-base opacity-75">
                      {runningChallenge.passage}
                    </p>
                    <p className="mb-6 text-sm opacity-75">
                      {t('homeDesign.challengeProgress', {
                        done: runningChallenge.participants.filter(
                          (name) =>
                            (runningChallenge.progress[name] ?? 0) >=
                            runningChallenge.target,
                        ).length,
                        total: runningChallenge.participants.length,
                      })}
                    </p>
                  </>
                )}
                <Button
                  className="min-h-12 rounded-xl whitespace-normal"
                  onClick={() =>
                    navigate(
                      runningChallenge
                        ? `/family/challenges/${runningChallenge.id}`
                        : '/family/challenges/new',
                    )
                  }
                >
                  {t(
                    runningChallenge
                      ? 'homeDesign.joinChallenge'
                      : 'homeDesign.launchChallenge',
                  )}
                </Button>
              </section>
              <section aria-labelledby="family-activity">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h2
                    id="family-activity"
                    className="text-xs font-semibold uppercase tracking-widest text-text-secondary"
                  >
                    {t('homeDesign.activity')}
                  </h2>
                  <button
                    className="touch-target text-sm text-text-secondary underline underline-offset-4"
                    onClick={() => navigate('/family/activity')}
                  >
                    {t('familyPlus.seeAll', 'Voir tout')}
                  </button>
                </div>
                {entries.length ? (
                  <ul className="divide-y divide-border rounded-2xl border border-border bg-surface px-4">
                    {entries.map((entry) => (
                      <li
                        key={entry.id}
                        className="flex items-start gap-3 py-4"
                      >
                        <MemberAvatar name={entry.actor} size={36} />
                        <div className="min-w-0 flex-1">
                          <p className="break-words text-sm leading-relaxed text-text-primary">
                            <span className="font-semibold">{entry.actor}</span>{' '}
                            {t(`homeDesign.activity_${entry.kind}`)}{' '}
                            {entry.target}
                          </p>
                          <p className="mt-1 text-xs text-text-secondary">
                            {new Date(entry.at).toLocaleString(locale, {
                              day: 'numeric',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </p>
                        </div>
                        <button
                          disabled={cheered.has(entry.id)}
                          aria-pressed={cheered.has(entry.id)}
                          onClick={() => {
                            react(entry.id, 'cheer');
                            setCheered((current) =>
                              new Set(current).add(entry.id),
                            );
                          }}
                          className="touch-target shrink-0 text-sm font-semibold text-primary disabled:text-text-secondary"
                        >
                          {cheered.has(entry.id)
                            ? t('homeDesign.cheered')
                            : t('homeDesign.cheer')}
                          {(entry.reactions.cheer ?? 0) > 0
                            ? ` · ${entry.reactions.cheer}`
                            : ''}
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="border-t border-border py-6 text-sm leading-relaxed text-text-secondary">
                    {t('homeDesign.activityEmpty')}
                  </p>
                )}
                <p className="mt-3 text-xs leading-relaxed text-text-secondary">
                  {t('homeDesign.activityHint')}
                </p>
              </section>
            </div>
          </>
        ) : (
          <section className="rounded-3xl border border-border bg-surface px-6 py-10 md:px-10">
            <h2 className="font-serif text-3xl text-text-primary">
              {t('homeDesign.familyStart')}
            </h2>
            <p className="mb-6 mt-3 max-w-prose text-base leading-relaxed text-text-secondary">
              {signedOut
                ? t(
                    'family.signedInRequired',
                    'Connectez-vous pour créer ou rejoindre une famille',
                  )
                : t('homeDesign.familyStartHint')}
            </p>
            <div className="flex flex-wrap gap-3">
              {signedOut ? (
                <Button
                  className="min-h-12 rounded-xl"
                  onClick={() => navigate('/auth/login')}
                >
                  {t('auth.login', 'Se connecter')}
                </Button>
              ) : (
                <>
                  <Button
                    className="min-h-12 rounded-xl"
                    onClick={() => navigate('/family/create')}
                  >
                    {t('homeDesign.create')}
                  </Button>
                  <Button
                    variant="outline"
                    className="min-h-12 rounded-xl"
                    onClick={() => navigate('/family/join')}
                  >
                    {t('homeDesign.join')}
                  </Button>
                </>
              )}
            </div>
          </section>
        )}
        {(families.length > 1 || (!family && families.length > 0)) && (
          <section className="border-t border-border pt-5">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-widest text-text-secondary">
              {t('familyPlus.recentFamilies', 'Familles récentes')}
            </h2>
            <div className="flex flex-wrap gap-2">
              {families.map((item) => (
                <Button
                  key={item.id}
                  aria-pressed={item.id === familyId}
                  variant={item.id === familyId ? 'secondary' : 'ghost'}
                  className="min-h-12 rounded-xl"
                  onClick={() => setActiveFamily(item.id)}
                >
                  {item.name}
                </Button>
              ))}
            </div>
          </section>
        )}
      </div>
    </FamilyHubPage>
  );
}
