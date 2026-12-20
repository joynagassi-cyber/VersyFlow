/**
 * WelcomeStory — la séquence d'accueil, portée depuis les maquettes HTML
 * « Accueil animé » (bureau et mobile) : mêmes mesures, même hiérarchie,
 * même appareillage.
 *
 * Cinq temps, une seule histoire :
 *   0. la courbe de l'oubli se dessine ;
 *   1. une révision au bon moment la redresse ;
 *   2. trois raisons de garder la Parole ;
 *   3. la démonstration dans l'appareil (Bible → Mémoriser → 5 modes) ;
 *   4. l'entrée : préparer son espace ou se connecter.
 *
 * Contraintes tenues :
 *   - `prefers-reduced-motion` : les scènes gardent leur durée, mais aucune
 *     animation ne joue (feuille de style) — le récit reste lisible au lieu
 *     d'être sauté ;
 *   - les actions d'entrée sont disponibles dès la première seconde ;
 *   - le décor est `aria-hidden` : la légende porte le sens ;
 *   - la surface est celle des maquettes (sombre) ; l'accent, lui, suit le
 *     thème de l'utilisateur ;
 *   - la copie vient des dictionnaires `fr`/`en` (voir `welcome-copy.ts`) :
 *     les 43 autres langues lisent l'anglais plutôt qu'un repli français ;
 *   - les textes latins dans une interface RTL portent `dir="auto"` pour que
 *     leur ponctuation reste du bon côté.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useWelcomeCopy } from '@/components/onboarding/welcome-copy';
import { AppIcon } from '@/components/brand/AppIcon';
import {
  EyeIcon,
  EyeOffIcon,
  Cards01Icon,
  PenLineIcon,
  TextFormatIcon,
} from '@/components/ui/solar-icons';

/** Durées (ms) des quatre premiers temps. Le cinquième reste affiché. */
const SCENE_DURATIONS = [4200, 5200, 8200, 18000] as const;
/** Durée d'un mode dans la démonstration. */
const DEMO_STEP = 3000;

const VERSE = 'Ta parole est une lampe à mes pieds, Et une lumière sur mon sentier.';
const VERSE_PARTS = ['Ta parole est une lampe à mes pieds,', 'Et une lumière sur mon sentier.'];
const VERSE_WORDS = VERSE.split(' ');
const MASKED = new Set([1, 4, 10]);

const DEMO_MODES = [
  { key: 'reveal', icon: EyeIcon },
  { key: 'mask', icon: EyeOffIcon },
  { key: 'cards', icon: Cards01Icon },
  { key: 'initials', icon: TextFormatIcon },
  { key: 'write', icon: PenLineIcon },
] as const;

/** Libellés courts des cinq modes, dans l'ordre de `DEMO_MODES`. */
const MODE_LABELS = [
  'welcomeStory.demo.modeReveal',
  'welcomeStory.demo.modeMask',
  'welcomeStory.demo.modeCards',
  'welcomeStory.demo.modeInitials',
  'welcomeStory.demo.modeWrite',
] as const;

function useWideStage() {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia('(min-width: 900px)');
    const sync = () => setWide(query.matches);
    sync();
    query.addEventListener?.('change', sync);
    return () => query.removeEventListener?.('change', sync);
  }, []);
  return wide;
}

/** Met l'appareil à l'échelle de la scène, sans jamais dépasser sa taille réelle. */
function useFit(
  designWidth: number,
  designHeight: number,
  maxScale = 1,
): [React.RefObject<HTMLDivElement>, number] {
  const ref = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(0);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const measure = () => {
      const box = node.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const next = Math.min(maxScale, box.width / designWidth, box.height / designHeight);
      setScale(Math.max(0.2, Math.round(next * 1000) / 1000));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [designWidth, designHeight, maxScale]);

  return [ref, scale];
}

/* ────────────────────────────── La courbe ────────────────────────────── */

