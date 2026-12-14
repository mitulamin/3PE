import { clamp } from '../math/vec3.js';
import type { RuntimeBody } from '../scene/load.js';

export interface CirclePush {
  x: number;
  z: number;
  nx: number;
  nz: number;
  hit: boolean;
}

/** Height of a ramp surface at an xz point. Boxes use their top. */
export function surfaceY(body: RuntimeBody, x: number, z: number): number {
  if (body.shape === 'box' || !body.up) return body.maxY;
  const rise = body.maxY - body.minY;
  if (body.up === '+x' || body.up === '-x') {
    const span = body.maxX - body.minX;
    let t = span === 0 ? 0 : (x - body.minX) / span;
    if (body.up === '-x') t = 1 - t;
    return body.minY + clamp(t, 0, 1) * rise;
  }
  const span = body.maxZ - body.minZ;
  let t = span === 0 ? 0 : (z - body.minZ) / span;
  if (body.up === '-z') t = 1 - t;
  return body.minY + clamp(t, 0, 1) * rise;
}

export function slopeAngle(body: RuntimeBody): number {
  if (body.shape === 'box' || !body.up) return 0;
  const rise = body.maxY - body.minY;
  const run = body.up === '+x' || body.up === '-x' ? body.maxX - body.minX : body.maxZ - body.minZ;
  return Math.atan2(rise, Math.max(run, 1e-6));
}

export function pointInRect(x: number, z: number, body: RuntimeBody): boolean {
  return x >= body.minX && x <= body.maxX && z >= body.minZ && z <= body.maxZ;
}

/**
 * Highest walkable surface at xz that the capsule can stand on from `feet`.
 * Steep ramps are not climbed; they only count when the surface is already
 * under the feet.
 */
export function supportHeight(
  x: number,
  z: number,
  feet: number,
  maxStep: number,
  bodies: readonly RuntimeBody[],
  slopeLimit: number,
  skin: number,
): number | null {
  const maxSurface = feet + maxStep;
  let best: number | null = null;
  for (const body of bodies) {
    if (!pointInRect(x, z, body)) continue;
    const y = surfaceY(body, x, z);
    if (y > maxSurface + skin) continue;
    if (body.shape === 'ramp' && slopeAngle(body) > slopeLimit && y > feet + skin) continue;
    if (best === null || y > best) best = y;
  }
  return best;
}

/** Highest surface at or below `limit`. Used to land while falling, including steep ramps. */
export function highestAtOrBelow(
  x: number,
  z: number,
  limit: number,
  bodies: readonly RuntimeBody[],
): number | null {
  let best: number | null = null;
  for (const body of bodies) {
    if (!pointInRect(x, z, body)) continue;
    const y = surfaceY(body, x, z);
    if (y > limit) continue;
    if (best === null || y > best) best = y;
  }
  return best;
}

export function circleHitsRect(x: number, z: number, radius: number, body: RuntimeBody): boolean {
  const cx = clamp(x, body.minX, body.maxX);
  const cz = clamp(z, body.minZ, body.maxZ);
  const dx = x - cx;
  const dz = z - cz;
  return dx * dx + dz * dz < radius * radius;
}

/** Push a circle out of an xz rectangle. `nx/nz` is the outward push direction. */
export function pushCircleOutOfRect(
  x: number,
  z: number,
  radius: number,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  skin: number,
): CirclePush {
  const cx = clamp(x, minX, maxX);
  const cz = clamp(z, minZ, maxZ);
  const dx = x - cx;
  const dz = z - cz;
  const distSq = dx * dx + dz * dz;
  if (distSq >= radius * radius) return { x, z, nx: 0, nz: 0, hit: false };

  if (distSq <= 1e-10) {
    const left = x - minX;
    const right = maxX - x;
    const down = z - minZ;
    const up = maxZ - z;
    const min = Math.min(left, right, down, up);
    if (min === left) return { x: minX - radius - skin, z, nx: -1, nz: 0, hit: true };
    if (min === right) return { x: maxX + radius + skin, z, nx: 1, nz: 0, hit: true };
    if (min === down) return { x, z: minZ - radius - skin, nx: 0, nz: -1, hit: true };
    return { x, z: maxZ + radius + skin, nx: 0, nz: 1, hit: true };
  }

  const dist = Math.sqrt(distSq);
  const nx = dx / dist;
  const nz = dz / dist;
  const pen = radius - dist + skin;
  return { x: x + nx * pen, z: z + nz * pen, nx, nz, hit: true };
}

/** True when a sample lies in a solid box or under a ramp surface. */
export function pointInSolid(x: number, y: number, z: number, bodies: readonly RuntimeBody[]): boolean {
  for (const body of bodies) {
    if (x < body.minX || x > body.maxX || z < body.minZ || z > body.maxZ) continue;
    if (y < body.minY) continue;
    const top = body.shape === 'ramp' ? surfaceY(body, x, z) : body.maxY;
    if (y <= top) return true;
  }
  return false;
}
