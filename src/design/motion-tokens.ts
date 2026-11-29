/** One clock for route, skeleton entry/exit and content assembly. */
export const PAGE_MOTION = {
  durationMs: 400,
  duration: 0.4,
  ease: [0.22, 1, 0.36, 1] as [number, number, number, number],
  revealDelayMs: 120,
  minimumVisibleMs: 400,
  assemblyStepMs: 40,
} as const;
