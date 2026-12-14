import {
  Fragment,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type AnimationEvent,
  type CSSProperties,
  type FocusEvent,
  type FormEvent,
  type ReactNode,
} from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  Moon01Icon,
  PauseIcon,
  PlayIcon,
  Sun01Icon,
} from '@/components/ui/solar-icons';
import { isDemoMode } from '@/dev/demo-mode';
import { usePrefersReducedMotion } from '@/lib/motion';
import { loadBibleChapter } from '@/services/bible-text-service';
import { useAppearanceStore } from '@/store/appearance-store';

export interface AuthEditorialScreenProps {
  mode: 'login' | 'signup';
  /** Literal `<h1>...</h1>` slot passed from route file to satisfy shell heading contract. */
  heading: ReactNode;
  subtitle: string;
  submitLabel: string;
  busy: boolean;
  error: string | null;
  statusMessage?: string | null;
  onSubmitCredentials: (email: string, password: string) => Promise<void>;
}

interface LsgVerseTexts {
  psa119_11: string;
  psa119_105: string;
  mat4_4: string;
}

function normalizeLsgQuotation(raw: string): string {
  return raw
    .replace(/^.*?Il est écrit:\s*/i, '')
    .replace(/,\s+Afin\b/g, ', afin')
    .replace(/,\s+Et\b/g, ', et')
    .trim();
}

