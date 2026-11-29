// Storage isolation must run before persisted stores are evaluated.
import '@/dev/mock/install-isolation';
// En mode mock, toute requête hors origine est refusée AVANT de partir : le
// frontend ne peut pas joindre le backend, même par accident. Installé avant
// tout autre module pour intercepter les clients créés à l'import.
import { loadScriptFont } from '@/i18n/script-fonts';
import { installNetworkGuard } from '@/dev/network-guard';

installNetworkGuard();
// Pose `html[data-platform]` AVANT le premier rendu : c'est ce qui allume la
// cible tactile de 48 dp sur Android (playbook D03) et rien sur un ordinateur.
import { installTouchPlatform } from '@/lib/touch-platform';
import { restoreOnboardingCompletion } from '@/onboarding/completion';
import { useOnboardingCompleted } from '@/hooks/useOnboardingCompleted';
import { readOnboardingProgress } from '@/onboarding/progress';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { IonApp } from '@ionic/react';
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Outlet,
  useNavigate,
  useLocation,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import { Suspense, lazy, useEffect } from 'react';
import '@/styles/globals.css';
import { RouteFallback } from '@/components/ui/RouteSkeletons';
import '@/styles/tweakcn-presets.css';
import '@/styles/vendored-themes.css';
import '@/styles/gradients.css';

// Serif font bundle for bible text (referenced by `--vf-font-bible` and
// `tokens.typography.bible = 'Source Serif 4'`). Self-hosted — no network
// fetch, works offline. Other @fontsource packages are available for
// theme font choices (playfair-display, lora, merriweather, etc.) but
// are not imported by default — add them on demand when a theme
// references a specific one.
import '@fontsource/source-serif-4/400.css';
import '@fontsource/source-serif-4/400-italic.css';
import '@fontsource/source-serif-4/600.css';
import '@fontsource/source-serif-4/700.css';

// Polices du thème par défaut (`lara-red`) : Inter pour l'interface, Noto
// Serif Georgian pour les titres, JetBrains Mono pour le code. Servies par
// @fontsource (woff2 embarqués, aucun appel réseau) et limitées aux sous-
// ensembles réellement utilisés pour ne pas gonfler le bundle.
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
// Cover Latin diacritics (including Yoruba/Vietnamese) and Cyrillic locally.
import '@fontsource/inter/latin-ext-400.css';
import '@fontsource/inter/latin-ext-500.css';
import '@fontsource/inter/latin-ext-600.css';
import '@fontsource/inter/latin-ext-700.css';
import '@fontsource/inter/cyrillic-400.css';
import '@fontsource/inter/cyrillic-500.css';
import '@fontsource/inter/cyrillic-600.css';
import '@fontsource/inter/cyrillic-700.css';
import '@fontsource/inter/cyrillic-ext-400.css';
import '@fontsource/inter/cyrillic-ext-500.css';
import '@fontsource/inter/cyrillic-ext-600.css';
import '@fontsource/inter/cyrillic-ext-700.css';
import '@fontsource/noto-serif-georgian/latin-400.css';
import '@fontsource/noto-serif-georgian/georgian-400.css';
import '@fontsource/jetbrains-mono/latin-400.css';

// Lazy loaded route pages
// Eager shell: navigation must not disappear while a screen chunk loads.
import TabLayout from '../app/(tabs)/_layout';
const HomePage = lazy(() => import('../app/(tabs)/index'));
const MemorizationHome = lazy(() => import('../app/(tabs)/memorization'));
const ExplorePage = lazy(() => import('../app/(tabs)/explore'));
const ProgressPage = lazy(() => import('../app/(tabs)/progress'));
const SettingsPage = lazy(() => import('../app/(tabs)/settings'));
const AuthLogin = lazy(() => import('../app/(tabs)/auth/login'));
const AuthSignup = lazy(() => import('../app/(tabs)/auth/signup'));
const AuthIndex = lazy(() => import('../app/(tabs)/auth'));
const SplashScreen = lazy(() => import('../app/splash'));
const NotFound = lazy(() => import('../app/+not-found'));

// Onboarding
const OnboardingLayout = lazy(() => import('../app/onboarding/_layout'));
const OnboardingWelcome = lazy(() => import('../app/onboarding/welcome'));
const OnboardingJourney = lazy(() => import('../app/onboarding/journey'));
const OnboardingLanguage = lazy(
  () => import('../app/onboarding/language-select'),
);
const OnboardingTranslation = lazy(
  () => import('../app/onboarding/translation-select'),
);
const OnboardingFsrs = lazy(
  () => import('../app/onboarding/fsrs-introduction'),
);
const OnboardingSessionConfig = lazy(
  () => import('../app/onboarding/session-config'),
);
const OnboardingReminderConfig = lazy(
  () => import('../app/onboarding/reminder-config'),
);

