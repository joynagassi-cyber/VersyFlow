import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { cn } from '@/lib/utils';

export interface ShaderCardHandle {
  replay: () => void;
}

export interface ShaderCardProps
  extends Omit<HTMLAttributes<HTMLDivElement>, 'color'> {
  /** Width of the card. Numbers are pixels; defaults to fluid 100%. */
  width?: number | string;
  /** Height of the card. Numbers are pixels; defaults to auto. */
  height?: number | string;
  /** Corner radius of the card, aligned to VersyFlow's --radius-scale token. */
  borderRadius?: string;
  /** Colour of the flame (CSS variable or colour string; defaults to --color-primary). */
  color?: string;
  /** Colour of the luminous edges and contour lines. */
  highlightColor?: string;
  /** Card fill (defaults to --card / --color-surface). */
  backgroundColor?: string;
  /** Speed of the flame. */
  speed?: number;
  /** Vertical position of the flame. Higher values raise it. */
  positionY?: number;
  /** Zoom of the flame. */
  scale?: number;
  /** Size of the flame's core. */
  effectRadius?: number;
  /** How full the flame burns. */
  effectBoost?: number;
  /** Edge threshold at the base of the flame. */
  edgeMin?: number;
  /** Edge threshold at the tip of the flame. */
  edgeMax?: number;
  /** How quickly the flame fades toward its edges. */
  falloffPower?: number;
  /** Size of the flickering detail. */
  noiseScale?: number;
  /** Width of the flame. */
  widthFactor?: number;
  /** How much the flame sways. */
  waveAmount?: number;
  /** How much the flame splits into tongues. */
  branchIntensity?: number;
  /** Vertical stretch of the flame. */
  verticalExtent?: number;
  /** Horizontal stretch of the flame. */
  horizontalExtent?: number;
  /** Strength of the fine contour lines inside the flame. */
  contours?: number;
  /** Strength of the periodic bright pulse. */
  flash?: number;
  /** Soft focus on the flame, in pixels. */
  blur?: number;
  /** Brightness of the flame. */
  intensity?: number;
  /** Glow that spills from the brightest edges. */
  bloom?: number;
  /** Fine film grain inside the flame. */
  grain?: number;
  /** How far below the top the flame fades out, keeping content readable. */
  fade?: number;
  /** Opacity of the flame. */
  opacity?: number;
  /** Hover tilts the card toward the pointer and stokes the flame. */
  interactive?: boolean;
  /** Maximum tilt in degrees. */
  tiltStrength?: number;
  /** Depth between the surface and the content while tilting. */
  parallax?: number;
  /** How much the flame rises, brightens and quickens on hover. */
  hoverRise?: number;
  /** The flame rises into the card when it appears. */
  intro?: boolean;
  /** Animate the flame. */
  autoPlay?: boolean;
  /** Freeze the flame. Reduced-motion users get a still flame. */
  paused?: boolean;
  /** Maximum device pixel ratio for the canvas. */
  dpr?: number;
  /** Custom GLSL fragment shader that replaces the flame. */
  fragmentShader?: string;
  /**
   * Controls whether the WebGL rising-flame + blur layer is rendered.
   * Enabled ONLY on the first onboarding page (`WelcomeScreen`); disabled on
   * revision & memorization mode cards so they receive pure 3D tilt + parallax.
   */
  shaderEnabled?: boolean;
  /** Classes applied to the inner content wrapper. */
  contentClassName?: string;
  children?: ReactNode;
}

type RgbTuple = [number, number, number];

const VERTEX_SHADER = `
attribute vec2 aPosition;
varying vec2 vUv;
void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

export const DEFAULT_SHADER_CARD_FRAGMENT = `
precision highp float;
varying vec2 vUv;

uniform vec2 uResolution;
uniform float uTime;
uniform vec3 uColor;
uniform vec3 uHighlightColor;
uniform vec3 uBgColor;
uniform float uPositionY;
uniform float uScale;
uniform float uEffectRadius;
uniform float uEffectBoost;
uniform float uEdgeMin;
uniform float uEdgeMax;
uniform float uFalloffPower;
uniform float uNoiseScale;
uniform float uWidthFactor;
uniform float uWaveAmount;
uniform float uBranchIntensity;
uniform float uVerticalExtent;
uniform float uHorizontalExtent;
uniform float uContours;
uniform float uFlash;
uniform float uIntensity;
uniform float uBloom;
uniform float uGrain;
uniform float uFade;
uniform float uOpacity;
uniform float uHover;
uniform float uHoverRise;
uniform float uIntro;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float value = 0.0;
  float amp = 0.52;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 5; i++) {
    value += amp * vnoise(p);
    p = rot * p * 2.03 + vec2(17.1, 31.7);
    amp *= 0.5;
  }
  return value;
}

