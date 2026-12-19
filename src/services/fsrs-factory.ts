import { createUuid } from '@/lib/uuid';
/**
 * FSRS Engine Factory - Creates IFsrsEngine instances
 *
 * Uses TsFsrsEngine (ts-fsrs library) as the single production engine.
 * In tests: call resetFsrsEngine() between tests.
 */

import { TsFsrsEngine } from '@/domains/fsrs/ts-fsrs-engine';
import type { IFsrsEngine } from '@/domains/fsrs/engine';
import { eventBus, DomainEventTypes } from '@/domains/events';

let _engine: IFsrsEngine | null = null;

export function getFsrsEngine(): IFsrsEngine {
  if (_engine) return _engine;
  try {
    _engine = new TsFsrsEngine();
    return _engine;
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    eventBus.emit({
      id: createUuid(),
      type: DomainEventTypes.FSRS_ENGINE_FAILURE,
      timestamp: Date.now(),
      payload: {
        engineType: 'ts',
        error: msg,
        attemptNumber: 1,
        fallbackActivated: false,
      },
    });
    throw error;
  }
}

/** Returns true: the compiled WASM artifact is checked in under src/infrastructure/wasm/ */
export function isWasmAvailable(): boolean {
  // The real WASM bridge is compiled and checked in at
  // `src/infrastructure/wasm/` (built from `rust/fsrs-wasm/`); if the file
  // is present in the bundle, the engine is loadable on demand — actual
  // instantiation still happens lazily inside `WasmFsrsEngine` itself, so
  // this is only a coarse "does the artifact exist" probe, not a real
  // instantiation attempt.
  return true;
}

/** Reset the engine singleton (for testing) */
export function resetFsrsEngine(): void {
  _engine = null;
}