// Bible
const BibleExplorer = lazy(() => import('../app/bible/explorer'));

// Memorization
const MemorizationSession = lazy(() => import('../app/memorization/session'));
const MemorizationFlashcard = lazy(
  () => import('../app/memorization/flashcard'),
);
const MemorizationConfirm = lazy(() => import('../app/memorization/confirm'));
const MemorizationWorkspace = lazy(
  () => import('../app/memorization/workspace'),
);

// Review
const ReviewQueue = lazy(() => import('../app/review/queue'));
const ReviewSession = lazy(() => import('../app/review/session'));
const ReviewSummary = lazy(() => import('../app/review/summary'));
const ReviewCalendar = lazy(() => import('../app/review/calendar'));
const ReviewHistory = lazy(() => import('../app/review/History'));

// Family
const FamilyHome = lazy(() => import('../app/family/home'));
const FamilyMembers = lazy(() => import('../app/family/members'));
const FamilyInvite = lazy(() => import('../app/family/invite'));
const FamilyJoin = lazy(() => import('../app/family/join'));
const FamilyPresentation = lazy(() => import('../app/family/presentation'));
const FamilyCreate = lazy(() => import('../app/family/create'));
const FamilyProfile = lazy(() => import('../app/family/profile'));
const FamilyMember = lazy(() => import('../app/family/member'));
const FamilyLeaderboard = lazy(() => import('../app/family/leaderboard'));
const FamilyPoints = lazy(() => import('../app/family/points'));
const FamilyChallenges = lazy(() => import('../app/family/challenges/index'));
const FamilyChallengeNew = lazy(() => import('../app/family/challenges/new'));
const FamilyChallengeDetail = lazy(
  () => import('../app/family/challenges/detail'),
);
const FamilyChallengeResults = lazy(
  () => import('../app/family/challenges/results'),
);
const FamilySettings = lazy(() => import('../app/family/settings'));
const FamilySessionPrepare = lazy(
  () => import('../app/family/session/prepare'),
);
const FamilySessionLive = lazy(() => import('../app/family/session/live'));
const FamilySessionSummary = lazy(
  () => import('../app/family/session/summary'),
);
const FamilyActivity = lazy(() => import('../app/family/activity'));
const FamilySync = lazy(() => import('../app/family/sync'));
const NotesPage = lazy(() => import('../app/notes'));

// Settings sub-pages
const SettingsLanguages = lazy(() => import('../app/settings/languages'));
const SettingsAppearance = lazy(() => import('../app/settings/appearance'));
const SettingsBackup = lazy(() => import('../app/settings/backup'));
const SettingsAbout = lazy(() => import('../app/settings/about'));
const SettingsPrivacy = lazy(() => import('../app/settings/privacy'));
const SettingsSession = lazy(() => import('../app/settings/session'));
const SettingsReminders = lazy(() => import('../app/settings/reminders'));
const SettingsIndex = lazy(() => import('../app/settings/index'));
const SettingsAvailableTranslations = lazy(
  () => import('../app/settings/available-translations'),
);
const SettingsThemePicker = lazy(() => import('../app/settings/theme-picker'));
const SettingsNavigation = lazy(() => import('../app/settings/navigation'));
const SettingsData = lazy(() => import('../app/settings/data'));

// Misc deep pages
const SearchPage = lazy(() => import('../app/search/index'));
const NotificationsPage = lazy(() => import('../app/notifications'));
const MasteryPage = lazy(() => import('../app/mastery/index'));
const AchievementsPage = lazy(() => import('../app/achievements/index'));
const AnalyticsDashboard = lazy(() => import('../app/analytics/dashboard'));
const ProfileIndex = lazy(() => import('../app/profile/index'));
const ProfileCreate = lazy(() => import('../app/profile/create'));
const ProfileSelect = lazy(() => import('../app/profile/select'));
const CollectionsPage = lazy(() => import('../app/collections/index'));
const ComparisonTranslation = lazy(
  () => import('../app/comparison/translation'),
);
const ComparisonResult = lazy(() => import('../app/comparison/result'));
const MemorizationStart = lazy(() => import('../app/memorization/start'));
const MemoryFlashcard = lazy(() => import('../app/memory/flashcard'));
const MemoryRecallWriting = lazy(() => import('../app/memory/recall-writing'));
// Semantic tree views (LOCAL_ONLY semantic store, tree UI — P0.2)
const SemanticIndex = lazy(() => import('../app/semantic/index'));
const SemanticConcept = lazy(() => import('../app/semantic/concept'));
const SemanticVerse = lazy(() => import('../app/semantic/verse'));
const SemanticCommunity = lazy(() => import('../app/semantic/community'));
// Dev panel (mock-mode testing: seed / reset / local API)
const DevPanel = lazy(() => import('../app/dev/index'));
const SemanticTags = lazy(() => import('../app/semantic/tags'));
const SemanticTagNew = lazy(() => import('../app/semantic/tags/new'));
const SemanticTree = lazy(() => import('../app/semantic/tree'));
const SemanticNode = lazy(() => import('../app/semantic/node'));
const SemanticSuggestions = lazy(() => import('../app/semantic/suggestions'));
const SemanticReview = lazy(() => import('../app/semantic/review'));
const SemanticAttach = lazy(() => import('../app/semantic/attach'));
const SemanticData = lazy(() => import('../app/semantic/data'));

