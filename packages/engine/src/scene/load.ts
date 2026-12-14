import type { RampDirection, SceneBody, SceneDescription, Vec3 } from './types.js';

export interface RuntimeBody {
  shape: 'box' | 'ramp';
  minX: number;
  minY: number;
  minZ: number;
  maxX: number;
  maxY: number;
  maxZ: number;
  color: [number, number, number];
  up?: RampDirection;
}

export interface LoadedScene {
  spawn: [number, number, number];
  gravity: number;
  bodies: RuntimeBody[];
}

const DEFAULT_COLOR: [number, number, number] = [0.62, 0.64, 0.68];
const RAMP_DIRECTIONS = new Set<RampDirection>(['+x', '-x', '+z', '-z']);

export function loadScene(scene: SceneDescription): LoadedScene {
  if (!scene || typeof scene !== 'object') {
    throw new Error('Scene description is missing.');
  }
  if (!Array.isArray(scene.bodies) || scene.bodies.length === 0) {
    throw new Error('Scene needs at least one body.');
  }
  const spawn = expectVec3(scene.spawn, 'spawn');
  const gravity = scene.gravity ?? 24;
  if (!Number.isFinite(gravity) || gravity < 0) {
    throw new Error('Scene gravity must be a non-negative number.');
  }
  return {
    spawn,
    gravity,
    bodies: scene.bodies.map((body, index) => compileBody(body, index)),
  };
}

/** Parse a JSON scene description and validate it. */
export function parseScene(json: string): SceneDescription {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    throw new Error('Scene JSON is not valid.');
  }
  const loaded = loadScene(value as SceneDescription);
  return {
    spawn: loaded.spawn,
    gravity: loaded.gravity,
    bodies: (value as SceneDescription).bodies,
  };
}

function compileBody(body: SceneBody, index: number): RuntimeBody {
  const label = `bodies[${index}]`;
  if (!body || typeof body !== 'object') throw new Error(`${label} is not a body.`);
  const position = expectVec3(body.position, `${label}.position`);
  const size = expectVec3(body.size, `${label}.size`);
  if (size[0] <= 0 || size[1] <= 0 || size[2] <= 0) {
    throw new Error(`${label}.size components must be greater than 0.`);
  }
  const color = body.color ? expectColor(body.color, `${label}.color`) : DEFAULT_COLOR;
  const compiled: RuntimeBody = {
    shape: body.shape,
    minX: position[0],
    minY: position[1],
    minZ: position[2],
    maxX: position[0] + size[0],
    maxY: position[1] + size[1],
    maxZ: position[2] + size[2],
    color,
  };
  if (body.shape === 'box') return compiled;
  if (body.shape === 'ramp') {
    if (!RAMP_DIRECTIONS.has(body.up)) {
      throw new Error(`${label}.up must be +x, -x, +z, or -z.`);
    }
    compiled.up = body.up;
    return compiled;
  }
  throw new Error(`${label}.shape must be "box" or "ramp".`);
}

function expectVec3(value: unknown, label: string): [number, number, number] {
  if (!Array.isArray(value) || value.length !== 3) {
    throw new Error(`${label} must be an [x, y, z] tuple.`);
  }
  const [x, y, z] = value;
  if (typeof x !== 'number' || typeof y !== 'number' || typeof z !== 'number') {
    throw new Error(`${label} must be an [x, y, z] tuple.`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
    throw new Error(`${label} must be finite.`);
  }
  return [x, y, z];
}

function expectColor(value: Vec3, label: string): [number, number, number] {
  const color = expectVec3(value, label);
  return color.map((channel) => Math.max(0, Math.min(1, channel))) as [number, number, number];
}
