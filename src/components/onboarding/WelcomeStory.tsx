/**
 * WelcomeStory — la séquence d'accueil, pour téléphone et pour bureau.
 *
 * Deux mises en scène, une seule histoire :
 *   1. ce qu'on lit s'efface (courbe de l'oubli) ;
 *   2. une révision au bon moment redresse la courbe ;
 *   3. trois raisons de garder la Parole ;
 *   4. la démonstration dans l'appareil (Bible → Mémoriser → 4 modes) ;
 *   5. l'entrée : préparer son espace ou se connecter.
 *
 * Contraintes tenues :
 *   - `prefers-reduced-motion` : la séquence se termine tout de suite ;
 *     « Revoir » rejoue sans transition, jamais contre le réglage système.
 *   - les actions d'entrée sont disponibles dès la première seconde : la
 *     démonstration est une invitation, pas un péage.
 *   - le décor est `aria-hidden` : la légende porte le sens.
 *   - aucune couleur littérale : tout vient des jetons du thème actif.
 */

import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '@/components/brand/AppIcon';
import { DuoIcon } from '@/components/ui/DuoIcon';
import {
  EyeIcon,
  EyeOffIcon,
  Cards01Icon,
  PenLineIcon,
  BookOpen01Icon,
} from '@/components/ui/solar-icons';

/** Durées (ms) des quatre premiers temps. Le cinquième reste affiché. */
const SCENE_DURATIONS = [4600, 5600, 8800, 17000] as const;
/** Durée d'un mode dans la démonstration. */
const DEMO_STEP = 3200;

const VERSE =
  'Ta parole est une lampe à mes pieds, Et une lumière sur mon sentier.';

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

/* ────────────────────────────── La courbe ────────────────────────────── */