/**
 * Laboratoire de prévisualisation — **développement uniquement**.
 *
 * Le `import()` est dans une branche que Vite remplace par `false` en
 * production : le module, la route et les iframes n'existent pas dans le
 * bundle livré (vérifié par `grep` sur `www/assets` après `npm run build`).
 */
const ResponsivePreview = import.meta.env.DEV
  ? lazy(() => import('../app/__dev/responsive-preview'))
  : null;

/**
 * Laboratoire des boutons duotone — **développement uniquement**.
 *
 * Il sert à trancher une question d'affichage (quelle règle de couleur pour
 * les icônes) en la voyant, pas en la décrivant. Même garde que le
 * laboratoire responsive : le module n'entre pas dans le bundle livré.
 */
const DuotoneLab = import.meta.env.DEV
  ? lazy(() => import('../app/__dev/duotone-lab'))
  : null;

/**
 * Laboratoire des icônes pleines + pastille d'état — **développement
 * uniquement**. Il sert à VALIDER avant de propager aux 457 appels : on y voit
 * les trois états sur les vraies barres, et la pastille sous six accents.
 */
const IconPillLab = import.meta.env.DEV
  ? lazy(() => import('../app/__dev/icon-pill'))
  : null;

/**
 * Raccourci vers le laboratoire, également **développement uniquement** : sans
 * lui, il fallait connaître l'URL par cœur pour voir les coques d'appareils.
 */
const DevLabShortcut = import.meta.env.DEV
  ? lazy(() => import('../src/dev/lab-shortcut'))
  : null;

import i18next, { initI18next } from '@/i18n/i18next-init';
import {
  initializeSettingsStore,
  useSettingsStore,
} from '@/store/settings-store';
import {
  initializeAppearanceStore,
  useAppearanceStore,
} from '@/store/appearance-store';
import { initializeUiStore } from '@/store/ui-store';
import { ThemeManager } from '@/components/ThemeManager';
import ErrorBoundary from '@/components/ErrorBoundary';
import { ToastProvider } from '@/components/ui/toast';
import { useAuthStore } from '@/store/auth-store';
import { useFamilySyncBridge } from '@/hooks/useFamilySyncBridge';
import { useProfileSyncBridge } from '@/hooks/useProfileSyncBridge';
import { attachSyncCompletionHandlers } from '@/services/sync-completion-service';
import { wireAppTelemetry } from '@/services/app-telemetry-wiring';
import { wireStreakCoordinator } from '@/services/streak-wiring';
import { notificationService } from '@/services/notification-service';
import type { MemorizationRecord } from '@/domains/memorization/entities';
import {
  isRTL,
  DEFAULT_LANGUAGE,
  normalizeLocaleCode,
} from '@/domains/i18n/config';
import { isMockMode } from '@/dev/mode';
import { bootstrapDevBackend } from '@/dev/bootstrap';
import { recordTestEvent } from '@/dev/local-backend';

// Initialize i18n + boot-time one-shot wiring (sync status,
// telemetry listener + periodic flush, streak event-driven writer).
//
// The three `initialize*Store()` calls below hydrate the settings,
// appearance and ui Zustand stores asynchronously (MmkvStorage →
// localStorage reads) BEFORE React's first render. This is required
// for `RootRedirect` to read the persisted `versyflow:onboarding:completed`
// flag before the first route evaluation: otherwise the router always
// lands on `/onboarding/welcome` on a hard reload, because the Zustand
// store still holds its default `onboardingCompleted: false` at the
// moment `Navigate` fires, and the router does not re-evaluate the `/`
// redirect after it has pushed to a sub-route. The reads are
// localStorage-backed (MmkvStorage), so they resolve in <1 ms on the
// deployed SPA host and add no perceptible startup cost.
/**
 * Module de prévisualisation, chargé **à la demande** et seulement dans une
 * frame ouverte par `preview-frame.html` (`window.__VF_PREVIEW_ROLE__`).
 *
 * Une double barrière empêche sa présence en production :
 *  1. `import.meta.env.DEV` est remplacé par `false` au build, donc tout le
 *     corps ci-dessous — y compris le `import()` — est éliminé ;
 *  2. la frame doit avoir été marquée par `preview-frame.html`, fichier absent
 *     du build.
 */