function isValidEmailAddress(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

/**
 * AuthEditorialScreen — architecture éditoriale plein écran en diptyque (1.15fr / 1fr)
 * avec pile de 3 cartes bibliques (LSG 1910), rotation pilotée par `animationend` CSS
 * et formulaire accessible validé côté client.
 */
export function AuthEditorialScreen({
  mode,
  heading,
  subtitle,
  submitLabel,
  busy,
  error,
  statusMessage,
  onSubmitCredentials,
}: AuthEditorialScreenProps) {
  const { t, i18n } = useTranslation();
  const reducedMotion = usePrefersReducedMotion();
  const carouselId = useId();
  const themeMode = useAppearanceStore((s) => s.themeMode);
  const setThemeMode = useAppearanceStore((s) => s.setThemeMode);

  const isDarkActive = useMemo(() => {
    if (themeMode === 'dark') return true;
    if (themeMode === 'light') return false;
    if (typeof document !== 'undefined') {
      return document.documentElement.dataset.theme === 'dark';
    }
    return false;
  }, [themeMode]);

  const toggleTheme = () => {
    setThemeMode(isDarkActive ? 'light' : 'dark');
  };

  // Load canonical LSG 1910 verses from the app's shipped Bible source (`public/data/bible/lsg/`).
  const [lsgVerses, setLsgVerses] = useState<LsgVerseTexts | null>(null);
  const isFrench = (i18n?.language ?? 'fr').toLowerCase().startsWith('fr');

  useEffect(() => {
    if (!isFrench) return;
    let cancelled = false;
    void Promise.all([loadBibleChapter('lsg', 'psa', 119), loadBibleChapter('lsg', 'mat', 4)])
      .then(([psa119, mat4]) => {
        if (cancelled || !psa119 || !mat4) return;
        const v11 = psa119.verses.find((v) => v.number === 11)?.text;
        const v105 = psa119.verses.find((v) => v.number === 105)?.text;
        const v4 = mat4.verses.find((v) => v.number === 4)?.text;
        if (v11 && v105 && v4) {
          setLsgVerses({
            psa119_11: normalizeLsgQuotation(v11),
            psa119_105: normalizeLsgQuotation(v105),
            mat4_4: normalizeLsgQuotation(v4),
          });
        }
      })
      .catch(() => {
        // Fallback to bundled i18n text when offline fetch is unavailable (e.g. unit tests).
      });
    return () => {
      cancelled = true;
    };
  }, [isFrench]);

  const slides = useMemo(
    () => [
      {
        kicker: t('onboardingJourney.verse1Kicker'),
        text: isFrench && lsgVerses ? lsgVerses.psa119_11 : t('onboardingJourney.verse1Text'),
        ref: t('onboardingJourney.verse1Ref'),
      },
      {
        kicker: t('onboardingJourney.verse2Kicker'),
        text: isFrench && lsgVerses ? lsgVerses.psa119_105 : t('onboardingJourney.verse2Text'),
        ref: t('onboardingJourney.verse2Ref'),
      },
      {
        kicker: t('onboardingJourney.verse3Kicker'),
        text: isFrench && lsgVerses ? lsgVerses.mat4_4 : t('onboardingJourney.verse3Text'),
        ref: t('onboardingJourney.verse3Ref'),
      },
    ],
    [t, isFrench, lsgVerses],
  );

  const [activeSlide, setActiveSlide] = useState(0);
  const [revealKey, setRevealKey] = useState(0);
  const [hasCycled, setHasCycled] = useState(false);
  const [rotationEnabled, setRotationEnabled] = useState(() => !reducedMotion);
  const [docHidden, setDocHidden] = useState(
    () => typeof document !== 'undefined' && document.hidden,
  );
  const [kbdPaused, setKbdPaused] = useState(false);

  const vcRef = useRef<HTMLDivElement | null>(null);
  const pointerInteractionRef = useRef(false);

  useEffect(() => {
    if (reducedMotion) setRotationEnabled(false);
  }, [reducedMotion]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVisibility = () => {
      setDocHidden(document.hidden);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const selectSlide = useCallback((idx: number) => {
    setRotationEnabled(false);
    setActiveSlide(idx);
    setHasCycled(true);
    setRevealKey((k) => k + 1);
  }, []);

  const handleBarAnimationEnd = useCallback(
    (event: AnimationEvent<HTMLSpanElement>) => {
      if (reducedMotion || !rotationEnabled || docHidden || kbdPaused) return;
      if (event.animationName && event.animationName !== 'auth-bar-progress') return;
      setActiveSlide((prev) => (prev + 1) % slides.length);
      setHasCycled(true);
      setRevealKey((k) => k + 1);
    },
    [reducedMotion, rotationEnabled, docHidden, kbdPaused, slides.length],
  );

  const handleStackFocusCapture = useCallback((event: FocusEvent<HTMLDivElement>) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    if (pointerInteractionRef.current) return;
    try {
      if (target.matches(':focus-visible')) {
        setKbdPaused(true);
        setRotationEnabled(false);
      }
    } catch {
      setKbdPaused(true);
      setRotationEnabled(false);
    }
  }, []);

  const handleStackBlurCapture = useCallback((event: FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget as Node | null;
    if (!next || !vcRef.current?.contains(next)) {
      setKbdPaused(false);
    }
  }, []);

  // Form state + accessible client-side validation (§3.5)
  const uid = useId();
  const emailId = `${uid}-email`;
  const emailErrId = `${uid}-email-err`;
  const passwordId = `${uid}-password`;
  const passwordErrId = `${uid}-password-err`;

  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const passwordInputRef = useRef<HTMLInputElement | null>(null);
  const passwordTypedRef = useRef(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [staySignedIn, setStaySignedIn] = useState(true);
  const [emailErrorShown, setEmailErrorShown] = useState(false);
  const [passwordErrorShown, setPasswordErrorShown] = useState(false);
  const [localResetNotice, setLocalResetNotice] = useState<string | null>(null);

  const emailValid = isValidEmailAddress(email);
  const passwordValid = password.length > 0;

  const showEmailError = emailErrorShown && !emailValid;
  const showPasswordError = passwordErrorShown && !passwordValid;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalResetNotice(null);

    if (!emailValid || !passwordValid) {
      if (!emailValid) setEmailErrorShown(true);
      if (!passwordValid) setPasswordErrorShown(true);
      if (!emailValid) {
        emailInputRef.current?.focus();
      } else {
        passwordInputRef.current?.focus();
      }
      return;
    }

    await onSubmitCredentials(email.trim(), password);
  };

  const handleForgotPassword = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    setLocalResetNotice(t('onboardingJourney.forgotPasswordLocalNotice'));
    if (!emailValid) {
      emailInputRef.current?.focus();
    } else {
      passwordInputRef.current?.focus();
    }
  };

  const previousSlide = (activeSlide + slides.length - 1) % slides.length;
  const nextSlide = (activeSlide + 1) % slides.length;

  const whyBlock = (
    <div className="auth-why">
      <h2 className="auth-why-title">{t('onboardingJourney.whyTitle')}</h2>
      <p className="auth-why-copy">
        <strong>{t('onboardingJourney.whyLead')}</strong> {t('onboardingJourney.whyBody')}
      </p>
      <div className="auth-chips">
        <span className="auth-chip">{t('onboardingJourney.chipModes')}</span>
        <span className="auth-chip">{t('onboardingJourney.chipSpaced')}</span>
        <span className="auth-chip">{t('onboardingJourney.chipFamily')}</span>
      </div>
    </div>
  );

  return (
    <div className="auth-editorial-page">
      {/* Bouton Clair/Sombre fixe en haut à droite */}
      <button
        type="button"
        className="auth-top-pill auth-theme-fab"
        onClick={toggleTheme}
        aria-label={t('onboardingJourney.switchTheme')}
        aria-pressed={isDarkActive}
      >
        <DuoIcon icon={isDarkActive ? Moon01Icon : Sun01Icon} size={16} />
        <span>
          {isDarkActive ? t('onboardingJourney.themeDark') : t('onboardingJourney.themeLight')}
        </span>
      </button>

      {/* Panneau éditorial gauche */}
      <aside className="auth-art">
        {/* Motifs géométriques subtils : 4 cercles fins exacts */}
        <svg
          className="auth-motifs"
          viewBox="0 0 600 800"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <g fill="none" stroke="currentColor" strokeWidth="1">
            <circle cx="540" cy="60" r="240" opacity=".5" />
            <circle cx="540" cy="60" r="165" opacity=".38" />
            <circle cx="-40" cy="760" r="290" opacity=".7" />
            <circle cx="310" cy="400" r="195" opacity=".8" />
          </g>
        </svg>

        <div className="auth-art-head">
          <span className="auth-wm">
            {t('common.appName').slice(0, 5)}
            <i>{t('common.appName').slice(5)}</i>
          </span>
        </div>

        {/* Carrousel à trois cartes superposées */}
        <div
          id={carouselId}
          ref={vcRef}
          className="auth-vc"
          role="region"
          aria-roledescription={t('onboardingJourney.carouselRoleDescription')}
          aria-label={t('onboardingJourney.verseDeckLabel')}
          data-doc-hidden={docHidden ? 'true' : undefined}
          data-kbd-paused={kbdPaused ? 'true' : undefined}
          data-reduced-motion={reducedMotion ? 'true' : undefined}
          data-rotation-enabled={rotationEnabled && !reducedMotion ? 'true' : 'false'}
          onPointerDownCapture={() => {
            pointerInteractionRef.current = true;
            setKbdPaused(false);
          }}
          onPointerUpCapture={() => {
            // Reset asynchronously after focus event fires on tap/click
            queueMicrotask(() => {
              pointerInteractionRef.current = false;
            });
          }}
          onKeyDownCapture={(e) => {
            if (e.key === 'Tab' || e.key.startsWith('Arrow')) {
              pointerInteractionRef.current = false;
            }
          }}
          onFocusCapture={handleStackFocusCapture}
          onBlurCapture={handleStackBlurCapture}
        >
          <div
            className="auth-stack"
            aria-live={
              rotationEnabled && !reducedMotion && !docHidden && !kbdPaused ? 'off' : 'polite'
            }
          >
            {slides.map((slide, idx) => {
              const pos = (idx - activeSlide + slides.length) % slides.length;
              const isFront = pos === 0;
              const words = slide.text.trim().split(/\s+/);
              const baseDelay = hasCycled ? '0.42s' : '0s';
              return (
                <article
                  key={idx}
                  id={`${carouselId}-slide-${idx + 1}`}
                  className="auth-card"
                  data-p={pos}
                  role="group"
                  aria-roledescription={t('onboardingJourney.carouselSlideRoleDescription')}
                  aria-label={t('onboardingJourney.carouselSlideLabel', {
                    current: idx + 1,
                    total: slides.length,
                    reference: slide.ref,
                  })}
                  aria-hidden={isFront ? undefined : 'true'}
                >
                  <div className="auth-card-kicker">{slide.kicker}</div>
                  <blockquote
                    key={isFront ? `front-${revealKey}` : `back-${idx}`}
                    className="auth-card-verse"
                    style={
                      isFront
                        ? ({
                            '--d-base': baseDelay,
                            '--word-count': words.length,
                          } as CSSProperties)
                        : undefined
                    }
                  >
                    {isFront
                      ? words.map((w, wIdx) => (
                          <Fragment key={`${wIdx}-${w}`}>
                            <span
                              className="auth-verse-word"
                              style={
                                {
                                  '--i': wIdx,
                                } as CSSProperties
                              }
                            >
                              {w}
                            </span>
                            {wIdx < words.length - 1 ? ' ' : null}
                          </Fragment>
                        ))
                      : slide.text}
                  </blockquote>
                  <div
                    key={isFront ? `ref-${revealKey}` : `ref-b-${idx}`}
                    className="auth-card-ref"
                    style={
                      isFront
                        ? ({
                            '--d-base': baseDelay,
                            '--word-count': words.length,
                          } as CSSProperties)
                        : undefined
                    }
                  >
                    {slide.ref}
                  </div>
                </article>
              );
            })}
          </div>

          <div
            className="auth-carousel-controls"
            role="group"
            aria-label={t('onboardingJourney.carouselControlsLabel')}
          >
            {!reducedMotion ? (
              <button
                type="button"
                className="auth-carousel-btn auth-carousel-rotation"
                aria-label={t(
                  rotationEnabled
                    ? 'onboardingJourney.pauseSlideRotation'
                    : 'onboardingJourney.startSlideRotation',
                )}
                aria-controls={carouselId}
                onClick={() => {
                  setKbdPaused(false);
                  setRotationEnabled((enabled) => !enabled);
                }}
              >
                <DuoIcon icon={rotationEnabled ? PauseIcon : PlayIcon} size={16} />
              </button>
            ) : null}
            <button
              type="button"
              className="auth-carousel-btn"
              aria-label={t('onboardingJourney.previousVerseSlide')}
              aria-controls={`${carouselId}-slide-${previousSlide + 1}`}
              onClick={() => selectSlide(previousSlide)}
            >
              <DuoIcon icon={ChevronLeftIcon} size={20} />
            </button>
            <button
              type="button"
              className="auth-carousel-btn"
              aria-label={t('onboardingJourney.nextVerseSlide')}
              aria-controls={`${carouselId}-slide-${nextSlide + 1}`}
              onClick={() => selectSlide(nextSlide)}
            >
              <DuoIcon icon={ChevronRightIcon} size={20} />
            </button>
          </div>

          <div
            className="auth-bars"
            role="group"
            aria-label={t('onboardingJourney.carouselSlidePickerLabel')}
          >
            {slides.map((slide, idx) => {
              const isActive = idx === activeSlide;
              return (
                <button
                  key={idx}
                  type="button"
                  aria-controls={`${carouselId}-slide-${idx + 1}`}
                  aria-current={isActive ? 'true' : undefined}
                  aria-label={t('onboardingJourney.showVerseSlide', {
                    current: idx + 1,
                    total: slides.length,
                    reference: slide.ref,
                  })}
                  data-active={isActive ? 'true' : 'false'}
                  className="auth-bar-btn"
                  onClick={() => selectSlide(idx)}
                >
                  <span
                    key={isActive ? `fill-${idx}-${revealKey}` : `idle-${idx}`}
                    className="auth-bar-fill"
                    onAnimationEnd={isActive ? handleBarAnimationEnd : undefined}
                  />
                </button>
              );
            })}
          </div>
        </div>

        <div className="auth-why-desktop">{whyBlock}</div>
      </aside>

      {/* Panneau formulaire droit + courbe organique SVG */}
      <div className="auth-form-panel">
        <svg
          className="auth-wave"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M0 0H100V100H0C40 86 58 72 26 56C-6 40 42 26 16 12C10 8 4 4 0 0Z"
            fill="currentColor"
          />
        </svg>

        <main className="onboard-auth auth-form-wrap">
          {heading}
          <p className="auth-sub">{subtitle}</p>

          {isDemoMode ? (
            <p className="auth-demo-note" role="note">
              {t('onboardingJourney.demoNotice')}
            </p>
          ) : null}

          <form
            className="auth-form"
            onSubmit={(e) => {
              void handleSubmit(e);
            }}
            noValidate
          >
            <div className="auth-field">
              <label htmlFor={emailId}>{t('auth.email')}</label>
              <input
                ref={emailInputRef}
                id={emailId}
                aria-label={t('auth.email')}
                className="auth-input"
                name={mode === 'login' ? 'username' : 'email'}
                type="email"
                inputMode="email"
                autoComplete={mode === 'login' ? 'username' : 'email'}
                required
                enterKeyHint="next"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onBlur={() => {
                  if (email.trim().length > 0 && !emailValid) {
                    setEmailErrorShown(true);
                  }
                }}
                placeholder={t('onboardingJourney.emailPlaceholder')}
                aria-invalid={showEmailError ? 'true' : undefined}
                aria-describedby={showEmailError ? emailErrId : undefined}
              />
              {showEmailError ? (
                <p id={emailErrId} role="alert" className="auth-field-hint">
                  {t('onboardingJourney.emailInvalid')}
                </p>
              ) : null}
            </div>

            <div className="auth-field">
              <label htmlFor={passwordId}>{t('onboardingJourney.password')}</label>
              <div className="auth-pw">
                <input
                  ref={passwordInputRef}
                  id={passwordId}
                  aria-label={t('onboardingJourney.password')}
                  className="auth-input auth-input--pw"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  required
                  enterKeyHint="go"
                  value={password}
                  onChange={(e) => {
                    passwordTypedRef.current = true;
                    setPassword(e.target.value);
                  }}
                  onBlur={() => {
                    if (passwordTypedRef.current && !passwordValid) {
                      setPasswordErrorShown(true);
                    }
                  }}
                  placeholder={t('onboardingJourney.passwordPlaceholder')}
                  aria-invalid={showPasswordError ? 'true' : undefined}
                  aria-describedby={showPasswordError ? passwordErrId : undefined}
                />
                <button
                  type="button"
                  className="auth-pw-toggle"
                  aria-pressed={showPassword}
                  aria-label={
                    showPassword
                      ? t('onboardingJourney.hidePassword')
                      : t('onboardingJourney.showPassword')
                  }
                  onClick={() => setShowPassword((v) => !v)}
                >
                  {showPassword
                    ? t('onboardingJourney.hidePassword')
                    : t('onboardingJourney.showPassword')}
                </button>
              </div>
              {showPasswordError ? (
                <p
                  id={passwordErrId}
                  role={showEmailError ? 'status' : 'alert'}
                  className="auth-field-hint"
                >
                  {t('onboardingJourney.passwordRequired')}
                </p>
              ) : null}
            </div>

            {mode === 'login' ? (
              <div className="auth-row">
                <label className="auth-remember">
                  <input
                    type="checkbox"
                    checked={staySignedIn}
                    onChange={(e) => setStaySignedIn(e.target.checked)}
                  />
                  <span>{t('onboardingJourney.staySignedIn')}</span>
                </label>
                <a
                  href="#forgot-password"
                  className="auth-forgot-link"
                  onClick={handleForgotPassword}
                >
                  {t('onboardingJourney.forgotPassword')}
                </a>
              </div>
            ) : null}

            {error ? (
              <p role="alert" className="auth-alert auth-alert--error">
                {error}
              </p>
            ) : null}
            {statusMessage || localResetNotice ? (
              <p role="status" className="auth-alert auth-alert--ok">
                {statusMessage || localResetNotice}
              </p>
            ) : null}

            <button type="submit" className="auth-submit-btn" disabled={busy}>
              {busy ? (
                <>
                  <span className="auth-spinner" aria-hidden="true" />
                  <span>
                    {mode === 'login'
                      ? t('onboardingJourney.signingIn')
                      : t('onboardingJourney.signingUp')}
                  </span>
                </>
              ) : (
                <span>{submitLabel}</span>
              )}
            </button>
          </form>

          <p className="auth-switch-foot">
            {mode === 'login' ? (
              <>
                {t('onboardingJourney.noAccountPrompt')}{' '}
                <Link to="/auth/signup">{t('onboardingJourney.createAccount')}</Link>
              </>
            ) : (
              <>
                {t('onboardingJourney.hasAccountPrompt')}{' '}
                <Link to="/auth/login">{t('onboardingJourney.signIn')}</Link>
              </>
            )}
          </p>

          <div className="auth-why-mobile">{whyBlock}</div>
        </main>
      </div>
    </div>
  );
}

export default AuthEditorialScreen;
