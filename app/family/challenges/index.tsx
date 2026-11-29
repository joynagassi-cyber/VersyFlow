/**
 * Famille — Défis d'équipe (kit `m10_famille_d_fis_d_quipe`).
 *
 * Trois onglets (En cours / Pas commencé / Terminés) calculés à partir du store de
 * famille : un défi est « pas commencé » tant que personne n'a avancé, « terminé »
 * quand son statut est `done`. Les cartes montrent la progression réelle de
 * chaque participant (initiales), pas une illustration.
 */

import { useMemo, useState } from 'react';
import { challengeProgress } from '@/services/family-challenge-progress';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Add01Icon as PlusSign } from '@/components/ui/solar-icons';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  FamilyHubPage,
  HintNote,
  MemberAvatar,
  ProgressBar,
  SectionCard,
  Segmented,
} from '@/components/family/FamilyKit';
import { EmptyState } from '@/components/ui/EmptyState';
import { TrophyIcon as Trophy } from '@/components/ui/solar-icons';
import { useFamilyRoom } from '@/hooks/useFamilyRoom';
import {
  useFamilyRoomStore,
  type FamilyChallenge,
} from '@/store/family-room-store';

type Tab = 'active' | 'soon' | 'done';

const DAY = 86_400_000;

function daysLeft(challenge: FamilyChallenge): number {
  const end = challenge.createdAt + challenge.durationDays * DAY;
  return Number.isFinite(end)
    ? Math.max(0, Math.ceil((end - Date.now()) / DAY))
    : 0;
}

export default function FamilyChallengesScreen() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { family, familyId, signedOut } = useFamilyRoom();
  const challenges = useFamilyRoomStore((s) => s.challenges);
  const [tab, setTab] = useState<Tab>('active');

  const mine = useMemo(
    () =>
      family && familyId && !signedOut
        ? challenges.filter((c) => c.familyId === familyId)
        : [],
    [challenges, familyId, family, signedOut],
  );

  const grouped = useMemo(() => {
    const active: FamilyChallenge[] = [];
    const soon: FamilyChallenge[] = [];
    const done: FamilyChallenge[] = [];
    for (const c of mine) {
      if (c.status === 'done') done.push(c);
      else if (!challengeProgress(c).started) soon.push(c);
      else active.push(c);
    }
    return { active, soon, done };
  }, [mine]);

  const list = grouped[tab];

  if (!family || !familyId || signedOut) {
    return (
      <FamilyHubPage title={t('familyPlus.challengesTitle', 'Défis d’équipe')}>
        <EmptyState
          title={
            signedOut ? t('family.signedInRequired') : t('family.noFamily')
          }
          description={signedOut ? undefined : t('family.noFamilyHint')}
          actionLabel={
            signedOut
              ? t('onboardingJourney.signIn')
              : t('familyPlus.backToFamily', 'Retour à la famille')
          }
          onAction={() => navigate(signedOut ? '/auth/login' : '/family/home')}
        />
      </FamilyHubPage>
    );
  }

  return (
    <FamilyHubPage
      title={t('familyPlus.challengesTitle', 'Défis d’équipe')}
      subtitle={family?.name}
      right={
        <button
          type="button"
          onClick={() => navigate('/family/challenges/new')}
          aria-label={t('familyPlus.createChallenge', 'Créer un défi')}
          className="touch-target min-h-12 min-w-12 rounded-full bg-surface-tint text-primary active:bg-primary/10"
        >
          <DuoIcon icon={PlusSign} size={20} />
        </button>
      }
    >
      <Segmented<Tab>
        label={t('familyPlus.challengeTabs', 'Filtres des défis')}
        value={tab}
        onChange={setTab}
        options={[
          { value: 'active', label: t('familyPlus.tabActive', 'En cours') },
          { value: 'soon', label: t('familyPlus.tabNotStarted') },
          { value: 'done', label: t('familyPlus.tabDone', 'Terminés') },
        ]}
      />

      {list.length === 0 ? (
        <EmptyState
          icon={Trophy}
          title={t('familyPlus.noChallenges', 'Aucun défi dans cet onglet')}
          description={t(
            'familyPlus.noChallengesDesc',
            'Créez un défi et suivez la progression enregistrée sur cet appareil.',
          )}
          actionLabel={t('familyPlus.createChallenge', 'Créer un défi')}
          onAction={() => navigate('/family/challenges/new')}
        />
      ) : (
        list.map((challenge) => {
          const {
            participants,
            finished: done,
            percent: collective,
          } = challengeProgress(challenge);
          return (
            <SectionCard key={challenge.id}>
              <button
                type="button"
                className="min-h-12 w-full text-start"
                onClick={() => navigate(`/family/challenges/${challenge.id}`)}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="family-kind">
                      {challenge.kind === 'passage'
                        ? t('familyPlus.kindPassage', 'Passage commun')
                        : challenge.kind === 'collectif'
                          ? t('familyPlus.kindCollectif', 'Objectif collectif')
                          : t('familyPlus.kindSerie', 'Série collective')}
                    </p>
                    <span className="card-title mt-1 block break-words">
                      {challenge.title}
                    </span>
                    <p className="mt-0.5 break-words text-xs text-text-muted">
                      {challenge.passage}
                    </p>
                  </div>
                  {challenge.status === 'active' && (
                    <span className="inline-flex shrink-0 items-center rounded-full bg-surface-tint px-2 py-1 text-2xs font-semibold tabular-nums text-primary">
                      {t('familyPlus.daysLeft', 'J-{{days}}', {
                        days: daysLeft(challenge),
                      })}
                    </span>
                  )}
                </div>

                <div className="mt-3 flex items-center justify-between text-xs text-text-muted">
                  <span className="font-semibold tabular-nums text-text-primary">
                    <bdi dir="ltr">{collective} %</bdi>
                  </span>
                  <span>
                    {t(
                      'familyPlus.participantsCount',
                      '{{count}} participants',
                      {
                        count: participants.length,
                      },
                    )}
                  </span>
                </div>
                <ProgressBar
                  className="mt-1.5"
                  value={collective}
                  label={challenge.title}
                />

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {participants.slice(0, 5).map((name) => (
                    <MemberAvatar
                      key={name}
                      name={name}
                      size={28}
                      muted={done === 0}
                    />
                  ))}
                  <span className="ms-auto text-xs text-text-muted">
                    {t(
                      'familyPlus.membersDone',
                      '{{done}} sur {{total}} ont fini',
                      {
                        done,
                        total: participants.length,
                      },
                    )}
                  </span>
                </div>
              </button>
            </SectionCard>
          );
        })
      )}

      <HintNote>
        {t(
          'familyPlus.challengesHint',
          'La progression des défis est enregistrée sur cet appareil ; elle n’est pas synchronisée avec les autres appareils.',
        )}
      </HintNote>
    </FamilyHubPage>
  );
}