function MemoryCurve({ reviewed }: { reviewed: boolean }) {
  const wc = useWelcomeCopy();
  return (
    <svg className="wfs-curve" viewBox="0 0 300 150" role="presentation" aria-hidden="true">
      <path d="M10 8V138H292" fill="none" stroke="var(--wfs-line)" strokeWidth="1.5" />
      <path className="wfs-c-old" pathLength="1" d="M10 20C60 105 140 130 290 138" />
      <path
        className="wfs-c-new"
        pathLength="1"
        d="M10 20Q40 40 70 80L70 30Q105 40 140 65L140 28Q185 40 230 52L230 25Q260 30 290 40"
      />
      {[70, 140, 230].map((cx, index) => (
        <circle
          key={cx}
          className="wfs-c-dot"
          cx={cx}
          cy={[30, 28, 25][index]}
          r="4"
          style={{ transitionDelay: `${reviewed ? 0.6 + index * 0.8 : 0}s` }}
        />
      ))}
      <text x="14" y="14">
        {wc('welcomeStory.axisMemory')}
      </text>
      <text x="10" y="149">
        {wc('welcomeStory.axisToday')}
      </text>
      <text x="292" y="149" textAnchor="end">
        {wc('welcomeStory.axisMonth')}
      </text>
    </svg>
  );
}

/* ─────────────────────── Contenu des écrans simulés ──────────────────── */

function BibleScreen({ compact = false }: { compact?: boolean }) {
  const wc = useWelcomeCopy();
  return (
    <div className="wfs-bible">
      <div className="wfs-bible-col">
        <p className="wfs-bible-translation">LSG</p>
        <h2 className="wfs-bible-book">{wc('welcomeStory.demo.corinthians')}</h2>
        <p className="wfs-bible-chapter">
          {wc('welcomeStory.demo.chapterShort')} <span>10</span>
        </p>
        <p className="wfs-bible-flow">
          {!compact && (
            <>
              <span className="wfs-vs">
                <sup>3</sup>
                {wc('welcomeStory.demo.verse3')}
              </span>{' '}
              <span className="wfs-vs">
                <sup>4</sup>
                {wc('welcomeStory.demo.verse4')}
              </span>{' '}
            </>
          )}
          <span className="wfs-vs is-selected">
            <sup>5</sup>
            {wc('welcomeStory.demo.verse5')}
          </span>{' '}
          {!compact && (
            <span className="wfs-vs">
              <sup>6</sup>
              {wc('welcomeStory.demo.verse6')}
            </span>
          )}
        </p>
      </div>
      <div className="wfs-vbar">
        <div className="wfs-vbar-head">
          <span className="wfs-vbar-ref">
            <i aria-hidden="true" />
            {wc('welcomeStory.demo.reference52')}
          </span>
          <span className="wfs-vbar-cta">{wc('welcomeStory.demo.memorize')}</span>
        </div>
        <div className="wfs-vbar-row">
          <span>{wc('welcomeStory.demo.highlight')}</span>
          <span>{wc('welcomeStory.demo.copy')}</span>
          <span>{wc('welcomeStory.demo.note')}</span>
          <span>{wc('welcomeStory.demo.tag')}</span>
        </div>
      </div>
    </div>
  );
}

