import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import { UserPlusIcon, AlertCircleIcon } from '@/components/ui/solar-icons';
import { FullScreenPage } from '@/components/layout/FullScreenPage';
import {
  FamilyHubPage,
  MemberRow,
  SectionCard,
} from '@/components/family/FamilyKit';
import { EmptyState } from '@/components/ui/EmptyState';
import { FamilyMembersSkeleton } from '@/components/ui/ScreenSkeletons';
import { useFamilyRoom } from '@/hooks/useFamilyRoom';
import { useAuthStore } from '@/store/auth-store';
import { goBackSafely } from '@/lib/navigation';

export default function FamilyMembersScreen() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { family, members, loading, error, reload, signedOut } =
    useFamilyRoom();
  const meId = useAuthStore((s) => s.user?.userId);
  if (!family || signedOut)
    return (
      <FullScreenPage title={t('family.members', 'Membres')} showBack>
        <div className="screen-column">
          <EmptyState
            title={
              signedOut ? t('family.signedInRequired') : t('family.noFamily')
            }
            description={signedOut ? undefined : t('family.noFamilyHint')}
            actionLabel={
              signedOut ? t('onboardingJourney.signIn') : t('common.back')
            }
            onAction={() =>
              signedOut ? navigate('/auth/login') : goBackSafely(navigate)
            }
          />
        </div>
      </FullScreenPage>
    );
  const roleLabel = (role: string) =>
    t(
      role === 'owner'
        ? 'family.roleOwner'
        : role === 'admin'
          ? 'family.roleAdmin'
          : 'family.roleMember',
    );
  return (
    <FamilyHubPage
      title={t('family.members')}
      subtitle={family.name}
      right={
        <button
          type="button"
          onClick={() => navigate('/family/invite')}
          aria-label={t('family.inviteMember')}
          className="touch-target rounded-full bg-surface-tint text-primary"
        >
          <DuoIcon icon={UserPlusIcon} size={20} />
        </button>
      }
    >
      {loading ? (
        <FamilyMembersSkeleton label={t('common.loading')} />
      ) : error ? (
        <div role="alert">
          <EmptyState
            tone="inline"
            icon={AlertCircleIcon}
            title={t('family.loadFailed')}
            actionLabel={t('common.retry')}
            onAction={reload}
          />
        </div>
      ) : members.length === 0 ? (
        <EmptyState
          icon={UserPlusIcon}
          title={t('family.emptyMembers')}
          description={t('family.emptyMembersHint')}
          actionLabel={t('family.inviteMember')}
          onAction={() => navigate('/family/invite')}
        />
      ) : (
        <SectionCard
          title={t('familyPlus.membersCount', { count: members.length })}
        >
          <ul className="flex flex-col">
            {members.map((m) => (
              <li key={m.accountId}>
                <MemberRow
                  name={m.name}
                  meta={roleLabel(m.role)}
                  highlight={m.accountId === meId}
                  youLabel={t('familyPlus.you')}
                  trailing={
                    m.role === 'owner' || m.role === 'admin' ? (
                      <span className="family-member-role">
                        {roleLabel(m.role)}
                      </span>
                    ) : undefined
                  }
                />
              </li>
            ))}
          </ul>
        </SectionCard>
      )}
    </FamilyHubPage>
  );
}