type PreviewModule = typeof import('@/dev/preview-session');
let previewModule: PreviewModule | null = null;

function isPreviewFrame(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.__VF_PREVIEW_ROLE__ === 'string'
  );
}

async function loadPreviewModule(): Promise<PreviewModule | null> {
  if (!import.meta.env.DEV) return null;
  if (!isPreviewFrame()) return null;
  const module = await import('@/dev/preview-session');
  previewModule = module;
  return module;
}

const bootStoresPromise = (async () => {
  // Cadre de prévisualisation : le stockage est déjà en mémoire (posé par
  // `preview-frame.html`), on y sème le jeu de démonstration AVANT toute
  // hydratation — sinon les stores partiraient sur l'onboarding ou sans
  // profil — et on place l'URL sur l'écran demandé avant le montage du
  // routeur. Aucun effet hors prévisualisation, aucun effet en production.
  const preview = await loadPreviewModule();
  if (preview?.isPreviewRequest()) {
    preview.seedPreviewStorage();
    preview.applyInitialPath();
  }

  // Mock mode: seed the in-browser test database and announce the active
  // backend BEFORE the first render, so every screen has data immediately.
  // (No-op in live mode and inside the preview frame, which has its own seed.)
  bootstrapDevBackend();

  await initI18next();
  const activeLanguage = normalizeLocaleCode(
    i18next.language ?? DEFAULT_LANGUAGE,
  );
  document.documentElement.dir = isRTL(activeLanguage) ? 'rtl' : 'ltr';
  await Promise.all([
    initializeSettingsStore(),
    initializeAppearanceStore(),
    initializeUiStore(),
    useAuthStore.persist.rehydrate(),
  ]);
  // Never treat the old local identity or a stale persisted flag as a session
  // for a new onboarding. Existing completed installations are not migrated.
  if (
    !useSettingsStore.getState().onboardingCompleted &&
    useAuthStore.getState().isAuthenticated
  ) {
    await useAuthStore.getState().checkSession();
  }
  restoreOnboardingCompletion(useAuthStore.getState().user?.userId);
  // Sync-side wiring runs after the stores are hydrated so the
  // `initializeSettingsStore()` side-effects above (language sync,
  // persisted flag restore) have already landed in the Zustand state.
  attachSyncCompletionHandlers();
  wireAppTelemetry();
  wireStreakCoordinator();
  wireSessionRefresh();
  if (!isMockMode()) {
    void scheduleBootReminders().catch((error: unknown) =>
      console.warn('[reminders] Échec de programmation', error),
    );
  }
})();

/** Boot-time reminder scheduling with the notification body translated in
 *  the active UI language and the reminder config read from the store —
 *  the service itself stays dependency-injected (no store/i18next access). */
async function scheduleBootReminders() {
  const { reminderEnabled, reminderFrequency, reminderTime } =
    useAppearanceStore.getState();
  await notificationService.scheduleDailyReminders(
    {
      enabled: reminderEnabled,
      frequency: reminderFrequency,
      time: reminderTime,
    },
    i18next.t('reminders.notificationBody', 'Temps de révision !'),
  );
}

/** Periodic session refresh: re-checks and
 *  refreshes the auth session periodically so long-lived webview/native
 *  sessions don't expire unnoticed. No-op when signed out. */
function wireSessionRefresh() {
  const REFRESH_EVERY_MS = 10 * 60 * 1000;
  setInterval(() => {
    const { isAuthenticated, refreshSession } = useAuthStore.getState();
    if (isAuthenticated) void refreshSession();
  }, REFRESH_EVERY_MS);
}

/** Guard: redirects to onboarding if it hasn't been completed yet */
function RequireOnboarded() {
  const onboardingCompleted = useOnboardingCompleted();
  if (!onboardingCompleted) {
    return <Navigate to="/onboarding/welcome" replace />;
  }
  return <Outlet />;
}

/** The welcome is public; every subsequent onboarding step requires a real session. */
function RequireOnboardingAuth() {
  const authenticated = useAuthStore((s) => s.isAuthenticated);
  const completed = useOnboardingCompleted();
  if (completed) return <Navigate to="/tabs/home" replace />;
  return authenticated ? (
    <Outlet />
  ) : (
    <Navigate to="/onboarding/welcome" replace />
  );
}