function WorkspaceScreen({ stage }: { stage: number }) {
  const wc = useWelcomeCopy();
  const activeMode = Math.max(0, Math.min(4, stage - 1));
  const initials = useMemo(
    () =>
      VERSE_WORDS.map((word) => ({
        cue: word.length <= 2 ? word : word.slice(0, 1).toUpperCase(),
      })),
    [],
  );

  return (
    <div className="wfs-mw">
      <div className="wfs-ws-head">
        <span className="wfs-ws-back" aria-hidden="true">
          ←
        </span>
        <div className="wfs-ws-title">
          <strong>
            {activeMode === 4 ? wc('welcomeStory.writeTitle') : wc('welcomeStory.demo.reference')}
          </strong>
          <span className="wfs-ws-sub">
            <span className="wfs-chip">LSG</span>
            <span>{wc('welcomeStory.demo.newBadge')}</span>
          </span>
        </div>
        <span className="wfs-ws-compare" aria-hidden="true">
          ⇄
        </span>
      </div>

      <div className="wfs-tabs" style={{ ['--m' as string]: activeMode }}>
        {DEMO_MODES.map((mode, index) => (
          <span key={mode.key} className={index === activeMode ? 'is-on' : ''}>
            <mode.icon aria-hidden="true" />
            <em>{wc(MODE_LABELS[index])}</em>
          </span>
        ))}
        <i aria-hidden="true" />
      </div>

      <div className="wfs-view" key={activeMode}>
        {activeMode === 0 && (
          <>
            <p className="wfs-mode-title">{wc('welcomeStory.revealTitle')}</p>
            <p className="wfs-mode-hint">{wc('welcomeStory.revealSub')}</p>
            <p className="wfs-mode-verse">
              {VERSE_PARTS.map((part, index) => (
                <span key={part} className={index === 0 ? 'is-shown' : 'is-hidden'}>
                  {index === 0 ? part : part}
                </span>
              ))}
            </p>
            <span className="wfs-mode-btn">{wc('welcomeStory.demo.revealBlock')}</span>
          </>
        )}

        {activeMode === 1 && (
          <>
            <p className="wfs-mode-title">{wc('welcomeStory.maskTitle')}</p>
            <p className="wfs-mode-hint">{wc('welcomeStory.maskSub')}</p>
            <p className="wfs-mode-verse">
              {VERSE_WORDS.map((word, index) =>
                MASKED.has(index) ? (
                  <span key={`${word}-${index}`} className="wfs-blank">
                    {word}{' '}
                  </span>
                ) : (
                  <span key={`${word}-${index}`}>{word} </span>
                ),
              )}
            </p>
            <span className="wfs-mode-btn">{wc('welcomeStory.demo.check')}</span>
          </>
        )}

        {activeMode === 2 && (
          <>
            <p className="wfs-mode-title">{wc('welcomeStory.cardsTitle')}</p>
            <p className="wfs-mode-hint">{wc('welcomeStory.cardsSub')}</p>
            <div className="wfs-mini-card">
              <small>{wc('welcomeStory.demo.reference')}</small>
              <span>{VERSE}</span>
            </div>
            <div className="wfs-rating">
              {(['gradeAgain', 'gradeHard', 'gradeGood', 'gradeEasy'] as const).map((grade) => (
                <span key={grade} className={grade === 'gradeGood' ? 'is-on' : ''}>
                  {wc(`welcomeStory.demo.${grade}`)}
                </span>
              ))}
            </div>
          </>
        )}

        {activeMode === 3 && (
          <>
            <p className="wfs-mode-title">{wc('welcomeStory.initialsTitle')}</p>
            <p className="wfs-mode-hint">{wc('welcomeStory.initialsSub')}</p>
            <p className="wfs-initials">
              {initials.map((word, index) => (
                <span key={`${word.cue}-${index}`}>{word.cue}</span>
              ))}
            </p>
            <span className="wfs-mode-btn">{wc('welcomeStory.demo.revealText')}</span>
          </>
        )}

        {activeMode === 4 && (
          <>
            <p className="wfs-mode-title">{wc('welcomeStory.writeTitle')}</p>
            <p className="wfs-mode-hint">{wc('welcomeStory.writeSub')}</p>
            <div className="wfs-write">
              <span>{VERSE.slice(0, 42)}</span>
              <i aria-hidden="true" />
            </div>
            <p className="wfs-result">{wc('welcomeStory.demo.result')}</p>
          </>
        )}
      </div>
    </div>
  );
}

/* ─────────────────────────── Les appareils ───────────────────────────── */

const PHONE_W = 414;
const PHONE_H = 868;
const DESK_W = 1304;
/** Cadre + pied + socle, pour que rien ne soit rogné. */
const DESK_H = 880;