void main() {
  vec2 uv = vUv;
  float aspect = uResolution.x / max(1.0, uResolution.y);

  float hoverBoost = uHover * uHoverRise;
  float t = uTime * (1.0 + 0.35 * hoverBoost);

  float riseOffset = (1.0 - uIntro) * 0.55 - uPositionY * 0.25 - hoverBoost * 0.08;
  vec2 centered = vec2((uv.x - 0.5) * aspect, uv.y + riseOffset);

  float sway = sin(centered.y * 3.6 - t * 2.1) * uWaveAmount * (0.35 + 0.65 * uv.y);
  centered.x += sway;

  vec2 q = vec2(
    centered.x / max(0.25, uWidthFactor * uHorizontalExtent * 0.48),
    centered.y / max(0.25, uVerticalExtent * 0.78)
  );

  vec2 flowUv = q * (uScale * 0.45 * uNoiseScale);
  float n1 = fbm(flowUv - vec2(0.0, t * 1.35));
  float n2 = fbm(flowUv * 1.85 + vec2(n1 * 0.85, -t * 2.05));
  float tongues = (n1 * 0.62 + n2 * 0.38) * (0.55 + 0.28 * uBranchIntensity);

  float taper = mix(1.0, 1.85, clamp(q.y, 0.0, 1.2));
  float radial = length(vec2(q.x * taper, max(0.0, q.y - 0.04) * 0.92));
  float baseShape = clamp(1.0 - radial / max(0.2, uEffectRadius), 0.0, 1.0);
  baseShape = pow(baseShape, max(0.6, uFalloffPower * 0.72));

  float edgeThreshold = mix(uEdgeMin, max(uEdgeMin + 0.15, uEdgeMax * 0.78), clamp(q.y, 0.0, 1.0));
  float flameField = baseShape * (0.68 + uEffectBoost * 0.55) + tongues * baseShape * 0.85;
  float mask = smoothstep(edgeThreshold * 0.35, 0.92, flameField);

  float contourWave = 0.5 + 0.5 * sin(flameField * 20.0 - t * 2.4);
  float contourLines = pow(contourWave, 5.0) * uContours * smoothstep(0.14, 0.65, flameField);

  float pulse = 1.0 + sin(t * 1.9 + n1 * 3.14) * 0.12 * uFlash;
  float bloomGlow = pow(clamp(flameField, 0.0, 1.2), 1.65) * uBloom * 0.55;

  float topFade = smoothstep(1.0, max(0.08, 1.0 - uFade), uv.y);
  float bottomAnchor = smoothstep(-0.08, 0.18, uv.y);
  float envelope = clamp(mask * topFade * bottomAnchor * uIntro, 0.0, 1.0);

  vec3 flameCol = mix(uColor, uHighlightColor, clamp(contourLines + flameField * 0.38, 0.0, 1.0));
  vec3 lit = flameCol * (envelope * uIntensity * pulse + bloomGlow * topFade * uIntro);
  lit += uHighlightColor * contourLines * topFade * uIntro * 0.42;

  float grainVal = (hash21(uv * uResolution + fract(t) * 97.0) - 0.5) * uGrain * 0.14 * envelope;
  float alpha = clamp((envelope * 0.78 + bloomGlow * topFade * 0.36) * uOpacity, 0.0, 0.92);

  vec3 finalRgb = mix(uBgColor, clamp(uBgColor * 0.35 + lit + grainVal, 0.0, 1.0), alpha);
  gl_FragColor = vec4(finalRgb, 1.0);
}
`;

const FALLBACK_PRIMARY: RgbTuple = [0.58, 0.28, 0.92];
const FALLBACK_SURFACE: RgbTuple = [0.09, 0.09, 0.11];

function parseNumericColor(raw: string): RgbTuple | null {
  const value = raw.trim();
  if (!value) return null;

  const hashChar = String.fromCharCode(35);
  if (value.startsWith(hashChar)) {
    const clean = value.slice(1).trim();
    const expanded =
      clean.length === 3
        ? clean
            .split('')
            .map((ch) => ch + ch)
            .join('')
        : clean.slice(0, 6);
    if (expanded.length === 6) {
      const r = Number.parseInt(expanded.slice(0, 2), 16);
      const g = Number.parseInt(expanded.slice(2, 4), 16);
      const b = Number.parseInt(expanded.slice(4, 6), 16);
      if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
        return [r / 255, g / 255, b / 255];
      }
    }
  }

  const rgbMatch = value.match(
    /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i,
  );
  if (rgbMatch) {
    return [
      Math.min(1, Math.max(0, Number(rgbMatch[1]) / 255)),
      Math.min(1, Math.max(0, Number(rgbMatch[2]) / 255)),
      Math.min(1, Math.max(0, Number(rgbMatch[3]) / 255)),
    ];
  }

  return null;
}

function resolveCssColorToRgb(
  input: string | undefined,
  cssVarNames: string[],
  fallback: RgbTuple,
): RgbTuple {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return fallback;
  }

  const rootStyles = window.getComputedStyle(document.documentElement);

  const candidates: string[] = [];
  if (input && input.trim().length > 0) {
    const varMatch = input.match(/var\(\s*(--[a-zA-Z0-9-_]+)/);
    if (varMatch) {
      candidates.push(rootStyles.getPropertyValue(varMatch[1]).trim());
    } else {
      candidates.push(input.trim());
    }
  }

  for (const name of cssVarNames) {
    const tokenVal = rootStyles.getPropertyValue(name).trim();
    if (tokenVal) {
      if (tokenVal.startsWith('var(')) {
        const inner = tokenVal.match(/var\(\s*(--[a-zA-Z0-9-_]+)/);
        if (inner) {
          const resolvedInner = rootStyles.getPropertyValue(inner[1]).trim();
          if (resolvedInner) candidates.push(resolvedInner);
        }
      } else {
        candidates.push(tokenVal);
      }
    }
  }

  for (const candidate of candidates) {
    const parsed = parseNumericColor(candidate);
    if (parsed) return parsed;
  }

  if (candidates.length > 0 && document.body) {
    const probe = document.createElement('span');
    probe.style.position = 'fixed';
    probe.style.visibility = 'hidden';
    probe.style.pointerEvents = 'none';
    probe.style.color = candidates[0];
    document.body.appendChild(probe);
    const computed = window.getComputedStyle(probe).color;
    probe.remove();
    const parsed = parseNumericColor(computed);
    if (parsed) return parsed;
  }

  return fallback;
}

function deriveLuminousHighlight([r, g, b]: RgbTuple): RgbTuple {
  return [
    Math.min(1, r * 0.68 + 0.32),
    Math.min(1, g * 0.68 + 0.28),
    Math.min(1, b * 0.68 + 0.24),
  ];
}

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function isReducedMotionPreferred(): boolean {
  if (typeof window === 'undefined') return false;
  const reducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const reducedTransparency =
    typeof document !== 'undefined' &&
    document.documentElement.dataset.reducedTransparency === 'true';
  return reducedMotion || reducedTransparency;
}

function hasFocusedEditableWithin(container: HTMLElement | null): boolean {
  if (!container || typeof document === 'undefined') return false;
  const active = document.activeElement;
  if (!(active instanceof HTMLElement) || !container.contains(active)) {
    return false;
  }
  const tag = active.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    active.isContentEditable
  );
}

/**
 * ShaderCard — adapted from React Bits Pro (`shader-card-tw`) for VersyFlow's
 * design tokens (`--color-primary`, `--card`, `--border`, `--radius-scale`).
 *
 * - When `shaderEnabled` is `true` (used exclusively on `/onboarding/welcome`),
 *   renders a 60fps WebGL rising-flame contour shader with soft focus blur and
 *   top readability fade behind the content, plus 3D perspective tilt.
 * - When `shaderEnabled` is `false` (`Tilt3DCard`), renders pure 3D perspective
 *   tilt, subtle token-driven specular sheen, and inner parallax depth with
 *   zero blur and zero flame shader.
 */
export const ShaderCard = forwardRef<ShaderCardHandle, ShaderCardProps>(
  function ShaderCard(
    {
      width,
      height,
      borderRadius = 'calc(16px * var(--radius-scale, 1))',
      color,
      highlightColor,
      backgroundColor,
      speed = 0.5,
      positionY = 0,
      scale = 4,
      effectRadius = 0.9,
      effectBoost = 0.5,
      edgeMin = 0,
      edgeMax = 1,
      falloffPower = 2,
      noiseScale = 1.5,
      widthFactor = 1.5,
      waveAmount = 0.15,
      branchIntensity = 2,
      verticalExtent = 1.5,
      horizontalExtent = 1.5,
      contours = 1,
      flash = 0.6,
      blur = 4,
      intensity = 1,
      bloom = 0.8,
      grain = 0.25,
      fade = 0.6,
      opacity = 1,
      interactive = true,
      tiltStrength = 8,
      parallax = 1,
      hoverRise = 1,
      intro = true,
      autoPlay = true,
      paused = false,
      dpr = 2,
      fragmentShader = DEFAULT_SHADER_CARD_FRAGMENT,
      shaderEnabled = true,
      className,
      contentClassName,
      style,
      children,
      onPointerEnter,
      onPointerMove,
      onPointerLeave,
      ...rest
    },
    ref,
  ) {
    const cardRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const introStartRef = useRef<number>(
      typeof performance !== 'undefined' ? performance.now() : 0,
    );
    const hoverTargetRef = useRef<number>(0);
    const hoverCurrentRef = useRef<number>(0);
    const tiltTargetRef = useRef<{ x: number; y: number; gx: number; gy: number }>({
      x: 0,
      y: 0,
      gx: 50,
      gy: 50,
    });
    const tiltCurrentRef = useRef<{ x: number; y: number; gx: number; gy: number }>({
      x: 0,
      y: 0,
      gx: 50,
      gy: 50,
    });
    const tiltRafRef = useRef<number | null>(null);
    const [webglReady, setWebglReady] = useState(false);

    useImperativeHandle(
      ref,
      () => ({
        replay: () => {
          introStartRef.current =
            typeof performance !== 'undefined' ? performance.now() : 0;
        },
      }),
      [],
    );

    const applyTiltStyles = useCallback(
      (rx: number, ry: number, gx: number, gy: number, hoverAmt: number) => {
        const el = cardRef.current;
        if (!el) return;
        const px = (-ry / Math.max(1, tiltStrength)) * 5 * parallax;
        const py = (rx / Math.max(1, tiltStrength)) * 5 * parallax;
        el.style.setProperty('--vf-rx', `${rx.toFixed(2)}deg`);
        el.style.setProperty('--vf-ry', `${ry.toFixed(2)}deg`);
        el.style.setProperty('--vf-px', `${px.toFixed(2)}px`);
        el.style.setProperty('--vf-py', `${py.toFixed(2)}px`);
        el.style.setProperty('--vf-gx', `${gx.toFixed(1)}%`);
        el.style.setProperty('--vf-gy', `${gy.toFixed(1)}%`);
        el.style.setProperty('--vf-hover', hoverAmt.toFixed(3));
      },
      [parallax, tiltStrength],
    );

    const scheduleTiltStep = useCallback(() => {
      if (tiltRafRef.current !== null || typeof window === 'undefined') return;
      const step = () => {
        const cur = tiltCurrentRef.current;
        const tgt = tiltTargetRef.current;
        if (!Number.isFinite(cur.x) || !Number.isFinite(cur.y)) {
          cur.x = 0;
          cur.y = 0;
          cur.gx = 50;
          cur.gy = 50;
        }
        const lerp = 0.16;
        cur.x += (tgt.x - cur.x) * lerp;
        cur.y += (tgt.y - cur.y) * lerp;
        cur.gx += (tgt.gx - cur.gx) * lerp;
        cur.gy += (tgt.gy - cur.gy) * lerp;
        hoverCurrentRef.current +=
          (hoverTargetRef.current - hoverCurrentRef.current) * 0.12;

        applyTiltStyles(cur.x, cur.y, cur.gx, cur.gy, hoverCurrentRef.current);

        const settled =
          Math.abs(tgt.x - cur.x) < 0.02 &&
          Math.abs(tgt.y - cur.y) < 0.02 &&
          Math.abs(hoverTargetRef.current - hoverCurrentRef.current) < 0.01;

        if (!settled) {
          tiltRafRef.current = window.requestAnimationFrame(step);
        } else {
          cur.x = tgt.x;
          cur.y = tgt.y;
          hoverCurrentRef.current = hoverTargetRef.current;
          applyTiltStyles(cur.x, cur.y, cur.gx, cur.gy, hoverCurrentRef.current);
          tiltRafRef.current = null;
        }
      };
      tiltRafRef.current = window.requestAnimationFrame(step);
    }, [applyTiltStyles]);

    useEffect(() => {
      return () => {
        if (tiltRafRef.current !== null && typeof window !== 'undefined') {
          window.cancelAnimationFrame(tiltRafRef.current);
          tiltRafRef.current = null;
        }
      };
    }, []);

    const resetTilt = useCallback(() => {
      hoverTargetRef.current = 0;
      tiltTargetRef.current = { x: 0, y: 0, gx: 50, gy: 50 };
      scheduleTiltStep();
    }, [scheduleTiltStep]);

    const handlePointerEnter = (event: ReactPointerEvent<HTMLDivElement>) => {
      onPointerEnter?.(event);
      if (!interactive || isReducedMotionPreferred()) return;
      if (hasFocusedEditableWithin(cardRef.current)) return;
      hoverTargetRef.current = 1;
      scheduleTiltStep();
    };

    const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
      onPointerMove?.(event);
      if (!interactive || isReducedMotionPreferred()) return;
      if (!Number.isFinite(event.clientX) || !Number.isFinite(event.clientY)) {
        return;
      }
      const el = cardRef.current;
      if (!el) return;
      if (hasFocusedEditableWithin(el)) {
        resetTilt();
        return;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
      const ny = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
      const ry = (nx - 0.5) * 2 * tiltStrength;
      const rx = (0.5 - ny) * 2 * tiltStrength;
      hoverTargetRef.current = 1;
      tiltTargetRef.current = {
        x: rx,
        y: ry,
        gx: nx * 100,
        gy: ny * 100,
      };
      scheduleTiltStep();
    };

    const handlePointerLeave = (event: ReactPointerEvent<HTMLDivElement>) => {
      onPointerLeave?.(event);
      resetTilt();
    };

    useEffect(() => {
      if (!shaderEnabled) {
        setWebglReady(false);
        return;
      }
      const canvas = canvasRef.current;
      const container = cardRef.current;
      if (
        !canvas ||
        !container ||
        typeof window === 'undefined' ||
        typeof WebGLRenderingContext === 'undefined'
      ) {
        setWebglReady(false);
        return;
      }

      let gl: WebGLRenderingContext | null = null;
      try {
        gl =
          canvas.getContext('webgl', {
            alpha: false,
            antialias: false,
            depth: false,
            stencil: false,
            premultipliedAlpha: false,
          }) ?? null;
      } catch {
        gl = null;
      }
      if (!gl) {
        setWebglReady(false);
        return;
      }
      const glCtx = gl;

      const vert = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
      const frag = compileShader(gl, gl.FRAGMENT_SHADER, fragmentShader);
      if (!vert || !frag) {
        if (vert) gl.deleteShader(vert);
        if (frag) gl.deleteShader(frag);
        setWebglReady(false);
        return;
      }

      const program = gl.createProgram();
      if (!program) {
        gl.deleteShader(vert);
        gl.deleteShader(frag);
        setWebglReady(false);
        return;
      }
      gl.attachShader(program, vert);
      gl.attachShader(program, frag);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        gl.deleteProgram(program);
        gl.deleteShader(vert);
        gl.deleteShader(frag);
        setWebglReady(false);
        return;
      }

      gl.useProgram(program);
      setWebglReady(true);

      const quad = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
        gl.STATIC_DRAW,
      );
      const aPos = gl.getAttribLocation(program, 'aPosition');
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

      const loc = (name: string) => glCtx.getUniformLocation(program, name);
      const uniforms = {
        uResolution: loc('uResolution'),
        uTime: loc('uTime'),
        uColor: loc('uColor'),
        uHighlightColor: loc('uHighlightColor'),
        uBgColor: loc('uBgColor'),
        uPositionY: loc('uPositionY'),
        uScale: loc('uScale'),
        uEffectRadius: loc('uEffectRadius'),
        uEffectBoost: loc('uEffectBoost'),
        uEdgeMin: loc('uEdgeMin'),
        uEdgeMax: loc('uEdgeMax'),
        uFalloffPower: loc('uFalloffPower'),
        uNoiseScale: loc('uNoiseScale'),
        uWidthFactor: loc('uWidthFactor'),
        uWaveAmount: loc('uWaveAmount'),
        uBranchIntensity: loc('uBranchIntensity'),
        uVerticalExtent: loc('uVerticalExtent'),
        uHorizontalExtent: loc('uHorizontalExtent'),
        uContours: loc('uContours'),
        uFlash: loc('uFlash'),
        uIntensity: loc('uIntensity'),
        uBloom: loc('uBloom'),
        uGrain: loc('uGrain'),
        uFade: loc('uFade'),
        uOpacity: loc('uOpacity'),
        uHover: loc('uHover'),
        uHoverRise: loc('uHoverRise'),
        uIntro: loc('uIntro'),
      };

      let primaryRgb = resolveCssColorToRgb(
        color,
        ['--primary', '--color-primary'],
        FALLBACK_PRIMARY,
      );
      let highlightRgb = highlightColor
        ? resolveCssColorToRgb(
            highlightColor,
            ['--accent', '--color-accent'],
            deriveLuminousHighlight(primaryRgb),
          )
        : deriveLuminousHighlight(primaryRgb);
      let surfaceRgb = resolveCssColorToRgb(
        backgroundColor,
        ['--card', '--color-surface', '--background'],
        FALLBACK_SURFACE,
      );

      const refreshThemeColors = () => {
        primaryRgb = resolveCssColorToRgb(
          color,
          ['--primary', '--color-primary'],
          FALLBACK_PRIMARY,
        );
        highlightRgb = highlightColor
          ? resolveCssColorToRgb(
              highlightColor,
              ['--accent', '--color-accent'],
              deriveLuminousHighlight(primaryRgb),
            )
          : deriveLuminousHighlight(primaryRgb);
        surfaceRgb = resolveCssColorToRgb(
          backgroundColor,
          ['--card', '--color-surface', '--background'],
          FALLBACK_SURFACE,
        );
      };

      const syncSize = () => {
        if (!gl) return;
        const rect = container.getBoundingClientRect();
        const ratio = Math.min(Math.max(1, window.devicePixelRatio || 1), dpr);
        const w = Math.max(1, Math.floor((rect.width || 320) * ratio));
        const h = Math.max(1, Math.floor((rect.height || 220) * ratio));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
          gl.viewport(0, 0, w, h);
        }
      };
      syncSize();

      const resizeObserver =
        typeof ResizeObserver !== 'undefined'
          ? new ResizeObserver(() => syncSize())
          : null;
      resizeObserver?.observe(container);

      const mutationObserver =
        typeof MutationObserver !== 'undefined'
          ? new MutationObserver(() => refreshThemeColors())
          : null;
      mutationObserver?.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-preset', 'data-theme', 'data-accent', 'data-app-bg', 'class'],
      });

      let rafId: number | null = null;
      const startClock = performance.now();
      introStartRef.current = startClock;

      const renderFrame = (now: number) => {
        if (!gl) return;
        const reduced = isReducedMotionPreferred();
        const elapsedSec =
          !autoPlay || paused || reduced ? 1.6 : ((now - startClock) / 1000) * speed;
        const introElapsed = (now - introStartRef.current) / 1000;
        const introVal =
          !intro || reduced
            ? 1
            : 1 - Math.pow(1 - Math.min(1, Math.max(0, introElapsed / 1.15)), 3);

        gl.useProgram(program);
        gl.uniform2f(uniforms.uResolution, canvas.width, canvas.height);
        gl.uniform1f(uniforms.uTime, elapsedSec);
        gl.uniform3f(uniforms.uColor, primaryRgb[0], primaryRgb[1], primaryRgb[2]);
        gl.uniform3f(
          uniforms.uHighlightColor,
          highlightRgb[0],
          highlightRgb[1],
          highlightRgb[2],
        );
        gl.uniform3f(uniforms.uBgColor, surfaceRgb[0], surfaceRgb[1], surfaceRgb[2]);
        gl.uniform1f(uniforms.uPositionY, positionY);
        gl.uniform1f(uniforms.uScale, scale);
        gl.uniform1f(uniforms.uEffectRadius, effectRadius);
        gl.uniform1f(uniforms.uEffectBoost, effectBoost);
        gl.uniform1f(uniforms.uEdgeMin, edgeMin);
        gl.uniform1f(uniforms.uEdgeMax, edgeMax);
        gl.uniform1f(uniforms.uFalloffPower, falloffPower);
        gl.uniform1f(uniforms.uNoiseScale, noiseScale);
        gl.uniform1f(uniforms.uWidthFactor, widthFactor);
        gl.uniform1f(uniforms.uWaveAmount, waveAmount);
        gl.uniform1f(uniforms.uBranchIntensity, branchIntensity);
        gl.uniform1f(uniforms.uVerticalExtent, verticalExtent);
        gl.uniform1f(uniforms.uHorizontalExtent, horizontalExtent);
        gl.uniform1f(uniforms.uContours, contours);
        gl.uniform1f(uniforms.uFlash, flash);
        gl.uniform1f(uniforms.uIntensity, intensity);
        gl.uniform1f(uniforms.uBloom, bloom);
        gl.uniform1f(uniforms.uGrain, grain);
        gl.uniform1f(uniforms.uFade, fade);
        gl.uniform1f(uniforms.uOpacity, opacity);
        gl.uniform1f(uniforms.uHover, hoverCurrentRef.current);
        gl.uniform1f(uniforms.uHoverRise, hoverRise);
        gl.uniform1f(uniforms.uIntro, introVal);

        gl.drawArrays(gl.TRIANGLES, 0, 6);

        if (autoPlay && !paused && !reduced) {
          rafId = window.requestAnimationFrame(renderFrame);
        }
      };

      renderFrame(performance.now());

      return () => {
        if (rafId !== null) window.cancelAnimationFrame(rafId);
        resizeObserver?.disconnect();
        mutationObserver?.disconnect();
        if (quad) gl?.deleteBuffer(quad);
        gl?.deleteProgram(program);
        gl?.deleteShader(vert);
        gl?.deleteShader(frag);
      };
    }, [
      shaderEnabled,
      fragmentShader,
      color,
      highlightColor,
      backgroundColor,
      speed,
      positionY,
      scale,
      effectRadius,
      effectBoost,
      edgeMin,
      edgeMax,
      falloffPower,
      noiseScale,
      widthFactor,
      waveAmount,
      branchIntensity,
      verticalExtent,
      horizontalExtent,
      contours,
      flash,
      intensity,
      bloom,
      grain,
      fade,
      opacity,
      hoverRise,
      intro,
      autoPlay,
      paused,
      dpr,
    ]);

    const mergedStyle: CSSProperties = {
      width: typeof width === 'number' ? `${width}px` : width,
      height: typeof height === 'number' ? `${height}px` : height,
      borderRadius,
      ...style,
    };

    return (
      <div
        ref={cardRef}
        data-3d-card="true"
        data-shader-enabled={shaderEnabled ? 'true' : 'false'}
        onPointerEnter={handlePointerEnter}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onFocusCapture={() => {
          if (hasFocusedEditableWithin(cardRef.current)) {
            resetTilt();
          }
        }}
        className={cn(
          'vf-3d-card',
          shaderEnabled ? 'vf-shader-card' : 'vf-3d-card-pure',
          className,
        )}
        style={mergedStyle}
        {...rest}
      >
        {shaderEnabled && (
          <div
            aria-hidden="true"
            data-shader-flame="true"
            className={cn(
              'vf-shader-flame-layer',
              !webglReady && 'is-css-fallback',
            )}
            style={blur > 0 ? { filter: `blur(${blur}px)` } : undefined}
          >
            <canvas ref={canvasRef} className="vf-shader-canvas" />
          </div>
        )}
        <div className={cn('vf-3d-card-content', contentClassName)}>
          {children}
        </div>
      </div>
    );
  },
);

export type Tilt3DCardProps = Omit<
  ShaderCardProps,
  'shaderEnabled' | 'blur' | 'fragmentShader'
>;

/**
 * Pure 3D tactile perspective card (zero blur, zero flame shader) for
 * Revision Cards and Memorization Mode Cards.
 */
export const Tilt3DCard = forwardRef<ShaderCardHandle, Tilt3DCardProps>(
  function Tilt3DCard(props, ref) {
    return (
      <ShaderCard
        ref={ref}
        shaderEnabled={false}
        blur={0}
        tiltStrength={6}
        parallax={0.85}
        {...props}
      />
    );
  },
);

export default ShaderCard;
