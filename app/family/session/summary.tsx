import { useFamilyRoom } from '@/hooks/useFamilyRoom';
/** Local self-reported counts only: no fabricated FSRS points or team badge. */

import { useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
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
import { useFamilyRoomStore } from '@/store/family-room-store';

export default function FamilySessionSummaryScreen() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const { familyId, signedOut } = useFamilyRoom();
  const sessionId = params.get('sessionId');
  const sessions = useFamilyRoomStore((s) => s.sessions);

  const session = useMemo(
    () =>
      sessions.find(
        (s) => !signedOut && s.id === sessionId && s.familyId === familyId,
      ) ?? null,
    [sessions, sessionId, familyId, signedOut],
  );

  if (!session) {
    return (
      <FullScreenPage
        title={t('familyPlus.sessionSummaryTitle', 'Session terminée')}
        backPath="/family/home"
        column="wide"
      >
        <EmptyState
          title={t('familyPlus.sessionNotFound', 'Séance introuvable')}
          description={t(
            'familyPlus.sessionNotFoundDesc',
            'Préparez une séance pour la retrouver ici.',
          )}
          actionLabel={t('familyPlus.openSession', 'Ouvrir la séance')}
          onAction={() => navigate('/family/session/prepare')}
        />
      </FullScreenPage>
    );
  }

  const entries = session.participants.map((p) => {
    const cards = session.cards[p.name] ?? { known: 0, total: 0 };
    return { name: p.name, ...cards };
  });
  const totalKnown = entries.reduce((sum, e) => sum + e.known, 0);
  const totalCards = entries.reduce((sum, e) => sum + e.total, 0);
  const durationMin =
    session.startedAt && session.endedAt
      ? Math.max(1, Math.round((session.endedAt - session.startedAt) / 60000))
      : null;

  return (
    <FullScreenPage
      title={t('familyPlus.sessionSummaryTitle', 'Session terminée')}
      subtitle={`${session.passage} · ${session.participants.length} ${t('familyPlus.participantsShort', 'participants')}`}
      backPath="/family/home"
    >
      <div className="space-y-4">
        <SectionCard>
          <div className="grid grid-cols-3 gap-2">
            <StatTile
              value={
                totalCards > 0 ? (
                  <bdi dir="ltr">
                    {totalKnown}/{totalCards}
                  </bdi>
                ) : (
                  '—'
                )
              }
              label={t('familyPlus.cardsKnown', 'Cartes sues')}
            />
            <StatTile
              value={durationMin != null ? `${durationMin} min` : '—'}
              label={t('familyPlus.duration', 'Durée')}
            />
            <StatTile
              value={session.participants.length}
              label={t('familyPlus.participantsLabel', 'Participants')}
            />
          </div>
        </SectionCard>

        <SectionCard title={t('familyPlus.participantsLabel', 'Participants')}>
          {entries.length === 0 ? (
            <EmptyState
              tone="inline"
              title={t(
                'familyPlus.noParticipants',
                'Aucun participant enregistré',
              )}
              description={t(
                'familyPlus.noParticipantsHint',
                'Les points de cette séance apparaîtront dès qu’un membre aura terminé sa part.',
              )}
            />
          ) : (
            <ul className="flex flex-col">
              {entries.map((entry) => (
                <li key={entry.name}>
                  <MemberRow
                    name={entry.name}
                    avatarSize={36}
                    muted={entry.known === 0}
                    meta={`${entry.known}/${entry.total || '—'}`}
                  />
                </li>
              ))}
            </ul>
          )}
          <div className="mt-3">
            <HintNote>{t('familyPlus.summaryLocalScoring')}</HintNote>
          </div>
        </SectionCard>

        <div className="flex flex-col gap-2">
          <Button
            className="w-full"
            onClick={() => navigate('/family/session/prepare')}
          >
            <DuoIcon icon={PlusSign} size={16} />
            {t('familyPlus.newSession', 'Nouvelle séance')}
          </Button>
          <Button
            variant="ghost"
            className="w-full"
            onClick={() => navigate('/family/home')}
          >
            {t('familyPlus.backToFamily', 'Retour à la famille')}
          </Button>
        </div>
      </div>
    </FullScreenPage>
  );
}