/** Root redirect: onboarding or home depending on completion state */
function RootRedirect() {
  const onboardingCompleted = useOnboardingCompleted();
  const user = useAuthStore((s) => s.user);
  const authenticated = useAuthStore((s) => s.isAuthenticated);
  return (
    <Navigate
      to={
        onboardingCompleted
          ? '/tabs/home'
          : authenticated
            ? readOnboardingProgress(user?.userId)
            : '/onboarding/welcome'
      }
      replace
    />
  );
}

/** Applies RTL/LTR document direction whenever the i18n language changes */
function DirSync() {
  useEffect(() => {
    const apply = () => {
      const lng = normalizeLocaleCode(i18next.language ?? DEFAULT_LANGUAGE);
      document.documentElement.dir = isRTL(lng) ? 'rtl' : 'ltr';
      document.documentElement.lang = lng;
      void loadScriptFont(lng).catch((error) =>
        console.warn('[i18n] Script font unavailable', error),
      );
    };
    apply();
    i18next.on('languageChanged', apply);
    return () => {
      i18next.off('languageChanged', apply);
    };
  }, []);
  return null;
}

/**
 * Records in-app navigation in mock mode (`nav.visit` events) so a manual
 * test session can be replayed step by step from the local dashboard.
 * No-op in live mode.
 */
function DevRouteRecorder() {
  const location = useLocation();
  useEffect(() => {
    if (!isMockMode()) return;
    recordTestEvent('nav.visit', {
      path: location.pathname,
      search: location.search,
    });
  }, [location.pathname, location.search]);
  return null;
}

/** Mounts the storage → store bridges for family & profile data.
 *  Activated whenever the user is authenticated; the bridges are
 *  offline-safe and re-sync on the `initialized` event. */
function SyncBridges() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const enabled = isAuthenticated || isMockMode();
  useFamilySyncBridge(enabled);
  useProfileSyncBridge(enabled);
  return null;
}

/** Auth gate with navigation handlers */
function AuthGateRoute() {
  return <AuthIndex />;
}

/** Splash that continues to the root redirect on finish */
function SplashRoute() {
  const navigate = useNavigate();
  return <SplashScreen onFinish={() => navigate('/', { replace: true })} />;
}

/** Comparison result — needs session data via router state */
function ComparisonResultRoute() {
  const location = useLocation();
  const state = location.state as {
    record?: MemorizationRecord;
    userAnswer?: string;
  } | null;
  if (!state?.record || !state?.userAnswer) {
    return <Navigate to="/comparison/translation" replace />;
  }
  return (
    <ComparisonResult record={state.record} userAnswer={state.userAnswer} />
  );
}

/**
 * Redirections des routes héritées de la Bible.
 *
 * `app/bible/book.tsx` et `app/bible/chapter.tsx` étaient deux implémentations
 * du même parcours que l'explorateur (mêmes données, mêmes composants, moins
 * d'états). Elles sont supprimées : ces deux chemins — et les query params que
 * `collections` utilisait encore — pointent désormais vers l'explorateur, la
 * seule hiérarchie d'URL Bible. Une URL partagée reste donc valide.
 */
function BibleLegacyRedirect() {
  const params = useParams();
  const [search] = useSearchParams();
  const bookId = params.bookId ?? search.get('book');
  const chapter = params.chapterNumber ?? search.get('chapter');
  const target =
    bookId && chapter !== null && chapter !== undefined
      ? `/bible/explorer/${encodeURIComponent(bookId)}/${encodeURIComponent(chapter)}`
      : bookId
        ? `/bible/explorer/${encodeURIComponent(bookId)}`
        : '/bible/explorer';
  return <Navigate to={target} replace />;
}

