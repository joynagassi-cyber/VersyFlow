import { FamilyMembersSkeleton } from '@/components/ui/ScreenSkeletons';
import { useFamilyParticipants } from '@/hooks/useFamilyParticipants';
/**
 * Famille — Préparation de séance (kit `m15_famille_pr_paration_de_s_ance`).
 *
 * On choisit un passage, un mode (flashcard / écriture / masquage), les
 * participants et le moment. « Ouvrir la séance » crée la séance dans le store
 * puis ouvre l'écran en direct, où chacun avance sur son appareil.
 */

import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  BookOpen01Icon as BookOpen,
  Tick02Icon as Tick,
  Add01Icon as PlusSign,
} from '@/components/ui/solar-icons';
import { FullScreenPage } from '@/components/layout/FullScreenPage';
import { DuoIcon } from '@/components/ui/DuoIcon';
import { Button } from '@/components/ui/button';
import {
  HintNote,
  MemberAvatar,
  SectionCard,
  Segmented,
} from '@/components/family/FamilyKit';
import { useFamilyRoom } from '@/hooks/useFamilyRoom';
import {
  useFamilyRoomStore,
  type SessionMode,
} from '@/store/family-room-store';
import { cn } from '@/lib/utils';

export default function FamilySessionPrepareScreen() {
  const room = useFamilyRoom();
  return <PrepareForm key={room.familyId ?? 'none'} room={room} />;
}
function PrepareForm({ room }: { room: ReturnType<typeof useFamilyRoom> }) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { familyId, members, me, loading, error, reload, signedOut } = room;
  const planSession = useFamilyRoomStore((s) => s.planSession);

  const [passage, setPassage] = useState('');
  const [mode, setMode] = useState<SessionMode>('flashcard');
  const { selected, toggle } = useFamilyParticipants(members);
  const [saveError, setSaveError] = useState(false);
  const lock = useRef(false);

  const canOpen =
    Boolean(familyId) &&
    !signedOut &&
    !loading &&
    !error &&
    selected.length > 0 &&
    passage.trim().length > 0 &&
    passage.trim().length <= 80;

  const open = () => {
    if (!familyId || !canOpen || lock.current) return;
    lock.current = true;
    setSaveError(false);
    try {
      const session = planSession({
        familyId,
        passage: passage.trim(),
        mode,
        startNow: true,
        participants: selected.map((member) => ({
          name: member.name,
          state: 'offline',
        })),
      });
      navigate(`/family/session/live?sessionId=${session.id}`);
    } catch {
      setSaveError(true);
      lock.current = false;
    }
  };

  return (
    <FullScreenPage
      title={t('familyPlus.familySession', 'Séance en famille')}
      subtitle={t('familyPlus.localSessionLabel')}
      backPath="/family/home"
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          open();
        }}
      >
        <SectionCard title={t('familyPlus.passageLabel', 'Passage')}>
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-tint text-primary">
              <DuoIcon icon={BookOpen} size={20} />
            </span>
            <input
              value={passage}
              onChange={(e) => setPassage(e.target.value)}
              maxLength={80}
              placeholder={t('familyPlus.passagePlaceholder', 'Psaumes 23:1-6')}
              aria-label={t('familyPlus.passageLabel', 'Passage')}
              className="min-h-12 min-w-0 flex-1 rounded-xl border border-border bg-background px-4 py-2.5 text-base text-text-primary placeholder:text-text-placeholder focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
        </SectionCard>

        <SectionCard title={t('familyPlus.modeLabel', 'Type de séance')}>
          <Segmented<SessionMode>
            label={t('familyPlus.modeLabel', 'Type de séance')}
            value={mode}
            onChange={setMode}
            options={[
              {
                value: 'flashcard',
                label: t('familyPlus.modeFlashcard', 'Flashcard'),
              },
              {
                value: 'writing',
                label: t('familyPlus.modeWriting', 'Écriture'),
              },
              {
                value: 'masking',
                label: t('familyPlus.modeMasking', 'Masquage'),
              },
            ]}
          />
        </SectionCard>

        <SectionCard
          title={t('familyPlus.participantsLabel', 'Participants')}
          action={
            <span className="text-xs tabular-nums text-text-muted">
              <bdi dir="ltr">
                {selected.length} / {members.length}
              </bdi>
            </span>
          }
        >
          {loading ? (
            <FamilyMembersSkeleton label={t('common.loading')} />
          ) : error ? null : members.length === 0 ? (
            <HintNote>
              {t(
                'familyPlus.noMembersYet',
                'Aucun membre chargé : invitez d’abord la famille.',
              )}
            </HintNote>
          ) : (
            <ul className="flex flex-col gap-2">
              {members.map((member) => {
                const isOnline = selected.some(
                  (value) => value.accountId === member.accountId,
                );
                const isMe = member.name === me;
                return (
                  <li
                    key={member.accountId}
                    className="flex items-center gap-3"
                  >
                    <MemberAvatar
                      name={member.name}
                      size={32}
                      muted={!isOnline}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-text-primary">
                        {member.name}
                        {isMe && (
                          <span className="ms-1 text-2xs font-normal text-text-muted">
                            ({t('familyPlus.you', 'vous')})
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-text-muted">
                        {t('familyPlus.localParticipantState')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggle(member.accountId)}
                      disabled={
                        !member.hasProfile ||
                        members.filter((value) => value.name === member.name)
                          .length !== 1
                      }
                      aria-pressed={isOnline}
                      aria-label={`${isOnline ? t('familyPlus.formSelected') : t('familyPlus.formSelect')} · ${member.name}`}
                      className={cn(
                        'flex min-h-12 items-center gap-1 rounded-full px-2.5 py-1 text-2xs font-semibold transition',
                        isOnline
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-tint text-primary',
                      )}
                    >
                      <DuoIcon icon={isOnline ? Tick : PlusSign} size={16} />
                      {isOnline
                        ? t('familyPlus.formSelected')
                        : t('familyPlus.formSelect')}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>

        <HintNote>
          {t(
            'familyPlus.sessionHint',
            'Chacun mémorise sur son appareil. Les réponses restent ici : il n’y a pas de serveur distant où les envoyer.',
          )}
        </HintNote>

        {error && (
          <div role="alert">
            <p>{t('family.loadFailed')}</p>
            <Button
              type="button"
              variant="outline"
              className="min-h-12"
              onClick={reload}
            >
              {t('common.retry')}
            </Button>
          </div>
        )}
        <p
          id="session-form-hint"
          className="text-sm leading-relaxed text-text-secondary"
        >
          {t('familyPlus.sessionFormRequirements')}
        </p>
        {saveError && (
          <p role="alert" className="text-sm text-error">
            {t('common.actionFailed')}
          </p>
        )}
        <Button
          className="min-h-12 w-full"
          aria-describedby="session-form-hint"
          disabled={!canOpen}
          type="submit"
        >
          {t('familyPlus.openSession', 'Ouvrir la séance')}
        </Button>
      </form>
    </FullScreenPage>
  );
}
