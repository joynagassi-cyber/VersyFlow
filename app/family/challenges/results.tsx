/**
 * Famille — Résultats d'un défi (kit `m13_famille_r_sultats_d_un_d_fi`).
 *
 * Le classement est un calcul local à partir de la progression enregistrée.
 * Il ne constitue ni un crédit distant ni l'attribution d'un badge.
 */

import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Add01Icon as PlusSign } from '@/components/ui/solar-icons';
import { FullScreenPage } from '@/components/layout/FullScreenPage';
import { DuoIcon } from '@/components/ui/DuoIcon';
import { Button } from '@/components/ui/button';
import {
  HintNote,
  MemberRow,
  SectionCard,
  StatTile,
} from '@/components/family/FamilyKit';
import { EmptyState } from '@/components/ui/EmptyState';
import { useFamilyRoom } from '@/hooks/useFamilyRoom';
import { useFamilyRoomStore } from '@/store/family-room-store';
import { pointsForChallenge } from '@/services/family-scoring';

export default function FamilyChallengeResultsScreen() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { challengeId } = useParams<{ challengeId: string }>();
  const { family, signedOut } = useFamilyRoom();
  const challenges = useFamilyRoomStore((s) => s.challenges);

  const challenge =
    challenges.find(
      (c) => !signedOut && c.id === challengeId && c.familyId === family?.id,
    ) ?? null;

  if (!challenge) {
    return (
      <FullScreenPage
        title={t('familyPlus.resultsTitle', 'Résultats')}
        backPath="/family/challenges"
        column="wide"
      >
        <EmptyState
          title={t('familyPlus.challengeNotFound', 'Défi introuvable')}
          description={t(
            'familyPlus.challengeNotFoundDesc',
            'Il a peut-être été supprimé.',
          )}
          actionLabel={t('familyPlus.challengesTitle', 'Défis d’équipe')}
          onAction={() => navigate('/family/challenges')}
        />
      </FullScreenPage>
    );
  }

  const rows = [...challenge.participants]
    .map((name) => ({
      name,
      value: challenge.progress[name] ?? 0,
      points: pointsForChallenge(challenge, name),
    }))
    .sort(
      (a, b) =>
        b.points - a.points ||
        b.value - a.value ||
        a.name.localeCompare(b.name),
    );

  return (
    <FullScreenPage
      title={
        challenge.status === 'done'
          ? t('familyPlus.challengeSuccess', 'Défi réussi !')
          : t('familyPlus.resultsTitle', 'Résultats')
      }
      subtitle={`${challenge.title} · ${family?.name ?? ''}`}
      backPath={`/family/challenges/${challenge.id}`}
    >
      <div className="space-y-4">
        <SectionCard>
          <div className="grid grid-cols-3 gap-2">
            <StatTile
              value={rows.length}
              label={t('familyPlus.participantsLabel', 'Participants')}
            />
            <StatTile
              value={rows.filter((r) => r.value >= challenge.target).length}
              label={t('familyPlus.membersDoneShort', 'Ont fini')}
            />
            <StatTile
              value={challenge.target}
              label={t('familyPlus.targetLabel', 'Objectif')}
            />
          </div>
        </SectionCard>

        <SectionCard title={t('familyPlus.localChallengeScores')}>
          <ul className="flex flex-col">
            {rows.map((row, index) => (
              <li key={row.name}>
                <MemberRow
                  name={row.name}
                  avatarSize={36}
                  muted={index > 0}
                  rank={index + 1}
                  meta={
                    <bdi dir="ltr">
                      {row.value} / {challenge.target}
                    </bdi>
                  }
                  trailing={
                    <span className="shrink-0 text-sm font-semibold tabular-nums text-primary">
                      <bdi dir="ltr">{row.points}</bdi>
                    </span>
                  }
                />
              </li>
            ))}
          </ul>
        </SectionCard>

        <HintNote>{t('familyPlus.challengeScoreExplanation')}</HintNote>

        {challenge.status !== 'done' && (
          <HintNote>
            {t('familyPlus.resultsProvisional')}
          </HintNote>
        )}

        <div className="flex flex-col gap-2">
          <Button
            className="min-h-12 w-full"
            onClick={() => navigate('/family/challenges/new')}
          >
            <DuoIcon icon={PlusSign} size={16} />
            {t('familyPlus.launchNewChallenge', 'Lancer un nouveau défi')}
          </Button>
          <Button
            variant="ghost"
            className="min-h-12 w-full"
            onClick={() => navigate('/family/home')}
          >
            {t('familyPlus.backToFamily', 'Retour à la famille')}
          </Button>
        </div>
      </div>
    </FullScreenPage>
  );
}
