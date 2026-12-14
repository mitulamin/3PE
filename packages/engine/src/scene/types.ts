/** Finite x, y, z. Y is up. Units are metres. */
export type Vec3 = readonly [number, number, number];

/** Direction the ramp surface rises across its footprint. */
export type RampDirection = '+x' | '-x' | '+z' | '-z';

export interface SceneBox {
  readonly shape: 'box';
  /** Minimum corner. */
  readonly position: Vec3;
  /** Full extent on each axis. */
  readonly size: Vec3;
  /** Linear RGB, 0..1. Omitted bodies use mid grey. */
  readonly color?: Vec3;
}

export interface SceneRamp {
  readonly shape: 'ramp';
  /** Minimum corner of the footprint. Position Y is the low base. */
  readonly position: Vec3;
  /** X extent, rise, Z extent. The rise is size Y. */
  readonly size: Vec3;
  readonly up: RampDirection;
  readonly color?: Vec3;
}

export type SceneBody = SceneBox | SceneRamp;

/**
 * Everything the engine knows how to load. A game repo owns the data;
 * this repo's sandbox supplies a greybox. There is no world file format
 * beyond this JSON-compatible description.
 */
export interface SceneDescription {
  readonly spawn: Vec3;
  /** Metres per second squared. Defaults to 24. */
  readonly gravity?: number;
  readonly bodies: readonly SceneBody[];
}
