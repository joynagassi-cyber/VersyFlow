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
 *   - `prefers-reduced-motion` : la séquence se termine tout de suite ;
 *   - les actions d'entrée sont disponibles dès la première seconde ;
 *   - le décor est `aria-hidden` : la légende porte le sens ;
 *   - aucune couleur littérale : tout vient des jetons du thème actif.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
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

const VERSE =
  'Ta parole est une lampe à mes pieds, Et une lumière sur mon sentier.';
const VERSE_PARTS = [
  'Ta parole est une lampe à mes pieds,',
  'Et une lumière sur mon sentier.',
];
const VERSE_WORDS = VERSE.split(' ');
const MASKED = new Set([1, 4, 10]);

const DEMO_MODES = [
  { key: 'reveal', icon: EyeIcon },
  { key: 'mask', icon: EyeOffIcon },
  { key: 'cards', icon: Cards01Icon },
  { key: 'initials', icon: TextFormatIcon },
  { key: 'write', icon: PenLineIcon },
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

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(query.matches);
    sync();
    query.addEventListener?.('change', sync);
    return () => query.removeEventListener?.('change', sync);
  }, []);
  return reduced;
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
      const next = Math.min(
        maxScale,
        box.width / designWidth,
        box.height / designHeight,
      );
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
  const { t } = useTranslation();
  return (
    <svg
      className="wfs-curve"
      viewBox="0 0 300 150"
      role="presentation"
      aria-hidden="true"
    >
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
        {t('welcomeStory.axisMemory', 'Mémoire')}
      </text>
      <text x="10" y="149">
        {t('welcomeStory.axisToday', 'Aujourd’hui')}
      </text>
      <text x="292" y="149" textAnchor="end">
        {t('welcomeStory.axisMonth', 'Dans un mois')}
      </text>
    </svg>
  );
}

/* ─────────────────────── Contenu des écrans simulés ──────────────────── */