function PhoneDevice({ stage }: { stage: number }) {
  const inWorkspace = stage >= 1;
  return (
    <div className="wfs-ph" aria-hidden="true">
      <div className="wfs-screen">
        <i className="wfs-island" />
        <div className="wfs-status">
          <span>9:41</span>
          <span className="wfs-status-icons">
            <i />
            <i />
            <i />
          </span>
        </div>
        <div className="wfs-views">
          <div className={inWorkspace ? 'wfs-view-pane' : 'wfs-view-pane is-on'}>
            <BibleScreen compact />
          </div>
          <div className={inWorkspace ? 'wfs-view-pane is-on' : 'wfs-view-pane'}>
            <WorkspaceScreen stage={stage} />
          </div>
        </div>
        <i className="wfs-home" />
        {!inWorkspace && (
          <span className="wfs-hand" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <rect x="8" y="2" width="4" height="14" rx="2" />
              <rect x="5" y="11" width="15" height="11" rx="5" />
            </svg>
          </span>
        )}
      </div>
    </div>
  );
}

function DesktopDevice({ stage }: { stage: number }) {
  const wc = useWelcomeCopy();
  const inWorkspace = stage >= 1;
  return (
    <div className="wfs-desktop" aria-hidden="true">
      <div className="wfs-dsk-frame">
        <div className="wfs-dsk-screen">
          <aside className="wfs-rail">
            <div className="wfs-rail-brand">
              <span className="wfs-rail-mark">V</span>
              <span className="wfs-rail-text">
                <b>VersyFlow</b>
                <small>{wc('welcomeStory.demo.workspace')}</small>
              </span>
            </div>
            <div className="wfs-rail-new">
              <b>+</b>
              <span>{wc('welcomeStory.demo.newSession')}</span>
            </div>
            <div className="wfs-rail-nav">
              <p className="wfs-rail-group">{wc('welcomeStory.demo.workspace')}</p>
              <span>{wc('welcomeStory.demo.railHome')}</span>
              <span>{wc('welcomeStory.demo.railMemorization')}</span>
              <span className={inWorkspace ? '' : 'is-on'}>
                {wc('welcomeStory.demo.railBible')}
              </span>
              <span>{wc('welcomeStory.demo.railStats')}</span>
              <p className="wfs-rail-group">{wc('welcomeStory.demo.railPractice')}</p>
              <span>{wc('welcomeStory.demo.railRevisions')}</span>
              <span>{wc('welcomeStory.demo.railFamily')}</span>
              <p className="wfs-rail-group">{wc('welcomeStory.demo.railLibrary')}</p>
              <span>{wc('welcomeStory.demo.railSemantic')}</span>
              <span>{wc('welcomeStory.demo.railCollections')}</span>
              <span>{wc('welcomeStory.demo.railSearch')}</span>
            </div>
            <div className="wfs-rail-account">
              <span className="wfs-rail-avatar">ML</span>
              <span className="wfs-rail-text">
                <b>{wc('welcomeStory.demo.localMode')}</b>
                <small>{wc('welcomeStory.demo.onDevice')}</small>
              </span>
            </div>
          </aside>

          <div className="wfs-desk">
            <header className="wfs-desk-head">
              <b>
                {inWorkspace
                  ? wc('welcomeStory.demo.railMemorization')
                  : wc('welcomeStory.demo.railBible')}
              </b>
              <span className="wfs-desk-dots">
                <i />
                <i />
                <i />
              </span>
            </header>
            <div className="wfs-desk-body">
              <main className="wfs-desk-main">
                {inWorkspace ? <WorkspaceScreen stage={stage} /> : <BibleScreen />}
              </main>
              <aside className="wfs-desk-panel">
                <h4>{wc('welcomeStory.demo.comfort')}</h4>
                <p>{wc('welcomeStory.demo.comfortBody')}</p>
                <div className="wfs-panel-row">
                  <span>{wc('welcomeStory.demo.textSize')}</span>
                  <i>−</i>
                  <i>+</i>
                </div>
                <div className="wfs-panel-row">
                  <span>{wc('welcomeStory.demo.lineHeight')}</span>
                  <i>−</i>
                  <i>+</i>
                </div>
                <div className="wfs-panel-row">
                  <span>{wc('welcomeStory.demo.verseNumbers')}</span>
                  <i className="is-toggle" />
                </div>
              </aside>
            </div>
          </div>
        </div>
      </div>
      <span className="wfs-stand" aria-hidden="true" />
      <span className="wfs-base" aria-hidden="true" />
    </div>
  );
}