function App() {
  return (
    <StrictMode>
      <DirSync />
      <ThemeManager />
      <SyncBridges />
      <BrowserRouter>
        <DevRouteRecorder />
        <IonApp>
          <ErrorBoundary>
            {/*
              Deux frontières, deux questions. Celle-ci répond « quelle forme a
              l'écran demandé ? » : le repli suit la route (lecteur, session,
              liste, tableau de bord, formulaire) au lieu de redessiner
              l'accueil pour les 91 chunks paresseux. Celle de `renderApp`
              répond « l'application est-elle prête ? » et garde `BootSplash`.
            */}
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                <Route path="/" element={<RootRedirect />} />

                {/* Onboarding (public) */}
                <Route path="/onboarding" element={<OnboardingLayout />}>
                  <Route
                    index
                    element={<Navigate to="/onboarding/welcome" replace />}
                  />
                  <Route path="welcome" element={<OnboardingWelcome />} />
                  <Route element={<RequireOnboardingAuth />}>
                    <Route
                      path="language-select"
                      element={<OnboardingLanguage />}
                    />
                    <Route
                      path="journey/:step"
                      element={<OnboardingJourney />}
                    />
                    <Route
                      path="translation-select"
                      element={<OnboardingTranslation />}
                    />
                    <Route
                      path="session-config"
                      element={<OnboardingSessionConfig />}
                    />
                    <Route
                      path="reminder-config"
                      element={<OnboardingReminderConfig />}
                    />
                    <Route
                      path="fsrs-introduction"
                      element={<OnboardingFsrs />}
                    />
                  </Route>
                </Route>

                <Route path="/auth/login" element={<AuthLogin />} />
                <Route path="/auth/signup" element={<AuthSignup />} />

                <Route path="/auth" element={<AuthGateRoute />} />
                {/* All product routes share one persistent shell. */}
                <Route element={<RequireOnboarded />}>
                  <Route element={<TabLayout />}>
                    <Route path="/tabs">
                      <Route
                        index
                        element={<Navigate to="/tabs/home" replace />}
                      />
                      <Route path="home" element={<HomePage />} />
                      <Route
                        path="memorization"
                        element={<MemorizationHome />}
                      />
                      <Route path="explore" element={<ExplorePage />} />
                      <Route path="progress" element={<ProgressPage />} />
                      <Route path="settings" element={<SettingsPage />} />
                    </Route>

                    {/* Auth */}

                    {/* Bible — l'explorateur est piloté par l'URL : chaque vue EST une route.
                  Une seule hiérarchie ; les anciens chemins redirigent (voir
                  `BibleLegacyRedirect`). */}
                    <Route
                      path="/bible"
                      element={<Navigate to="/bible/explorer" replace />}
                    />
                    <Route path="/bible/explorer" element={<BibleExplorer />} />
                    <Route
                      path="/bible/explorer/:bookId"
                      element={<BibleExplorer />}
                    />
                    <Route
                      path="/bible/explorer/:bookId/:chapter"
                      element={<BibleExplorer />}
                    />
                    <Route
                      path="/bible/book"
                      element={<BibleLegacyRedirect />}
                    />
                    <Route
                      path="/bible/book/:bookId"
                      element={<BibleLegacyRedirect />}
                    />
                    <Route
                      path="/bible/chapter"
                      element={<BibleLegacyRedirect />}
                    />
                    <Route
                      path="/bible/chapter/:bookId/:chapterNumber"
                      element={<BibleLegacyRedirect />}
                    />

                    {/* Memorization */}
                    <Route
                      path="/memorization/session"
                      element={<MemorizationSession />}
                    />
                    <Route
                      path="/memorization/flashcard"
                      element={<MemorizationFlashcard />}
                    />
                    <Route
                      path="/memorization/confirm"
                      element={<MemorizationConfirm />}
                    />
                    <Route
                      path="/memorization/workspace"
                      element={<MemorizationWorkspace />}
                    />

                    {/* Review */}
                    <Route path="/review/queue" element={<ReviewQueue />} />
                    <Route path="/review/session" element={<ReviewSession />} />
                    <Route path="/review/summary" element={<ReviewSummary />} />
                    <Route
                      path="/review/calendar"
                      element={<ReviewCalendar />}
                    />
                    <Route path="/review/history" element={<ReviewHistory />} />

                    {/* Family */}
                    <Route path="/family/home" element={<FamilyHome />} />
                    <Route path="/family/members" element={<FamilyMembers />} />
                    <Route path="/family/invite" element={<FamilyInvite />} />
                    <Route path="/family/join" element={<FamilyJoin />} />
                    <Route
                      path="/family/presentation"
                      element={<FamilyPresentation />}
                    />
                    <Route path="/family/create" element={<FamilyCreate />} />
                    <Route path="/family/profile" element={<FamilyProfile />} />
                    {/* Un seul sélecteur de profil : `/profile/select` (profils locaux
                  + membres de la famille en lecture seule). L'URL familiale
                  redirige pour ne pas casser les liens existants. */}
                    <Route
                      path="/family/select-profile"
                      element={<Navigate to="/profile/select" replace />}
                    />
                    <Route
                      path="/family/member/:accountId"
                      element={<FamilyMember />}
                    />
                    <Route
                      path="/family/leaderboard"
                      element={<FamilyLeaderboard />}
                    />
                    <Route path="/family/points" element={<FamilyPoints />} />
                    <Route
                      path="/family/challenges"
                      element={<FamilyChallenges />}
                    />
                    <Route
                      path="/family/challenges/new"
                      element={<FamilyChallengeNew />}
                    />
                    <Route
                      path="/family/challenges/:challengeId"
                      element={<FamilyChallengeDetail />}
                    />
                    <Route
                      path="/family/challenges/:challengeId/results"
                      element={<FamilyChallengeResults />}
                    />
                    <Route
                      path="/family/settings"
                      element={<FamilySettings />}
                    />
                    <Route
                      path="/family/session/prepare"
                      element={<FamilySessionPrepare />}
                    />
                    <Route
                      path="/family/session/live"
                      element={<FamilySessionLive />}
                    />
                    <Route
                      path="/family/session/summary"
                      element={<FamilySessionSummary />}
                    />
                    <Route
                      path="/family/activity"
                      element={<FamilyActivity />}
                    />
                    <Route path="/family/sync" element={<FamilySync />} />

                    {/* Settings sub-pages */}
                    <Route path="/settings" element={<SettingsIndex />} />
                    <Route
                      path="/settings/languages"
                      element={<SettingsLanguages />}
                    />
                    <Route
                      path="/settings/appearance"
                      element={<SettingsAppearance />}
                    />
                    <Route
                      path="/settings/backup"
                      element={<SettingsBackup />}
                    />
                    <Route path="/settings/about" element={<SettingsAbout />} />
                    <Route
                      path="/settings/privacy"
                      element={<SettingsPrivacy />}
                    />
                    <Route
                      path="/settings/session"
                      element={<SettingsSession />}
                    />
                    <Route
                      path="/settings/reminders"
                      element={<SettingsReminders />}
                    />
                    <Route
                      path="/settings/available-translations"
                      element={<SettingsAvailableTranslations />}
                    />
                    <Route
                      path="/settings/theme-picker"
                      element={<SettingsThemePicker />}
                    />
                    <Route
                      path="/settings/navigation"
                      element={<SettingsNavigation />}
                    />
                    <Route path="/settings/data" element={<SettingsData />} />

                    {/* Misc */}
                    <Route path="/search" element={<SearchPage />} />
                    <Route
                      path="/notifications"
                      element={<NotificationsPage />}
                    />
                    <Route path="/notes" element={<NotesPage />} />
                    <Route path="/mastery" element={<MasteryPage />} />
                    <Route
                      path="/achievements"
                      element={<AchievementsPage />}
                    />
                    <Route
                      path="/analytics/dashboard"
                      element={<AnalyticsDashboard />}
                    />
                    <Route path="/profile" element={<ProfileIndex />} />
                    <Route path="/profile/create" element={<ProfileCreate />} />
                    <Route path="/profile/select" element={<ProfileSelect />} />
                    <Route path="/collections" element={<CollectionsPage />} />
                    <Route
                      path="/comparison/translation"
                      element={<ComparisonTranslation />}
                    />
                    <Route
                      path="/comparison/result"
                      element={<ComparisonResultRoute />}
                    />
                    {/* Mémorisation — deux familles, deux rôles, aucun doublon :
                    `memorization/*` conduit la session et l'atelier de méthode,
                    `memory/*` les exercices ciblés (flashcard, écriture). Les
                    anciennes URL gardent un sens : `/memory/start` devient
                    l'atelier de méthode, sans exiger d'état de routeur. */}
                    <Route
                      path="/memorization/start"
                      element={<MemorizationStart />}
                    />
                    <Route
                      path="/memory/start"
                      element={<Navigate to="/memorization/start" replace />}
                    />
                    <Route
                      path="/memory/flashcard"
                      element={<MemoryFlashcard />}
                    />
                    <Route
                      path="/memory/recall-writing"
                      element={<MemoryRecallWriting />}
                    />

                    {/* Semantic tree views */}
                    <Route path="/semantic" element={<SemanticIndex />} />
                    <Route
                      path="/semantic/concept"
                      element={<SemanticConcept />}
                    />
                    <Route path="/semantic/verse" element={<SemanticVerse />} />
                    <Route
                      path="/semantic/community"
                      element={<SemanticCommunity />}
                    />
                    <Route path="/semantic/tags" element={<SemanticTags />} />
                    <Route
                      path="/semantic/tags/new"
                      element={<SemanticTagNew />}
                    />
                    <Route path="/semantic/tree" element={<SemanticTree />} />
                    <Route path="/semantic/node" element={<SemanticNode />} />
                    <Route
                      path="/semantic/suggestions"
                      element={<SemanticSuggestions />}
                    />
                    <Route
                      path="/semantic/review"
                      element={<SemanticReview />}
                    />
                    <Route
                      path="/semantic/attach"
                      element={<SemanticAttach />}
                    />
                    <Route path="/semantic/data" element={<SemanticData />} />
                  </Route>
                </Route>

                {/* Dev panel — reachable without onboarding (mock testing) */}
                <Route path="/dev" element={<DevPanel />} />

                {/* Public routes */}
                {/*
              Laboratoire responsive (dev uniquement) : hors du garde
              d'onboarding, justement pour pouvoir l'ouvrir sans session et
              sans dépendre de l'état persisté d'un vrai utilisateur.
            */}
                {import.meta.env.DEV && ResponsivePreview && (
                  <Route
                    path="/__dev/responsive-preview"
                    element={<ResponsivePreview />}
                  />
                )}

                {import.meta.env.DEV && DuotoneLab && (
                  <Route path="/__dev/duotone" element={<DuotoneLab />} />
                )}

                {import.meta.env.DEV && IconPillLab && (
                  <Route path="/__dev/icon-pill" element={<IconPillLab />} />
                )}

                <Route path="/splash" element={<SplashRoute />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>

            {/* Raccourci de développement vers les coques d'appareils : présent
                sur tous les écrans de l'app, absent du build de production. */}
            {import.meta.env.DEV && DevLabShortcut && <DevLabShortcut />}
          </ErrorBoundary>
          <ToastProvider />
        </IonApp>
      </BrowserRouter>
    </StrictMode>
  );
}

installTouchPlatform();

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('Root element not found');
const root = createRoot(rootElement);

/**
 * Gate React's first render on the boot-time store hydration
 * (`initializeSettingsStore` / `initializeAppearanceStore` /
 * `initializeUiStore`, awaited inside `bootStoresPromise`).
 *
 * Without this gate the router evaluates `/` before the persisted
 * `versyflow:onboarding:completed` flag has reached the Zustand store,
 * so `RootRedirect` always fires `Navigate` to `/onboarding/welcome`
 * on a hard reload — and the router never re-evaluates the `/` route
 * afterwards, so the screen is stuck on onboarding even when the user
 * has already completed it. i18next resources also finish loading in
 * the same async block, so deferring the render there guarantees both
 * the store and the translations are ready before the first paint.
 */
function BootSplash() {
  // Hydration has no known screen shape: do not invent cards or navigation.
  return (
    <div
      className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-6 text-text-primary"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <p className="font-serif text-3xl tracking-wide">VersyFlow</p>
      <p className="text-sm text-text-secondary">
        {i18next.t('reader.openingApp', 'Ouverture de votre espace…')}
      </p>
    </div>
  );
}

/**
 * Warm only common destinations, sequentially and at idle. Flooding every
 * route chunk competed with the active page and made loading timings noisy.
 */
function preloadAllPages() {
  const connection = (
    navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }
  ).connection;
  if (connection?.saveData || /(^|-)2g$/.test(connection?.effectiveType ?? ''))
    return;
  const pages = [
    () => import('../app/(tabs)/index'),
    () => import('../app/bible/explorer'),
    () => import('../app/(tabs)/memorization'),
    () => import('../app/(tabs)/settings'),
  ];
  let index = 0;
  let cancelled = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let idleHandle: number | undefined;
  const load = () => {
    if (cancelled) return;
    if (document.querySelector('.route-scene[data-route-loading]')) {
      timer = setTimeout(schedule, 1000);
      return;
    }
    const next = pages[index++];
    if (!next) return;
    void next()
      .catch(() => {})
      .finally(schedule);
  };
  const schedule = () => {
    if (cancelled || index >= pages.length) return;
    if (typeof requestIdleCallback === 'function')
      idleHandle = requestIdleCallback(load);
    else timer = setTimeout(load, 600);
  };
  schedule();
  return () => {
    cancelled = true;
    if (timer !== undefined) clearTimeout(timer);
    if (idleHandle !== undefined && typeof cancelIdleCallback === 'function')
      cancelIdleCallback(idleHandle);
  };
}

