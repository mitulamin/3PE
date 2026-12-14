/**
 * Public API for the 3PE engine core.
 *
 * A future game repo depends on the `3pe` package and passes its own
 * {@link SceneDescription} to {@link Engine.start}. This package is not
 * published to npm. Build `packages/engine` first (`pnpm --filter 3pe build`);
 * the entry point is `dist/index.js`. See the repository README for workspace,
 * file, and tarball installs. Game worlds and characters do not belong here.
 */
export { Engine } from './engine.js';
export type { EngineOptions, FrameInfo } from './engine.js';

export { parseScene } from './scene/load.js';
export type { SceneDescription, SceneBody, SceneBox, SceneRamp, RampDirection, Vec3 } from './scene/types.js';

export { createDefaultActionMap, evaluateActionMap, defaultControlLines } from './input/actions.js';
export type { ActionMap, DigitalMove } from './input/actions.js';
