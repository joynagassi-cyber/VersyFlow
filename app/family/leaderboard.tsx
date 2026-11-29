import { FamilyAccessNotice } from '@/components/family/FamilyAccessNotice';
/**
 * Famille — Classement (kit `m8_famille_classement`).
 *
 * Le classement affiché est **local et explicite** : il additionne, pour chaque
 * membre, les points de défi gagnés dans la famille active (`pointsForChallenge`).
 * Les révisions de chaque membre ne sont pas encore synchronisées entre
 * appareils ; l'écran le dit, et propose l'écran de synchronisation plutôt que
 * de laisser croire à un classement mondial.
 */

import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  RefreshIcon,
  CloudUploadIcon,
  RankingIcon as Ranking,
} from '@/components/ui/solar-icons';
import { DuoIcon } from '@/components/ui/DuoIcon';
import { Button } from '@/components/ui/button';
import {
  FamilyHubPage,
  HintNote,
  MemberRow,
  SectionCard,
  Segmented,
} from '@/components/family/FamilyKit';
import { EmptyState } from '@/components/ui/EmptyState';
import { FamilyLeaderboardSkeleton } from '@/components/ui/ScreenSkeletons';
import { useFamilyRoom } from '@/hooks/useFamilyRoom';
import { useFamilyRoomStore } from '@/store/family-room-store';
import { pointsForChallenge } from '@/services/family-scoring';

type Period = 'week' | 'month' | 'all';

const DAY = 86_400_000;

export default function FamilyLeaderboardScreen() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { family, familyId, members, loading, error, reload, signedOut } =
    useFamilyRoom();
  const challenges = useFamilyRoomStore((s) => s.challenges);
  const [period, setPeriod] = useState<Period>('week');

  const rows = useMemo(() => {
    if (!family || !familyId || signedOut || error) return [];
    const now = Date.now();
    const window =
      period === 'week'
        ? 7 * DAY
        : period === 'month'
          ? 30 * DAY
          : Number.MAX_SAFE_INTEGER;
    const scoped = challenges.filter(
      (c) =>
        c.familyId === familyId &&
        c.createdAt <= now &&
        now - c.createdAt <= window,
    );

    return members
      .map((member) => {
        const points = scoped.reduce(
          (sum, c) => sum + pointsForChallenge(c, member.name),
          0,
        );
        const done = scoped.filter(
          (c) => c.status === 'done' && c.participants.includes(member.name),
        ).length;
        const engaged = scoped.filter(
          (c) =>
            c.participants.includes(member.name) &&
            (c.progress[member.name] ?? 0) > 0,
        ).length;
        return { ...member, points, done, engaged };
      })
      .sort(
        (a, b) =>
          b.points - a.points ||
          b.done - a.done ||
          b.engaged - a.engaged ||
          a.name.localeCompare(b.name),
      );
  }, [challenges, familyId, members, period, family, signedOut, error]);

  const top = rows[0];
  const tie = rows.length > 1 && rows[0].points === rows[1].points;
  const maxPoints = Math.max(1, ...rows.map((r) => r.points));

  if (!family || !familyId || signedOut)
    return (
      <FamilyAccessNotice
        title={t('familyPlus.leaderboardTitle')}
        signedOut={signedOut}
      />
    );

  return (
    <FamilyHubPage
      title={t('familyPlus.leaderboardTitle', 'Classement')}
      subtitle={family?.name}
    >
      <Segmented<Period>
        label={t('familyPlus.periodLabel', 'Période')}
        value={period}
        onChange={setPeriod}
        options={[
          { value: 'week', label: t('familyPlus.periodWeek', 'Semaine') },
          { value: 'month', label: t('familyPlus.periodMonth', 'Mois') },
          { value: 'all', label: t('familyPlus.periodAll', 'Depuis le début') },
        ]}
      />

      {error ? (
        <div role="alert">
          <HintNote>{t('family.loadFailed')}</HintNote>
          <Button className="min-h-12" onClick={reload}>
            {t('common.retry')}
          </Button>
        </div>
      ) : loading ? (
        <FamilyLeaderboardSkeleton label={t('common.loading', 'Chargement…')} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Ranking}
          title={t('familyPlus.noMembers', 'Aucun membre pour l’instant')}
          description={t(
            'familyPlus.noMembersDesc',
            'Invitez un membre pour voir les participants de la famille. Le classement utilise uniquement les défis enregistrés sur cet appareil.',
          )}
          actionLabel={t('family.invite', 'Inviter')}
          onAction={() => navigate('/family/invite')}
        />
      ) : (
        <SectionCard
          title={t('familyPlus.rankingLabel', 'Rang et points')}
          action={
            <span className="text-2xs text-text-muted">
              {t('familyPlus.membersCount', '{{count}} membres', {
                count: rows.length,
              })}
            </span>
          }
        >
          <ul className="flex flex-col">
            {rows.map((row, index) => (
              <li key={row.accountId}>
                <MemberRow
                  name={row.name}
                  rank={index + 1}
                  avatarSize={36}
                  bar={{ value: row.points, max: maxPoints }}
                  meta={t(
                    'familyPlus.challengesDone',
                    '{{count}} défi(s) terminé(s)',
                    {
                      count: row.done,
                    },
                  )}
                  onClick={() =>
                    navigate(
                      `/family/member/${encodeURIComponent(row.accountId)}`,
                    )
                  }
                  trailing={
                    <span className="flex shrink-0 items-baseline gap-1 tabular-nums">
                      <span className="stat-value text-base">{row.points}</span>
                      <span className="text-2xs text-text-muted">
                        {t('familyPlus.pts', 'pts')}
                      </span>
                    </span>
                  }
                />
              </li>
            ))}
          </ul>
        </SectionCard>
      )}

      {top && (
        <HintNote>
          {tie
            ? t(
                'familyPlus.localTieNote',
                'Même score : le tri utilise les défis terminés, les défis commencés, puis le nom. {{name}} apparaît en premier.',
                {
                  name: top.name,
                },
              )
            : t(
                'familyPlus.leaderNote',
                '{{name}} est en tête sur cette période.',
                {
                  name: top.name,
                },
              )}
        </HintNote>
      )}

      <HintNote>
        {t(
          'familyPlus.leaderSource',
          'Classement local : il additionne les points de défi de cette famille sur l’appareil. Les révisions de chacun ne sont pas encore comparées entre appareils.',
        )}
      </HintNote>

      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          className="min-h-12 flex-1"
          onClick={() => navigate('/family/challenges')}
        >
          <DuoIcon icon={RefreshIcon} size={16} />
          {t('familyPlus.challengesTitle', 'Défis d’équipe')}
        </Button>
        <Button
          variant="outline"
          className="min-h-12 flex-1"
          onClick={() => navigate('/family/sync')}
        >
          <DuoIcon icon={CloudUploadIcon} size={16} />
          {t('familyPlus.syncTitle', 'Synchronisation')}
        </Button>
      </div>
    </FamilyHubPage>
  );
}