function BibleScreen({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation();
  return (
    <div className="wfs-bible">
      <div className="wfs-bible-col">
        <p className="wfs-bible-translation">LSG</p>
        <h2 className="wfs-bible-book">
          {t('welcomeStory.demo.corinthians', '2 Corinthiens')}
        </h2>
        <p className="wfs-bible-chapter">
          {t('welcomeStory.demo.chapterShort', 'Chapitre')} <span>10</span>
        </p>
        <p className="wfs-bible-flow">
          {!compact && (
            <>
              <span className="wfs-vs">
                <sup>3</sup>
                {t(
                  'welcomeStory.demo.verse3',
                  'Si nous marchons dans la chair, nous ne combattons pas selon la chair.',
                )}
              </span>{' '}
              <span className="wfs-vs">
                <sup>4</sup>
                {t(
                  'welcomeStory.demo.verse4',
                  'Car les armes avec lesquelles nous combattons ne sont pas charnelles; mais elles sont puissantes, par la vertu de Dieu, pour renverser des forteresses.',
                )}
              </span>{' '}
            </>
          )}
          <span className="wfs-vs is-selected">
            <sup>5</sup>
            {t(
              'welcomeStory.demo.verse5',
              'Nous renversons les raisonnements et toute hauteur qui s’élève contre la connaissance de Dieu, et nous amenons toute pensée captive à l’obéissance de Christ.',
            )}
          </span>{' '}
          {!compact && (
            <span className="wfs-vs">
              <sup>6</sup>
              {t(
                'welcomeStory.demo.verse6',
                'Nous sommes prêts aussi à punir toute désobéissance, lorsque votre obéissance sera complète.',
              )}
            </span>
          )}
        </p>
      </div>
      <div className="wfs-vbar">
        <div className="wfs-vbar-head">
          <span className="wfs-vbar-ref">
            <i aria-hidden="true" />
            {t('welcomeStory.demo.reference52', '2 Corinthiens 10:5')}
          </span>
          <span className="wfs-vbar-cta">
            {t('welcomeStory.demo.memorize', 'Mémoriser')}
          </span>
        </div>
        <div className="wfs-vbar-row">
          <span>{t('welcomeStory.demo.highlight', 'Surligner')}</span>
          <span>{t('welcomeStory.demo.copy', 'Copier')}</span>
          <span>{t('welcomeStory.demo.note', 'Note')}</span>
          <span>{t('welcomeStory.demo.tag', 'Taguer')}</span>
        </div>
      </div>
    </div>
  );
}

function WorkspaceScreen({ stage }: { stage: number }) {
  const { t } = useTranslation();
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
            {activeMode === 4
              ? t('welcomeStory.writeTitle', 'Rappel par écriture')
              : t('welcomeStory.demo.reference', 'Psaumes 119:105')}
          </strong>
          <span className="wfs-ws-sub">
            <span className="wfs-chip">LSG</span>
            <span>{t('welcomeStory.demo.newBadge', 'Nouveau')}</span>
          </span>
        </div>
        <span className="wfs-ws-compare" aria-hidden="true">
          ⇄
        </span>
      </div>

      <nav className="wfs-tabs" style={{ ['--m' as string]: activeMode }}>
        {DEMO_MODES.map((mode, index) => (
          <span key={mode.key} className={index === activeMode ? 'is-on' : ''}>
            <mode.icon aria-hidden="true" />
            <em>
              {[
                t('welcomeStory.demo.modeReveal', 'Révéler'),
                t('welcomeStory.demo.modeMask', 'Masquer'),
                t('welcomeStory.demo.modeCards', 'Cartes'),
                t('welcomeStory.demo.modeInitials', 'Initiales'),
                t('welcomeStory.demo.modeWrite', 'Écrire'),
              ][index]}
            </em>
          </span>
        ))}
        <i aria-hidden="true" />
      </nav>

      <div className="wfs-view" key={activeMode}>
        {activeMode === 0 && (
          <>
            <p className="wfs-mode-title">
              {t('welcomeStory.revealTitle', 'Révéler le passage')}
            </p>
            <p className="wfs-mode-hint">
              {t(
                'welcomeStory.revealSub',
                'Retrouvez le passage de mémoire, dans l’ordre du texte.',
              )}
            </p>
            <p className="wfs-mode-verse">
              {VERSE_PARTS.map((part, index) => (
                <span key={part} className={index === 0 ? 'is-shown' : 'is-hidden'}>
                  {index === 0 ? part : part}
                </span>
              ))}
            </p>
            <span className="wfs-mode-btn">
              {t('welcomeStory.demo.revealBlock', 'Révéler le bloc')}
            </span>
          </>
        )}

        {activeMode === 1 && (
          <>
            <p className="wfs-mode-title">
              {t('welcomeStory.maskTitle', 'Masquer les mots')}
            </p>
            <p className="wfs-mode-hint">
              {t(
                'welcomeStory.maskSub',
                'Écrivez dans les cases : c’est la mémoire qui parle, pas le texte.',
              )}
            </p>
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
            <span className="wfs-mode-btn">
              {t('welcomeStory.demo.check', 'Vérifier')}
            </span>
          </>
        )}

        {activeMode === 2 && (
          <>
            <p className="wfs-mode-title">
              {t('welcomeStory.cardsTitle', 'Retrouver le verset')}
            </p>
            <p className="wfs-mode-hint">
              {t(
                'welcomeStory.cardsSub',
                'Prenez un moment, puis affichez le texte pour vous comparer.',
              )}
            </p>
            <div className="wfs-mini-card">
              <small>{t('welcomeStory.demo.reference', 'Psaumes 119:105')}</small>
              <span>{VERSE}</span>
            </div>
            <div className="wfs-rating">
              <span>{t('welcomeStory.demo.gradeGood', 'Bon')}</span>
            </div>
          </>
        )}

        {activeMode === 3 && (
          <>
            <p className="wfs-mode-title">
              {t('welcomeStory.initialsTitle', 'Rappel par initiales')}
            </p>
            <p className="wfs-mode-hint">
              {t(
                'welcomeStory.initialsSub',
                'Récitez à voix haute, puis affichez le texte pour vous comparer.',
              )}
            </p>
            <p className="wfs-initials">
              {initials.map((word, index) => (
                <span key={`${word.cue}-${index}`}>{word.cue}</span>
              ))}
            </p>
            <span className="wfs-mode-btn">
              {t('welcomeStory.demo.revealText', 'Afficher le texte')}
            </span>
          </>
        )}

        {activeMode === 4 && (
          <>
            <p className="wfs-mode-title">
              {t('welcomeStory.writeTitle', 'Rappel par écriture')}
            </p>
            <p className="wfs-mode-hint">
              {t('welcomeStory.writeSub', 'Écrivez le verset de mémoire.')}
            </p>
            <div className="wfs-write">
              <span>{VERSE.slice(0, 42)}</span>
              <i aria-hidden="true" />
            </div>
            <p className="wfs-result">
              {t('welcomeStory.demo.result', '14 justes · 0 à revoir')}
            </p>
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
  const { t } = useTranslation();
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
                <small>{t('welcomeStory.demo.workspace', 'Espace de travail')}</small>
              </span>
            </div>
            <div className="wfs-rail-new">
              <b>+</b>
              <span>{t('welcomeStory.demo.newSession', 'Nouvelle session de mémorisation')}</span>
            </div>
            <div className="wfs-rail-nav">
              <p className="wfs-rail-group">
                {t('welcomeStory.demo.workspace', 'Espace de travail')}
              </p>
              <span>{t('welcomeStory.demo.railHome', 'Accueil')}</span>
              <span>{t('welcomeStory.demo.railMemorization', 'Mémorisation')}</span>
              <span className={inWorkspace ? '' : 'is-on'}>
                {t('welcomeStory.demo.railBible', 'Bible')}
              </span>
              <span>{t('welcomeStory.demo.railStats', 'Stats')}</span>
              <p className="wfs-rail-group">{t('welcomeStory.demo.railPractice', 'Pratiquer')}</p>
              <span>{t('welcomeStory.demo.railRevisions', 'Révisions')}</span>
              <span>{t('welcomeStory.demo.railFamily', 'Famille')}</span>
              <p className="wfs-rail-group">
                {t('welcomeStory.demo.railLibrary', 'Bibliothèque & étude')}
              </p>
              <span>{t('welcomeStory.demo.railSemantic', 'Mémoire sémantique')}</span>
              <span>{t('welcomeStory.demo.railCollections', 'Collections')}</span>
              <span>{t('welcomeStory.demo.railSearch', 'Recherche')}</span>
            </div>
            <div className="wfs-rail-account">
              <span className="wfs-rail-avatar">ML</span>
              <span className="wfs-rail-text">
                <b>{t('welcomeStory.demo.localMode', 'Mode local')}</b>
                <small>{t('welcomeStory.demo.onDevice', 'Sur cet appareil')}</small>
              </span>
            </div>
          </aside>

          <div className="wfs-desk">
            <header className="wfs-desk-head">
              <b>
                {inWorkspace
                  ? t('welcomeStory.demo.railMemorization', 'Mémorisation')
                  : t('welcomeStory.demo.railBible', 'Bible')}
              </b>
              <span className="wfs-desk-dots">
                <i />
                <i />
                <i />
              </span>
            </header>
            <div className="wfs-desk-body">
              <main className="wfs-desk-main">
                {inWorkspace ? (
                  <WorkspaceScreen stage={stage} />
                ) : (
                  <BibleScreen />
                )}
              </main>
              <aside className="wfs-desk-panel">
                <h4>{t('welcomeStory.demo.comfort', 'Confort de lecture')}</h4>
                <p>
                  {t(
                    'welcomeStory.demo.comfortBody',
                    'Ces réglages s’appliquent au texte biblique et aux sessions.',
                  )}
                </p>
                <div className="wfs-panel-row">
                  <span>{t('welcomeStory.demo.textSize', 'Taille du texte')}</span>
                  <i>−</i>
                  <i>+</i>
                </div>
                <div className="wfs-panel-row">
                  <span>{t('welcomeStory.demo.lineHeight', 'Interligne')}</span>
                  <i>−</i>
                  <i>+</i>
                </div>
                <div className="wfs-panel-row">
                  <span>{t('welcomeStory.demo.verseNumbers', 'Numéros de versets')}</span>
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

function StageDevice({
  stage,
  variant,
}: {
  stage: number;
  variant: 'phone' | 'desktop';
}) {
  const wide = variant === 'desktop';
  const [ref, scale] = useFit(
    wide ? DESK_W : PHONE_W,
    wide ? DESK_H : PHONE_H,
  );

  const width = wide ? DESK_W : PHONE_W;
  const height = wide ? DESK_H : PHONE_H;
  const applied = scale || 0.001;

  return (
    <div className="wfs-stage-fit" ref={ref}>
      <div
        className="wfs-fit"
        style={{ width: width * applied, height: height * applied }}
      >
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
  const wide = useWideStage();
  const reducedMotion = useReducedMotion();
  const [scene, setScene] = useState(0);
  const [demoStage, setDemoStage] = useState(0);
  const [run, setRun] = useState(0);

  // Le premier rendu respecte le réglage système : pas de cinématique.
  useEffect(() => {
    if (reducedMotion) setScene(4);
  }, [reducedMotion]);

  const reachedFinale = scene >= 4;
  useEffect(() => {
    if (reachedFinale || reducedMotion) return;
    let elapsed = 0;
    const chained = SCENE_DURATIONS.map((ms, index) => {
      elapsed += ms;
      return window.setTimeout(() => setScene(index + 1), elapsed);
    });
    return () => chained.forEach((timer) => window.clearTimeout(timer));
    // `run` rejoue exactement la même séquence.
  }, [run, reachedFinale, reducedMotion]);

  // Les modes de la démonstration s'enchaînent dans la scène 3.
  useEffect(() => {
    if (scene !== 3) {
      setDemoStage(0);
      return;
    }
    if (reducedMotion) {
      setDemoStage(4);
      return;
    }
    const id = window.setInterval(
      () => setDemoStage((value) => (value < 4 ? value + 1 : value)),
      DEMO_STEP,
    );
    return () => window.clearInterval(id);
  }, [scene, reducedMotion]);

  const replay = () => {
    setScene(0);
    setDemoStage(0);
    setRun((value) => value + 1);
  };

  const skip = () => setScene(4);

  const caption: { title: string; sub: string } =
    scene === 0
      ? {
          title: t(
            'welcomeStory.curveTitle',
            'Sans révision, même la Parole s’efface.',
          ),
          sub: t(
            'welcomeStory.curveSub',
            'VersyFlow replace chaque verset juste avant l’oubli.',
          ),
        }
      : scene === 1
      ? { title: t('welcomeStory.forget', 'Ce qu’on lit s’efface.'), sub: '' }
      : scene === 2
        ? {
            title: t(
              'welcomeStory.whyTitle',
              'Un chemin de foi, un verset à la fois.',
            ),
            sub: '',
          }
        : scene === 3
          ? [
              {
                title: t('welcomeStory.demoTitle', 'Votre premier passage'),
                sub: t(
                  'welcomeStory.demoSub',
                  'Choisissez un passage de la Bible pour commencer, à votre rythme.',
                ),
              },
              {
                title: t('welcomeStory.revealTitle', 'Révéler le passage'),
                sub: t(
                  'welcomeStory.revealSub',
                  'Retrouvez le passage de mémoire, dans l’ordre du texte.',
                ),
              },
              {
                title: t('welcomeStory.maskTitle', 'Masquer les mots'),
                sub: t(
                  'welcomeStory.maskSub',
                  'Écrivez dans les cases : c’est la mémoire qui parle, pas le texte.',
                ),
              },
              {
                title: t('welcomeStory.cardsTitle', 'Retrouver le verset'),
                sub: t(
                  'welcomeStory.cardsSub',
                  'Prenez un moment, puis affichez le texte pour vous comparer.',
                ),
              },
              {
                title: t('welcomeStory.initialsTitle', 'Rappel par initiales'),
                sub: t(
                  'welcomeStory.initialsSub',
                  'Récitez à voix haute, puis affichez le texte pour vous comparer.',
                ),
              },
              {
                title: t('welcomeStory.writeTitle', 'Rappel par écriture'),
                sub: t(
                  'welcomeStory.writeSub',
                  'Écrivez le verset de mémoire, à votre rythme.',
                ),
              },
            ][demoStage] ?? { title: '', sub: '' }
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
      </header>

      <section className="wfs-stage" aria-hidden="true">
        {scene <= 1 && <MemoryCurve reviewed={scene >= 1} />}

        {scene === 2 && (
          <div className="wfs-why">
            {[
              t('welcomeStory.why1', 'Résister au diable par la Parole.'),
              t('welcomeStory.why2', 'Conserver un héritage éternel.'),
              t('welcomeStory.why3', 'Transmettre ce qui compte, ensemble.'),
            ].map((line, index) => (
              <p key={line} style={{ animationDelay: `${0.4 + index * 1.9}s` }}>
                {line}
              </p>
            ))}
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
              <p className="wfs-cap">
                {t('welcomeStory.finale', 'La Parole, près de votre cœur.')}
              </p>
              <p className="wfs-capsub">{t('setup.welcomeDescription')}</p>
            </div>
          ) : (
            <div className="wfs-caption-text" key={`${scene}-${demoStage}`}>
              <p className="wfs-cap">{caption.title}</p>
              {caption.sub ? <p className="wfs-capsub">{caption.sub}</p> : null}
            </div>
          )}

          <div className="wfs-prog" key={`prog-${run}`}>
            {[...SCENE_DURATIONS, null].map((duration, index) => (
              <b key={index}>
                <i
                  className={
                    index < scene || finale
                      ? 'is-done'
                      : index === scene
                        ? 'is-live'
                        : ''
                  }
                  style={
                    index === scene && !finale
                      ? { animationDuration: `${duration}ms` }
                      : undefined
                  }
                />
              </b>
            ))}
          </div>
        </div>

        <div className="wfs-actions">
          <Link className="wfs-cta" to="/auth/signup">
            {t('setup.begin')}
          </Link>
          <div className="wfs-links">
            <Link className="wfs-ghost" to="/auth/login">
              {t('setup.returning')}
            </Link>
            {finale ? (
              <button type="button" className="wfs-ghost" onClick={replay}>
                {t('welcomeStory.replay', 'Revoir')}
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
