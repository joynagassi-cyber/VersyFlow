import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  PencilIcon as Pencil,
  LogOutIcon as LogOut,
  UsersIcon as Users,
  GlobeIcon as Globe,
  BookTextIcon as BookText,
  Download01Icon as Download,
  UsersRoundIcon as UsersRound,
  Camera01Icon as Camera,
  CheckIcon as Check,
} from '@/components/ui/solar-icons';
import { ListItem } from '@/components/ui/ListItem';
import { Button } from '@/components/ui/button';
import { ProfileAvatar } from '@/components/profile/ProfileAvatar';
import { useAuthStore } from '@/store/auth-store';
import { useSettingsStore } from '@/store/settings-store';
import { useActiveProfile } from '@/hooks/useActiveProfile';
import { useProfileSyncStore } from '@/store/profile-sync-store';
import { useProfileStore } from '@/store/profile-store';
import { getLearnerProfileRepository } from '@/infrastructure/repository/mode-repositories';
import { getMemorizationService } from '@/services/memorization-service-factory';
import { getFsrsEngine } from '@/services/fsrs-factory';
import { ProgressService } from '@/services/progress-service';
import type { ProgressStats } from '@/services/stats-calculator';
import { cn } from '@/lib/utils';
import { DEFAULT_BIBLE_TRANSLATIONS } from '@/domains/bible/registry';
import { getTranslationDisplayInfo } from '@/services/bible-translation-names';
import { fireAndForget } from '@/lib/fire-and-forget';
import { ProfileCover } from '@/components/profile/ProfileCover';
import { ImageCropperDialog } from '@/components/profile/ImageCropperDialog';
import { readProfileMedia, writeProfileMedia } from '@/services/profile-media';
import { formatProgressLabel } from '@/lib/progress-label';

function StatTile({ value, label }: { value: number | null; label: string }) {
  return (
    <div className="g2 profile-stat">
      <p className="profile-stat-value">{value ?? '–'}</p>
      <p className="profile-stat-label">{label}</p>
    </div>
  );
}