function MemoryCurve({ reviewed }: { reviewed: boolean }) {
  const { t } = useTranslation();
  return (
    <svg
      className="wf-curve"
      viewBox="0 0 300 150"
      role="presentation"
      aria-hidden="true"
    >
      <path d="M10 8V138H292" fill="none" stroke="var(--bd)" strokeWidth="1.5" />
      <path
        className="wf-curve-old"
        pathLength="1"
        d="M10 20C60 105 140 130 290 138"
      />
      <path
        className="wf-curve-new"
        pathLength="1"
        d="M10 20Q40 40 70 80L70 30Q105 40 140 65L140 28Q185 40 230 52L230 25Q260 30 290 40"
      />
      {[70, 140, 230].map((cx, index) => (
        <circle
          key={cx}
          className="wf-curve-dot"
          cx={cx}
          cy={[30, 28, 25][index]}
          r="4"
          style={{ transitionDelay: `${reviewed ? 0.5 + index * 0.8 : 0}s` }}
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

/* ─────────────────────────── L'appareil en scène ─────────────────────── */

const MODES = [
  { key: 'reveal', icon: EyeIcon },
  { key: 'mask', icon: EyeOffIcon },
  { key: 'cards', icon: Cards01Icon },
  { key: 'write', icon: PenLineIcon },
] as const;

/** Le verset découpé pour les modes « Révéler » et « Masquer ». */
const VERSE_PARTS = ['Ta parole est une lampe à mes pieds,', 'Et une lumière sur mon sentier.'];
const VERSE_WORDS = VERSE.split(' ');
const MASKED = new Set([1, 4, 10]);

function BiblePane({ full = false }: { full?: boolean }) {
  const { t } = useTranslation();
  return (
    <div className="wf-bible">
      <p className="wf-bible-translation">LSG</p>
      <p className="wf-bible-book">{t('welcomeStory.demo.psalms', 'Psaumes')}</p>
      <p className="wf-bible-chapter">{t('welcomeStory.demo.chapter', 'Chapitre 119')}</p>
      <p className="wf-bible-text">
        {full && (
          <span>
            <sup>103</sup>{' '}
            {t(
              'welcomeStory.demo.verse103',
              'Que tes paroles sont douces à mon palais, plus que le miel à ma bouche !',
            )}{' '}
          </span>
        )}
        {full && (
          <span>
            <sup>104</sup>{' '}
            {t(
              'welcomeStory.demo.verse104',
              'Par tes ordonnances je deviens intelligent, aussi je hais toute voie de mensonge.',
            )}{' '}
          </span>
        )}
        <span className="wf-verse is-selected">
          <sup>105</sup> {VERSE}{' '}
        </span>
        <span>
          <sup>106</sup>{' '}
          {t(
            'welcomeStory.demo.verse106',
            'Je jure, et je le tiendrai, d’observer les lois de ta justice.',
          )}
        </span>
      </p>
      <div className="wf-capsule">
        <span className="wf-capsule-ref">
          <i aria-hidden="true" />
          {t('welcomeStory.demo.reference', 'Psaumes 119:105')}
        </span>
        <span className="wf-capsule-cta">
          {t('welcomeStory.demo.memorize', 'Mémoriser')}
        </span>
      </div>
    </div>
  );
}

function WorkspacePane({ stage }: { stage: number }) {
  const { t } = useTranslation();
  const activeMode = Math.max(0, Math.min(3, stage - 1));
  return (
    <div className="wf-workspace">
      <header className="wf-ws-head">
        <span className="wf-ws-back" aria-hidden="true">
          ←
        </span>
        <span className="wf-ws-title">
          <strong>
            {stage === 4
              ? t('welcomeStory.writeTitle', 'Rappel par écriture')
              : t('welcomeStory.demo.reference', 'Psaumes 119:105')}
          </strong>
          <small>{t('welcomeStory.demo.translation', 'LSG · Nouveau')}</small>
        </span>
      </header>
      <nav className="wf-ws-tabs" aria-hidden="true">
        {MODES.map((mode, index) => (
          <span key={mode.key} className={index === activeMode ? 'is-on' : ''}>
            <DuoIcon icon={mode.icon} size={16} />
            <em>
              {[
                t('welcomeStory.demo.modeReveal', 'Révéler'),
                t('welcomeStory.demo.modeMask', 'Masquer'),
                t('welcomeStory.demo.modeCards', 'Cartes'),
                t('welcomeStory.demo.modeWrite', 'Écrire'),
              ][index]}
            </em>
          </span>
        ))}
      </nav>

      <div className="wf-ws-body">
        {stage <= 1 && (
          <div className="wf-mode">
            <p className="wf-mode-title">
              {t('welcomeStory.revealTitle', 'Révéler le passage')}
            </p>
            <p className="wf-mode-hint">
              {t(
                'welcomeStory.revealSub',
                'Retrouvez le passage de mémoire, dans l’ordre du texte.',
              )}
            </p>
            <p className="wf-mode-verse">
              {VERSE_PARTS.map((part, index) => (
                <span
                  key={part}
                  className={
                    stage === 1 || index === 0 ? 'wf-part is-shown' : 'wf-part'
                  }
                >
                  {stage === 1 || index === 0 ? part : ''}
                </span>
              ))}
            </p>
            <span className="wf-mode-btn">{t('welcomeStory.demo.revealBlock', 'Révéler le bloc')}</span>
          </div>
        )}

        {stage === 2 && (
          <div className="wf-mode">
            <p className="wf-mode-title">
              {t('welcomeStory.maskTitle', 'Masquer les mots')}
            </p>
            <p className="wf-mode-hint">
              {t(
                'welcomeStory.maskSub',
                'Écrivez dans les cases : c’est la mémoire qui parle, pas le texte.',
              )}
            </p>
            <p className="wf-mode-verse">
              {VERSE_WORDS.map((word, index) =>
                MASKED.has(index) ? (
                  <span key={`${word}-${index}`} className="wf-blank is-filled">
                    {word}{' '}
                  </span>
                ) : (
                  <span key={`${word}-${index}`}>{word} </span>
                ),
              )}
            </p>
            <span className="wf-mode-btn">{t('welcomeStory.demo.check', 'Vérifier')}</span>
          </div>
        )}

        {stage === 3 && (
          <div className="wf-mode">
            <p className="wf-mode-title">
              {t('welcomeStory.cardsTitle', 'Retrouver le verset')}
            </p>
            <p className="wf-mode-hint">
              {t(
                'welcomeStory.cardsSub',
                'Prenez un moment, puis affichez le texte pour vous comparer.',
              )}
            </p>
            <div className="wf-flip is-flipped">
              <div className="wf-flip-face wf-flip-front">
                <small>{t('welcomeStory.demo.recto', 'Recto · Retrouvez le texte')}</small>
                <strong>{t('welcomeStory.demo.reference', 'Psaumes 119:105')}</strong>
              </div>
              <div className="wf-flip-face wf-flip-back">
                <small>{t('welcomeStory.demo.verso', 'Verso · Vérifiez votre rappel')}</small>
                <span>{VERSE}</span>
              </div>
            </div>
            <div className="wf-rating">
              <span>{t('welcomeStory.demo.gradeAgain', 'À revoir')}</span>
              <span>{t('welcomeStory.demo.gradeHard', 'Difficile')}</span>
              <span className="is-on">{t('welcomeStory.demo.gradeGood', 'Bon')}</span>
              <span>{t('welcomeStory.demo.gradeEasy', 'Facile')}</span>
            </div>
          </div>
        )}

        {stage === 4 && (
          <div className="wf-mode">
            <p className="wf-mode-title">
              {t('welcomeStory.writeTitle', 'Rappel par écriture')}
            </p>
            <p className="wf-mode-hint">
              {t('welcomeStory.writeSub', 'Écrivez le verset de mémoire.')}
            </p>
            <div className="wf-write">
              <span>{VERSE.slice(0, 42)}</span>
              <i className="wf-caret" aria-hidden="true" />
            </div>
            <p className="wf-result">{t('welcomeStory.demo.result', '14 justes · 0 à revoir')}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function StoryDevice({
  stage,
  variant,
}: {
  stage: number;
  variant: 'phone' | 'desktop';
}) {
  const { t } = useTranslation();
  const workspace = stage >= 1;
  // Fenêtre courte : deux versets de moins pour que le passage reste entier.
  const [shortViewport, setShortViewport] = useState(false);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia('(max-height: 720px)');
    const sync = () => setShortViewport(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  if (variant === 'desktop') {
    return (
      <div className="wf-desktop" aria-hidden="true">
        <div className="wf-desktop-body">
          <aside className="wf-rail">
            <div className="wf-rail-brand">
              <span className="wf-rail-mark">V</span>
              <span>
                <strong>VersyFlow</strong>
                <small>{t('welcomeStory.demo.workspace', 'Espace de travail')}</small>
              </span>
            </div>
            <div className="wf-rail-new">
              + {t('welcomeStory.demo.newSession', 'Nouvelle session')}
            </div>
            <div className="wf-rail-group">
              {t('welcomeStory.demo.workspace', 'Espace de travail')}
            </div>
            <span className={`wf-rail-item ${!workspace ? 'is-on' : ''}`}>
              <DuoIcon icon={BookOpen01Icon} size={16} />{' '}
              {t('welcomeStory.demo.railBible', 'Bible')}
            </span>
            <span className={`wf-rail-item ${workspace ? 'is-on' : ''}`}>
              <DuoIcon icon={Cards01Icon} size={16} />{' '}
              {t('welcomeStory.demo.railMemorization', 'Mémorisation')}
            </span>
            <span className="wf-rail-item">
              <DuoIcon icon={PenLineIcon} size={16} />{' '}
              {t('welcomeStory.demo.railRevisions', 'Révisions')}
            </span>
            <span className="wf-rail-item">
              <DuoIcon icon={EyeIcon} size={16} />{' '}
              {t('welcomeStory.demo.railProgress', 'Progression')}
            </span>
          </aside>
          <div className="wf-desktop-main">
            <header className="wf-desktop-head">
              <strong>
                {workspace
                  ? t('welcomeStory.demo.railMemorization', 'Mémorisation')
                  : t('welcomeStory.demo.railBible', 'Bible')}
              </strong>
              <span className="wf-desktop-dots">
                <i />
                <i />
                <i />
              </span>
            </header>
            <div className="wf-desktop-view">
              {workspace ? <WorkspacePane stage={stage} /> : <BiblePane full={!shortViewport} />}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="wf-phone" aria-hidden="true">
      <div className="wf-phone-screen">
        <i className="wf-phone-island" />
        {workspace ? <WorkspacePane stage={stage} /> : <BiblePane />}
      </div>
    </div>
  );
}

/* ─────────────────────────────── L'histoire ──────────────────────────── */

export function WelcomeStory() {
  const { t } = useTranslation();
  const wide = useWideStage();
  const [scene, setScene] = useState(0);
  const [demoStage, setDemoStage] = useState(0);
  const [run, setRun] = useState(0);

  const reducedMotion = useMemo(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  // Le premier rendu respecte le réglage système : pas de cinématique.
  useEffect(() => {
    if (reducedMotion) setScene(4);
  }, [reducedMotion]);

  // La séquence, une seule fois par « Revoir ».
  const reachedFinale = scene >= 4;
  useEffect(() => {
    if (reachedFinale) return;
    let elapsed = 0;
    const chained = SCENE_DURATIONS.map((ms, index) => {
      elapsed += ms;
      return window.setTimeout(() => setScene(index + 1), elapsed);
    });
    return () => chained.forEach((timer) => window.clearTimeout(timer));
    // `run` rejoue exactement la même séquence.
  }, [run, reachedFinale]);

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

  const caption =
    scene === 1
      ? {
          title: t('welcomeStory.forget', 'Ce qu’on lit s’efface.'),
          sub: '',
        }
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
    <main className="wf-story" data-wide={wide ? 'true' : 'false'} data-scene={scene}>
      <h1 className="page-title sr-only">{t('setup.welcomeTitle')}</h1>

      <header className="wf-brand">
        <AppIcon size={30} rounded alt="" />
        <span>VersyFlow</span>
      </header>

      <section className="wf-stage" aria-hidden="true">
        {scene <= 1 && <MemoryCurve reviewed={scene >= 1} />}

        {scene === 2 && (
          <div className="wf-why">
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

        {scene >= 4 && (
          <StoryDevice stage={4} variant={wide ? 'desktop' : 'phone'} />
        )}

        {scene === 3 && (
          <StoryDevice stage={demoStage} variant={wide ? 'desktop' : 'phone'} />
        )}
      </section>

      <section className="wf-side">
        <div className="wf-caption" aria-live="polite">
          {finale ? (
            <div className="wf-finale wf-fade">
              <p className="wf-finale-line">
                {t('welcomeStory.finale', 'La Parole, près de votre cœur.')}
              </p>
              <p className="wf-finale-sub">{t('setup.welcomeDescription')}</p>
            </div>
          ) : (
            <div className="wf-caption-text wf-fade" key={`${scene}-${demoStage}`}>
              <p className="wf-caption-title">{caption.title}</p>
              {caption.sub ? <p className="wf-caption-sub">{caption.sub}</p> : null}
            </div>
          )}

          <div className="wf-progress" key={run}>
            {SCENE_DURATIONS.map((duration, index) => (
              <b key={index}>
                <i
                  className={
                    index < scene
                      ? 'is-done'
                      : index === scene && !finale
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

        <footer className="wf-actions">
          <Link className="wf-cta" to="/auth/signup">
            {t('setup.begin')}
          </Link>
          <div className="wf-secondary-row">
            <Link className="wf-login" to="/auth/login">
              {t('setup.returning')}
            </Link>
            {finale ? (
              <button type="button" className="wf-skip" onClick={replay}>
                {t('rehearsal.restart', 'Recommencer')}
              </button>
            ) : (
              <button type="button" className="wf-skip" onClick={skip}>
                {t('common.skip', 'Passer')}
              </button>
            )}
          </div>
        </footer>
      </section>
    </main>
  );
}

export default WelcomeStory;
