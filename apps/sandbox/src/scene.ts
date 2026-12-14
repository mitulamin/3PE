import type { SceneDescription } from '3pe';

/**
 * Greybox only: a floor, crates, two ramps, and a platform.
 * This is a mechanics test bed, not a game level.
 * Spawn faces -Z, which is the default camera yaw.
 */
export const sandboxScene = {
  spawn: [0, 0, 4],
  gravity: 24,
  bodies: [
    { shape: 'box', position: [-24, -1, -24], size: [48, 1, 48], color: [0.55, 0.58, 0.62] },
    { shape: 'box', position: [2.2, 0, 1.2], size: [1.2, 1, 1.2], color: [0.48, 0.5, 0.55] },
    { shape: 'box', position: [1.5, 0, -2], size: [2, 0.35, 2], color: [0.68, 0.7, 0.74] },
    { shape: 'box', position: [-3, 0, -3], size: [1.6, 1.5, 1.6], color: [0.45, 0.48, 0.52] },
    { shape: 'box', position: [-1.2, 0, -7], size: [1.1, 2.5, 1.1], color: [0.36, 0.38, 0.42] },
    { shape: 'box', position: [3.2, 0, -6.5], size: [2.2, 1, 1.6], color: [0.5, 0.53, 0.58] },
    { shape: 'box', position: [-2, 0, -16], size: [6, 1.2, 4], color: [0.58, 0.6, 0.64] },
    { shape: 'box', position: [1.5, 1.2, -15.2], size: [1.2, 1.2, 1.2], color: [0.4, 0.42, 0.46] },
    { shape: 'ramp', position: [0, 0, -12], size: [3, 1.2, 4], up: '-z', color: [0.62, 0.55, 0.48] },
    { shape: 'box', position: [-10, 0, -8], size: [3, 0.8, 3], color: [0.52, 0.54, 0.57] },
    { shape: 'ramp', position: [-9.5, 0, -5], size: [2, 0.8, 3.5], up: '-z', color: [0.66, 0.58, 0.5] },
  ],
} as const satisfies SceneDescription;