export function ProfileContent() {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const signOut = useAuthStore((s) => s.signOut);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const bibleTranslation = useSettingsStore((s) => s.bibleTranslation);
  const setBibleTranslation = useSettingsStore((s) => s.setBibleTranslation);
  const { activeProfile, profiles } = useActiveProfile();
  const slogan = activeProfile?.slogan;

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(
    () =>
      localStorage.getItem('versyflow:profile:name') ||
      activeProfile?.displayName ||
      user?.display_name ||
      '',
  );

  useEffect(() => {
    if (!localStorage.getItem('versyflow:profile:name') && activeProfile?.displayName && !editing) {
      setName(activeProfile.displayName);
    }
  }, [activeProfile?.displayName, editing]);

  // Photo et couverture vivent exclusivement dans le stockage local de
  // l'appareil (en mode démo : préfixe isolé). Aucune donnée ne quitte
  // l'appareil. Les images sont lues dans IndexedDB (voir profile-media) :
  // la photo apparaît dès que la lecture est faite, sans bloquer l'écran.
  const [photo, setPhoto] = useState('');
  const [photoCrop, setPhotoCrop] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const mediaOwner = user?.userId ?? 'local';

  useEffect(() => {
    let cancelled = false;
    readProfileMedia<string>('avatar', mediaOwner)
      .then((stored) => {
        if (!cancelled) setPhoto(stored ?? '');
      })
      .catch(() => {
        if (!cancelled) setPhoto('');
      });
    return () => {
      cancelled = true;
    };
  }, [mediaOwner]);

  const pickPhoto = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (
      !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
      file.size > 8 * 1024 * 1024
    ) {
      setPhotoError(
        t(
          'settingsPolish.coverFileError',
          'Choisissez une image JPEG, PNG ou WebP de moins de 8 Mo.',
        ),
      );
      return;
    }
    setPhotoError('');
    const reader = new FileReader();
    reader.onload = () => {
      const url = typeof reader.result === 'string' ? reader.result : '';
      if (url) setPhotoCrop(url);
    };
    reader.readAsDataURL(file);
  };

  const saveCroppedPhoto = async (dataUrl: string) => {
    try {
      await writeProfileMedia('avatar', mediaOwner, dataUrl);
      setPhoto(dataUrl);
      setPhotoCrop(null);
      setPhotoError('');
    } catch {
      setPhotoError(t('common.actionFailed', 'L’action a échoué. Réessayez.'));
      setPhotoCrop(null);
    }
  };

  const saveName = () => {
    const trimmed = name.trim();
    localStorage.setItem('versyflow:profile:name', trimmed);
    setName(trimmed);
    setEditing(false);

    if (trimmed && activeProfile?.id) {
      const syncProfiles = useProfileSyncStore.getState().profiles;
      if (syncProfiles.some((p) => p.id === activeProfile.id)) {
        useProfileSyncStore
          .getState()
          .setProfiles(
            syncProfiles.map((p) =>
              p.id === activeProfile.id ? { ...p, displayName: trimmed } : p,
            ),
          );
      }
      const localProfiles = useProfileStore.getState().profiles;
      if (localProfiles.some((p) => p.id === activeProfile.id)) {
        useProfileStore
          .getState()
          .setProfiles(
            localProfiles.map((p) =>
              p.id === activeProfile.id ? { ...p, displayName: trimmed } : p,
            ),
          );
      }
      fireAndForget(
        getLearnerProfileRepository().update(activeProfile.id, {
          displayName: trimmed,
        }),
        'profile:rename',
      );
    }
  };

  const [stats, setStats] = useState<ProgressStats | null>(null);
  // « — » ne dit pas POURQUOI il n'y a pas de chiffre. Les tuiles restent
  // muettes pendant le chargement (c'est voulu : ni zéro, ni faux chiffre),
  // mais un échec doit se voir, sinon on croit à une absence de données.
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsFailed, setStatsFailed] = useState(false);
  const [statsAttempt, setStatsAttempt] = useState(0);
  const profileId = activeProfile?.id ?? 'default';

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setStatsFailed(false);
      setStatsLoading(true);
      try {
        const service = getMemorizationService(profileId);
        const progress = new ProgressService(service, getFsrsEngine(), undefined, profileId);
        const data = await progress.getStats();
        if (!cancelled) setStats(data);
      } catch {
        if (!cancelled) {
          setStats(null);
          setStatsFailed(true);
        }
      } finally {
        if (!cancelled) setStatsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [profileId, statsAttempt]);

  const displayName = name || activeProfile?.displayName || user?.display_name || '';
  const hasPhoto = photo.startsWith('data:image/');
  const translationInfo = getTranslationDisplayInfo(bibleTranslation);

  // La bascule rapide ne propose que des traductions LIVRÉES. Elle offrait
  // `ostervald`, dont le dataset n'est pas versionné : un tap suffisait à
  // mettre l'application dans un état où chaque lecture de chapitre échoue,
  // et l'écran de réglages n'offrait aucun moyen de revenir.
  const toggleTranslation = () => {
    const shipped = DEFAULT_BIBLE_TRANSLATIONS.filter((t) => t.available).map((t) => t.id);
    if (shipped.length < 2) {
      navigate('/settings/available-translations');
      return;
    }
    const next = shipped.find((id) => id !== bibleTranslation) ?? shipped[0];
    setBibleTranslation(next);
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/auth');
  };

  return (
    <div className="profile-premium space-y-5">
      <ConfirmDialog
        open={confirmSignOut}
        onOpenChange={setConfirmSignOut}
        title={t('nav.signOut', 'Se déconnecter')}
        description={t('profile.confirmSignOut', 'Se déconnecter ?')}
        confirmLabel={t('nav.signOut', 'Se déconnecter')}
        onConfirm={handleSignOut}
      />
      <section className="pf-card" aria-label={t('common.profil', 'Profil')}>
        <ProfileCover owner={mediaOwner} />

        <div className="pf-main">
          <div className="pf-avatar">
            {hasPhoto ? (
              <img
                src={photo}
                alt={displayName || t('common.profil', 'Profil')}
                className="pf-avatar-img"
              />
            ) : (
              <ProfileAvatar
                photo={null}
                name={displayName}
                size={88}
                className="pf-avatar-fallback"
              />
            )}
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="pf-avatar-edit"
              aria-label={t('profile.changePhoto', 'Changer la photo de profil')}
            >
              <DuoIcon icon={Camera} size={16} />
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={pickPhoto}
              className="hidden"
              aria-label={t('profile.changePhoto', 'Changer la photo de profil')}
            />
          </div>

          <div className="pf-id">
            <p className="pf-eyebrow">
              {isAuthenticated
                ? t('profile.connected', 'Connecté')
                : t('profile.localMode', 'Mode local')}
              {' · '}
              {t('profile.activeProfile', 'Profil actif')}
            </p>
            <div className="pf-name-row">
              {editing ? (
                <input
                  value={name}
                  autoFocus
                  onChange={(e) => setName(e.target.value)}
                  onBlur={saveName}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                      saveName();
                    }
                    if (e.key === 'Escape') setEditing(false);
                  }}
                  aria-label={t('profile.setName', 'Définir un nom')}
                  className="pf-name-input"
                />
              ) : (
                <h2 className="display-title pf-name">
                  {displayName || t('profile.setName', 'Définir un nom')}
                </h2>
              )}
              <button
                type="button"
                onClick={() => (editing ? saveName() : setEditing(true))}
                className="pf-name-edit"
                aria-label={
                  editing ? t('common.save', 'Enregistrer') : t('common.edit', 'Modifier')
                }
              >
                <DuoIcon icon={editing ? Check : Pencil} size={16} />
              </button>
            </div>
            <p className="pf-slogan">
              {slogan ||
                t(
                  'profile.defaultSlogan',
                  'Un verset médité chaque jour prend racine durablement.',
                )}
            </p>
            <p className="pf-note">
              {t(
                'profile.localPrivacyNote',
                'Votre photo de profil est conservée sur cet appareil.',
              )}
            </p>
            {photoError ? (
              <p role="alert" className="pf-error">
                {photoError}
              </p>
            ) : null}
          </div>
        </div>
      </section>

      <ImageCropperDialog
        open={Boolean(photoCrop)}
        src={photoCrop}
        aspect={1}
        title={t('profile.changePhoto', 'Changer la photo de profil')}
        maxWidth={512}
        onCancel={() => setPhotoCrop(null)}
        onConfirm={(dataUrl) => void saveCroppedPhoto(dataUrl)}
      />

      {/* ── Stats band ── */}
      {statsFailed && (
        <p className="profile-stats-error" role="alert">
          {t(
            'profile.statsUnavailable',
            'Vos statistiques n’ont pas pu être lues. Vos données sont intactes.',
          )}{' '}
          <button
            type="button"
            className="profile-stats-retry"
            onClick={() => setStatsAttempt((n) => n + 1)}
          >
            {t('common.retry', 'Réessayer')}
          </button>
        </p>
      )}
      {statsLoading && (
        <span className="sr-only" role="status" aria-live="polite">
          {t('progress.loading', 'Chargement des statistiques…')}
        </span>
      )}
      <div
        className="grid grid-cols-2 gap-3 sm:grid-cols-4"
        // L’annonce live ci-dessus est sœur de la grille occupée : les « — »
        // restent de simples valeurs provisoires jusqu’à l’arrivée des chiffres.
        aria-busy={statsLoading}
      >
        <StatTile value={stats?.streakCount ?? null} label={t('progress.streak', 'Série')} />
        {/* Un gabarit qui porte le nombre ne s'affiche pas sans nombre : la
              tuile garde son libellé neutre et sa valeur reste « — » (D15). */}
        <StatTile
          value={stats?.masteredVerses ?? null}
          label={
            stats
              ? formatProgressLabel(
                  t('progress.mastered', 'Maîtrisés'),
                  stats.masteredVerses,
                  i18n.resolvedLanguage || i18n.language,
                )
              : formatProgressLabel(
                  t('progress.mastered', 'Maîtrisés'),
                  2,
                  i18n.resolvedLanguage || i18n.language,
                )
          }
        />
        <StatTile
          value={stats?.totalVerses ?? null}
          label={
            stats
              ? formatProgressLabel(
                  t('progress.versesMemorized', 'Versets mémorisés'),
                  stats.totalVerses,
                  i18n.resolvedLanguage || i18n.language,
                )
              : formatProgressLabel(
                  t('progress.versesMemorized', 'Versets mémorisés'),
                  2,
                  i18n.resolvedLanguage || i18n.language,
                )
          }
        />
        <StatTile value={stats?.dueForReview ?? null} label={t('progress.toReview', 'À réviser')} />
      </div>

      {/* ── Preferences ── */}
      <div className="overflow-hidden rounded-2xl bg-surface shadow-sm">
        <h2 className="px-4 pt-4 text-xs font-bold uppercase tracking-wide text-text-muted">
          {t('profile.preferences', 'Préférences')}
        </h2>
        <div className="mt-2 flex flex-col divide-y divide-[color:var(--color-divider)]">
          <ListItem
            icon={BookText}
            label={t('settings.bibleTranslation', 'Traduction')}
            value={`${translationInfo.abbreviation} · ${translationInfo.name}`}
            onClick={toggleTranslation}
          />
          <ListItem
            icon={Globe}
            label={t('settings.uiLanguage', 'Langue')}
            onClick={() => navigate('/settings/languages')}
            showChevron
          />
          <ListItem
            icon={Users}
            label={t('profile.activeProfile', 'Profil actif')}
            value={displayName || activeProfile?.displayName}
            onClick={() => navigate('/profile/select')}
            showChevron
          />
          <ListItem
            icon={UsersRound}
            label={t('profile.createProfile', 'Créer un profil')}
            onClick={() => navigate('/profile/create')}
            showChevron
          />
          <ListItem
            icon={Users}
            label={t('settings.family', 'Famille active')}
            onClick={() => navigate('/family/home')}
            showChevron
          />
        </div>
      </div>

      {/* ── Actions ── */}
      <div className="flex flex-col gap-3">
        <Button variant="outline" onClick={() => navigate('/settings/backup')}>
          <DuoIcon icon={Download} size={20} />
          {t('settings.exportData', 'Exporter mes données')}
        </Button>
        {profiles.length > 1 && (
          <Button variant="ghost" onClick={() => navigate('/profile/select')}>
            <DuoIcon icon={UsersRound} size={20} />
            {t('profile.manageProfiles', 'Gérer les profils')}
          </Button>
        )}
        {isAuthenticated && (
          <Button
            variant="ghost"
            className={cn('text-error')}
            onClick={() => setConfirmSignOut(true)}
          >
            <DuoIcon icon={LogOut} size={20} />
            {t('nav.signOut', 'Se déconnecter')}
          </Button>
        )}
      </div>
    </div>
  );
}