function IdleRouteWarmup() {
  useEffect(preloadAllPages, []);
  return null;
}

let rendered = false;
function renderApp() {
  if (rendered) return;
  rendered = true;
  root.render(
    <I18nextProvider i18n={i18next}>
      <Suspense fallback={<BootSplash />}>
        <App />
        <IdleRouteWarmup />
      </Suspense>
    </I18nextProvider>,
  );
  // Le pont n'est branché que dans une frame de prévisualisation : il relaie
  // la navigation et le thème envoyés par le laboratoire.
  if (import.meta.env.DEV && previewModule?.isPreviewRequest()) {
    previewModule.attachPreviewBridge();
  }
}

// Ne jamais rester sur un écran blanc : si l'initialisation (i18n, stores,
// sync…) traîne ou échoue, on rend quand même l'app après 2 s. Les
// composants ont des littéraux de secours quand i18next n'est pas prêt.
const bootTimeout = new Promise<void>((resolve) => {
  setTimeout(() => {
    console.warn('[boot] Initialisation lente — rendu de secours après 2 s.');
    resolve();
  }, 2000);
});
Promise.race([bootStoresPromise, bootTimeout]).then(
  renderApp,
  (error: unknown) => {
    console.error('Failed to initialise i18n/stores at boot:', error);
    renderApp();
  },
);
