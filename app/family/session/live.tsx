/** Local family session. A collector snapshot never establishes remote presence. */

import { useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Tick02Icon as Tick,
  Cancel01Icon as Cancel,
} from '@/components/ui/solar-icons';
import { FullScreenPage } from '@/components/layout/FullScreenPage';
import { DuoIcon } from '@/components/ui/DuoIcon';
import { Button } from '@/components/ui/button';
import {
  HintNote,
  MemberAvatar,
  ProgressBar,
  SectionCard,
} from '@/components/family/FamilyKit';
import { EmptyState } from '@/components/ui/EmptyState';
import { useFamilyRoom } from '@/hooks/useFamilyRoom';
import { useFamilyRoomStore } from '@/store/family-room-store';

export default function FamilySessionLiveScreen() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const sessionId = params.get('sessionId');
  const { me, familyId, signedOut } = useFamilyRoom();
  const sessions = useFamilyRoomStore((s) => s.sessions);
  const recordCards = useFamilyRoomStore((s) => s.recordCards);
  const endSession = useFamilyRoomStore((s) => s.endSession);

  const session = useMemo(
    () =>
      sessions.find(
        (s) => !signedOut && s.id === sessionId && s.familyId === familyId,
      ) ?? null,
    [sessions, sessionId, familyId, signedOut],
  );
  const personal = session?.cards[me];
  const known = personal?.known ?? 0;
  const total = personal?.total ?? 0;

  if (!session) {
    return (
      <FullScreenPage
        title={t('familyPlus.liveTitle', 'Séance en direct')}
        backPath="/family/session/prepare"
        column="wide"
      >
        <EmptyState
          title={t('familyPlus.sessionNotFound', 'Séance introuvable')}
          description={t(
            'familyPlus.sessionNotFoundDesc',
            'Préparez une séance pour la retrouver ici. Les séances sont conservées sur cet appareil.',
          )}
          actionLabel={t('familyPlus.openSession', 'Ouvrir la séance')}
          onAction={() => navigate('/family/session/prepare')}
        />
      </FullScreenPage>
    );
  }

  const canRecord =
    !signedOut &&
    !!me &&
    session.participants.some((p) => p.name === me) &&
    !session.endedAt;
  const mark = (isKnown: boolean) => {
    if (!canRecord) return;
    recordCards(session.id, me, known + (isKnown ? 1 : 0), total + 1);
  };

  return (
    <FullScreenPage
      title={session.passage}
      subtitle={t('familyPlus.familySession', 'Séance en famille')}
      backPath="/family/session/prepare"
    >
      <div className="space-y-4">
        <SectionCard>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-full bg-surface-tint px-3 py-1 text-xs text-text-secondary">
              {t('familyPlus.localSessionLabel')}
            </span>
            <span className="text-xs text-text-secondary">
              {t('familyPlus.sessionLiveLocalCount', { count: total })}
            </span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-text-secondary">
            {t('familyPlus.sessionLiveLocalHint')}
          </p>
        </SectionCard>

        <SectionCard title={t('familyPlus.myCard', 'Ma carte')}>
          <p className="text-sm text-text-muted">{session.passage}</p>
          <p className="mt-2 text-sm text-text-secondary">
            {t('familyPlus.sessionLivePendingHint')}
          </p>
          <div className="mt-3 flex items-center justify-between text-xs text-text-muted">
            <span className="tabular-nums">
              <bdi dir="ltr">
                {known} / {total}
              </bdi>
            </span>
            <span>
              {session.mode === 'flashcard'
                ? t('familyPlus.modeFlashcard', 'Flashcard')
                : session.mode === 'writing'
                  ? t('familyPlus.modeWriting', 'Écriture')
                  : t('familyPlus.modeMasking', 'Masquage')}
            </span>
          </div>
          <ProgressBar
            className="mt-1.5"
            value={known}
            max={total}
            label={session.passage}
          />
        </SectionCard>

        <p
          id="family-session-action-hint"
          className="text-sm text-text-secondary"
        >
          {t('familyPlus.localSessionActions')}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="outline"
            disabled={!canRecord}
            aria-describedby="family-session-action-hint"
            onClick={() => mark(false)}
          >
            <DuoIcon icon={Cancel} size={16} className="text-error" />
            {t('familyPlus.notKnown', 'Pas su')}
          </Button>
          <Button
            disabled={!canRecord}
            aria-describedby="family-session-action-hint"
            onClick={() => mark(true)}
          >
            <DuoIcon icon={Tick} size={16} />
            {t('familyPlus.known', 'Su')}
          </Button>
        </div>

        <SectionCard title={t('familyPlus.participantsLabel', 'Participants')}>
          <ul className="flex flex-col gap-2">
            {session.participants.map((participant) => (
              <li key={participant.name} className="flex items-center gap-3">
                <MemberAvatar
                  name={participant.name}
                  size={30}
                  muted={participant.state !== 'online'}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-text-primary">
                    {participant.name}
                  </p>
                  <p className="text-xs text-text-muted">
                    {t('familyPlus.localParticipantState')}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </SectionCard>

        <HintNote>{t('familyPlus.localSessionPrivacy')}</HintNote>

        <Button
          variant="outline"
          className="w-full"
          disabled={!session.endedAt && !canRecord}
          aria-describedby="family-session-action-hint"
          onClick={() => {
            if (!session.endedAt) endSession(session.id);
            navigate(`/family/session/summary?sessionId=${session.id}`);
          }}
        >
          {session.endedAt
            ? t('familyPlus.sessionSummaryTitle')
            : t('familyPlus.finishSession', 'Terminer la séance')}
        </Button>
      </div>
    </FullScreenPage>
  );
}
