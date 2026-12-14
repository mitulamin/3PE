import { approach } from '../math/vec3.js';
import type { RuntimeBody } from '../scene/load.js';
import {
  circleHitsRect,
  highestAtOrBelow,
  pushCircleOutOfRect,
  slopeAngle,
  supportHeight,
  surfaceY,
} from './collision.js';

export interface ControllerOptions {
  radius: number;
  height: number;
  walkSpeed: number;
  sprintSpeed: number;
  gravity: number;
  maxStep: number;
  snapDown: number;
  slopeLimit: number;
  skin: number;
  acceleration: number;
}

export function defaultControllerOptions(gravity: number): ControllerOptions {
  return {
    radius: 0.3,
    height: 1.7,
    walkSpeed: 4.5,
    sprintSpeed: 8,
    gravity,
    maxStep: 0.45,
    snapDown: 0.4,
    slopeLimit: (50 * Math.PI) / 180,
    skin: 0.02,
    acceleration: 30,
  };
}

/**
 * Kinematic capsule. The position is the feet. Movement is camera-relative.
 * Discrete slides against boxes; walkable ramps are followed by ground snap.
 */
export class CapsuleController {
  readonly position: { x: number; y: number; z: number };
  facingYaw = 0;
  grounded = false;
  private vx = 0;
  private vy = 0;
  private vz = 0;

  constructor(
    spawn: { x: number; y: number; z: number },
    private readonly bodies: readonly RuntimeBody[],
    private readonly options: ControllerOptions,
  ) {
    this.position = { x: spawn.x, y: spawn.y, z: spawn.z };
    this.snapToGround(true);
  }

  update(dt: number, moveX: number, moveY: number, cameraYaw: number, sprint: boolean): void {
    if (dt <= 0) return;
    const { walkSpeed, sprintSpeed, acceleration, radius } = this.options;
    const sin = Math.sin(cameraYaw);
    const cos = Math.cos(cameraYaw);
    let wishX = sin * moveY + cos * moveX;
    let wishZ = -cos * moveY + sin * moveX;
    const wish = Math.hypot(wishX, wishZ);
    if (wish > 1) {
      wishX /= wish;
      wishZ /= wish;
    }
    if (wish > 1e-4) this.facingYaw = Math.atan2(wishX, -wishZ);

    const speed = sprint ? sprintSpeed : walkSpeed;
    const rate = wish > 1e-4 ? acceleration : acceleration * 1.6;
    this.vx = approach(this.vx, wishX * speed, rate * dt);
    this.vz = approach(this.vz, wishZ * speed, rate * dt);

    const distance = Math.hypot(this.vx * dt, this.vz * dt);
    const substeps = Math.max(1, Math.ceil(distance / Math.max(radius * 0.5, 0.05)));
    const stepDt = dt / substeps;
    for (let i = 0; i < substeps; i++) {
      this.position.x += this.vx * stepDt;
      this.position.z += this.vz * stepDt;
      this.resolveHorizontal();
    }
    this.applyVertical(dt);
  }

  private resolveHorizontal(): void {
    const { radius, height, skin } = this.options;
    const feet = this.position.y;
    const head = feet + height;
    for (let iteration = 0; iteration < 4; iteration++) {
      let moved = false;
      for (const body of this.bodies) {
        if (head <= body.minY + skin) continue;
        if (body.shape === 'box') {
          if (feet >= body.maxY - skin) continue;
          if (body.maxY <= feet + this.options.maxStep) continue;
        } else if (!this.rampBlocks(body, feet)) {
          continue;
        }
        const pushed = pushCircleOutOfRect(
          this.position.x,
          this.position.z,
          radius,
          body.minX,
          body.maxX,
          body.minZ,
          body.maxZ,
          skin,
        );
        if (!pushed.hit) continue;
        this.position.x = pushed.x;
        this.position.z = pushed.z;
        const into = this.vx * pushed.nx + this.vz * pushed.nz;
        if (into < 0) {
          this.vx -= pushed.nx * into;
          this.vz -= pushed.nz * into;
        }
        moved = true;
      }
      if (!moved) break;
    }
  }

  /** A ramp blocks when the contact is too high or too steep to step onto. */
  private rampBlocks(body: RuntimeBody, feet: number): boolean {
    const { radius, maxStep, slopeLimit, skin } = this.options;
    if (!circleHitsRect(this.position.x, this.position.z, radius, body)) return false;
    const sx = Math.max(body.minX, Math.min(body.maxX, this.position.x));
    const sz = Math.max(body.minZ, Math.min(body.maxZ, this.position.z));
    const y = surfaceY(body, sx, sz);
    if (feet >= y - skin) return false;
    if (slopeAngle(body) <= slopeLimit && y <= feet + maxStep) return false;
    return true;
  }

  private applyVertical(dt: number): void {
    const { gravity, maxStep, snapDown, slopeLimit, skin } = this.options;
    if (this.grounded) {
      const support = supportHeight(
        this.position.x,
        this.position.z,
        this.position.y,
        maxStep,
        this.bodies,
        slopeLimit,
        skin,
      );
      if (support !== null && support >= this.position.y - snapDown) {
        this.position.y = support;
        this.vy = 0;
        this.grounded = true;
        return;
      }
      this.grounded = false;
    }

    const startY = this.position.y;
    this.vy -= gravity * dt;
    this.position.y += this.vy * dt;
    const landed = highestAtOrBelow(this.position.x, this.position.z, startY + skin, this.bodies);
    if (landed !== null && this.position.y <= landed) {
      this.position.y = landed;
      this.vy = 0;
      this.grounded = true;
    } else {
      this.grounded = false;
    }
  }

  private snapToGround(allowDrop: boolean): void {
    const { maxStep, snapDown, slopeLimit, skin } = this.options;
    const support = supportHeight(
      this.position.x,
      this.position.z,
      this.position.y,
      maxStep,
      this.bodies,
      slopeLimit,
      skin,
    );
    if (support === null) {
      this.grounded = false;
      return;
    }
    if (this.position.y <= support || (allowDrop && support >= this.position.y - snapDown)) {
      this.position.y = support;
      this.grounded = true;
    }
  }
}
