import type { MutableVec3 } from '../math/vec3.js';
import { clamp } from '../math/vec3.js';
import { pointInSolid } from '../physics/collision.js';
import type { RuntimeBody } from '../scene/load.js';

export interface CameraPose {
  eye: MutableVec3;
  target: MutableVec3;
}

/**
 * Orbit camera behind a pivot on the capsule. Yaw 0 looks toward -Z.
 * Pitch positive raises the camera and looks down. A segment march pulls
 * the camera in before it would rest inside a solid.
 */
export class ThirdPersonCamera {
  yaw = 0;
  pitch = 0.38;
  distance = 5.2;

  constructor(
    private readonly minPitch = -0.15,
    private readonly maxPitch = 1.15,
    private readonly minDistance = 1.6,
    private readonly maxDistance = 8,
    private readonly clearance = 0.7,
    private readonly bias = 0.28,
  ) {}

  applyLook(lookX: number, lookY: number, zoom: number): void {
    this.yaw += lookX;
    this.pitch = clamp(this.pitch + lookY, this.minPitch, this.maxPitch);
    this.distance = clamp(this.distance + zoom, this.minDistance, this.maxDistance);
  }

  pose(feet: { x: number; y: number; z: number }, bodyHeight: number, bodies: readonly RuntimeBody[]): CameraPose {
    const pivot = {
      x: feet.x,
      y: feet.y + bodyHeight * 0.72,
      z: feet.z,
    };
    const cp = Math.cos(this.pitch);
    const sp = Math.sin(this.pitch);
    const desired = {
      x: pivot.x - Math.sin(this.yaw) * cp * this.distance,
      y: pivot.y + sp * this.distance,
      z: pivot.z + Math.cos(this.yaw) * cp * this.distance,
    };
    return {
      eye: pullCamera(pivot, desired, bodies, this.clearance, this.bias),
      target: pivot,
    };
  }
}

export function pullCamera(
  pivot: MutableVec3,
  desired: MutableVec3,
  bodies: readonly RuntimeBody[],
  minDistance: number,
  bias: number,
): MutableVec3 {
  const dx = desired.x - pivot.x;
  const dy = desired.y - pivot.y;
  const dz = desired.z - pivot.z;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < 1e-4) return { x: pivot.x, y: pivot.y, z: pivot.z };

  const steps = Math.max(1, Math.ceil(dist / 0.12));
  let hit = false;
  let allowed = dist;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    if (pointInSolid(pivot.x + dx * t, pivot.y + dy * t, pivot.z + dz * t, bodies)) {
      hit = true;
      allowed = Math.max(0, ((i - 1) / steps) * dist - bias);
      break;
    }
  }

  let use = hit ? allowed : dist;
  if (use < minDistance) {
    const t = minDistance / dist;
    if (!pointInSolid(pivot.x + dx * t, pivot.y + dy * t, pivot.z + dz * t, bodies)) {
      use = minDistance;
    }
  }
  const scale = use / dist;
  return {
    x: pivot.x + dx * scale,
    y: pivot.y + dy * scale,
    z: pivot.z + dz * scale,
  };
}