function StageDevice({ stage, variant }: { stage: number; variant: 'phone' | 'desktop' }) {
  const wide = variant === 'desktop';
  const [ref, scale] = useFit(wide ? DESK_W : PHONE_W, wide ? DESK_H : PHONE_H);

  const width = wide ? DESK_W : PHONE_W;
  const height = wide ? DESK_H : PHONE_H;
  const applied = scale || 0.001;

  return (
    <div className="wfs-stage-fit" ref={ref}>
      <div className="wfs-fit" style={{ width: width * applied, height: height * applied }}>
        <div
          className="wfs-fit-inner"
          style={{
            width,
            height,
            transform: `scale(${applied})`,
            opacity: scale ? 1 : 0,
          }}
        >
          {wide ? <DesktopDevice stage={stage} /> : <PhoneDevice stage={stage} />}
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────── L'histoire ──────────────────────────── */

export function WelcomeStory() {
  const { t } = useTranslation();
  const wc = useWelcomeCopy();
  const wide = useWideStage();
  const [scene, setScene] = useState(0);
  const [demoStage, setDemoStage] = useState(0);
  const [autoDemo, setAutoDemo] = useState(true);
  const [hold, setHold] = useState(false);
  const [run, setRun] = useState(0);

  const reachedFinale = scene >= 4;
  useEffect(() => {
    if (reachedFinale || hold) return;
    let elapsed = 0;
    const remaining = SCENE_DURATIONS.slice(scene);
    const chained = remaining.map((ms, index) => {
      elapsed += ms;
      return window.setTimeout(() => setScene(scene + index + 1), elapsed);
    });
    return () => chained.forEach((timer) => window.clearTimeout(timer));
    // `run` rejoue ; `hold` met en pause ; `scene` fait repartir de la scène courante.
  }, [run, reachedFinale, hold, scene]);

  // Les modes de la démonstration s'enchaînent dans la scène 3, jusqu'au
  // cinquième. Un clic sur un mode arrête l'enchaînement : c'est la personne
  // qui explore, plus une animation qui défile.
  useEffect(() => {
    if (scene !== 3) {
      setDemoStage(0);
      setAutoDemo(true);
      return;
    }
    if (!autoDemo) return;
    const id = window.setInterval(
      () => setDemoStage((value) => (value < 5 ? value + 1 : value)),
      DEMO_STEP,
    );
    return () => window.clearInterval(id);
  }, [scene, autoDemo]);

  const pickMode = (index: number) => {
    setHold(true);
    setAutoDemo(false);
    setDemoStage(index + 1);
  };

  const replay = () => {
    setScene(0);
    setDemoStage(0);
    setAutoDemo(true);
    setHold(false);
    setRun((value) => value + 1);
  };

  const skip = () => {
    setHold(true);
    setScene(4);
  };

  const caption: { title: string; sub: string } =
    scene === 0
      ? {
          title: wc('welcomeStory.curveTitle'),
          sub: wc('welcomeStory.curveSub'),
        }
      : scene === 1
        ? { title: wc('welcomeStory.forget'), sub: '' }
        : scene === 2
          ? {
              title: wc('welcomeStory.whyTitle'),
              sub: '',
            }
          : scene === 3
            ? ([
                {
                  title: wc('welcomeStory.demoTitle'),
                  sub: wc('welcomeStory.demoSub'),
                },
                {
                  title: wc('welcomeStory.revealTitle'),
                  sub: wc('welcomeStory.revealSub'),
                },
                {
                  title: wc('welcomeStory.maskTitle'),
                  sub: wc('welcomeStory.maskSub'),
                },
                {
                  title: wc('welcomeStory.cardsTitle'),
                  sub: wc('welcomeStory.cardsSub'),
                },
                {
                  title: wc('welcomeStory.initialsTitle'),
                  sub: wc('welcomeStory.initialsSub'),
                },
                {
                  title: wc('welcomeStory.writeTitle'),
                  sub: wc('welcomeStory.writeSub'),
                },
              ][demoStage] ?? { title: '', sub: '' })
            : { title: '', sub: '' };

  const finale = scene >= 4;

  return (
    <main className="wfs" data-wide={wide ? 'true' : 'false'} data-scene={scene}>
      <h1 className="page-title sr-only">{t('setup.welcomeTitle')}</h1>

      <header className="wfs-bar">
        <span className="wfs-brand">
          <AppIcon size={22} rounded alt="" />
          <span className="wfs-logo">VersyFlow</span>
        </span>
        {!finale && (
          <button
            type="button"
            className="wfs-ghost touch-target"
            aria-pressed={hold}
            onClick={() => setHold((value) => !value)}
          >
            {hold ? wc('welcomeStory.resume') : wc('welcomeStory.pause')}
          </button>
        )}
      </header>

      <section className="wfs-stage" aria-hidden="true">
        {scene <= 1 && <MemoryCurve reviewed={scene >= 1} />}

        {scene === 2 && (
          <div className="wfs-why">
            {[wc('welcomeStory.why1'), wc('welcomeStory.why2'), wc('welcomeStory.why3')].map(
              (line, index) => (
                <p key={line} dir="auto" style={{ animationDelay: `${0.4 + index * 1.9}s` }}>
                  {line}
                </p>
              ),
            )}
          </div>
        )}

        {scene >= 3 && (
          <StageDevice stage={scene === 3 ? demoStage : 4} variant={wide ? 'desktop' : 'phone'} />
        )}
      </section>

      <section className="wfs-side">
        <div className="wfs-caption" aria-live="polite">
          {finale ? (
            <div className="wfs-finale" key={`finale-${run}`}>
              <p className="wfs-cap" dir="auto">
                {wc('welcomeStory.finale')}
              </p>
              <p className="wfs-capsub">{t('setup.welcomeDescription')}</p>
            </div>
          ) : (
            <div className="wfs-caption-text" key={`${scene}-${demoStage}`}>
              <p className="wfs-cap" dir="auto">
                {caption.title}
              </p>
              {caption.sub ? (
                <p className="wfs-capsub" dir="auto">
                  {caption.sub}
                </p>
              ) : null}
            </div>
          )}

          <div className="wfs-prog" key={`prog-${run}`}>
            {[...SCENE_DURATIONS, null].map((duration, index) => (
              <b key={index}>
                <i
                  className={index < scene || finale ? 'is-done' : index === scene ? 'is-live' : ''}
                  style={
                    index === scene && !finale
                      ? {
                          animationDuration: `${duration}ms`,
                          animationPlayState: hold ? 'paused' : 'running',
                        }
                      : undefined
                  }
                />
              </b>
            ))}
          </div>
        </div>

        <div className="wfs-actions">
          {scene === 3 && (
            <div className="wfs-modes" role="group" aria-label={wc('welcomeStory.demoTitle')}>
              {DEMO_MODES.map((mode, index) => (
                <button
                  key={mode.key}
                  type="button"
                  className={demoStage === index + 1 ? 'is-on' : ''}
                  aria-pressed={demoStage === index + 1}
                  onClick={() => pickMode(index)}
                >
                  <span>{wc(MODE_LABELS[index])}</span>
                </button>
              ))}
            </div>
          )}
          <Link className="wfs-cta" to="/auth/signup">
            {t('setup.begin')}
          </Link>
          <div className="wfs-links">
            <Link className="wfs-ghost" to="/auth/login">
              {t('setup.returning')}
            </Link>
            {finale ? (
              <button type="button" className="wfs-ghost" onClick={replay}>
                {wc('welcomeStory.replay')}
              </button>
            ) : (
              <button type="button" className="wfs-ghost" onClick={skip}>
                {t('common.skip', 'Passer')}
              </button>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}

export default WelcomeStory;
