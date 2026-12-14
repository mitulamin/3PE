import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseScene } from '../dist/index.js';
import { CapsuleController, defaultControllerOptions } from '../dist/physics/capsule-controller.js';
import { surfaceY } from '../dist/physics/collision.js';
import type { RuntimeBody } from '../dist/scene/load.js';

const DT = 1 / 60;
const FACE_X = Math.PI / 2;

function floor(): RuntimeBody {
  return {
    shape: 'box',
    minX: -30,
    minY: -1,
    minZ: -30,
    maxX: 30,
    maxY: 0,
    maxZ: 30,
    color: [0.5, 0.5, 0.5],
  };
}

function walk(bodies: RuntimeBody[], seconds: number, sprint = false, spawnX = 0, spawnY = 0): CapsuleController {
  const controller = new CapsuleController({ x: spawnX, y: spawnY, z: 0 }, bodies, defaultControllerOptions(24));
  const frames = Math.round(seconds / DT);
  for (let i = 0; i < frames; i++) controller.update(DT, 0, 1, FACE_X, sprint);
  return controller;
}

test('capsule does not pass through a solid box', () => {
  const wall: RuntimeBody = {
    shape: 'box',
    minX: 2,
    minY: 0,
    minZ: -2,
    maxX: 4,
    maxY: 2,
    maxZ: 2,
    color: [0.4, 0.4, 0.4],
  };
  const controller = walk([floor(), wall], 2);
  assert.ok(controller.position.x < 1.85, `x ${controller.position.x} crossed the wall`);
  assert.ok(controller.position.x > 1.5, `x ${controller.position.x} never reached the wall`);
  assert.ok(Math.abs(controller.position.z) < 0.05);
  assert.equal(controller.grounded, true);
});

test('capsule steps onto a low box', () => {
  const step: RuntimeBody = {
    shape: 'box',
    minX: 1,
    minY: 0,
    minZ: -2,
    maxX: 20,
    maxY: 0.35,
    maxZ: 2,
    color: [0.4, 0.4, 0.4],
  };
  const controller = walk([floor(), step], 1.2);
  assert.ok(controller.position.x > 2, `x ${controller.position.x}`);
  assert.ok(Math.abs(controller.position.y - 0.35) < 0.02, `y ${controller.position.y}`);
});

test('capsule walks up a ramp and stays on the slope', () => {
  const ramp: RuntimeBody = {
    shape: 'ramp',
    minX: 0,
    minY: 0,
    minZ: -2,
    maxX: 4,
    maxY: 1,
    maxZ: 2,
    color: [0.5, 0.4, 0.4],
    up: '+x',
  };
  const controller = new CapsuleController({ x: -0.4, y: 0, z: 0 }, [floor(), ramp], defaultControllerOptions(24));
  let sampled = 0;
  for (let i = 0; i < 240; i++) {
    controller.update(DT, 0, 1, FACE_X, false);
    if (controller.position.x > 1.6 && controller.position.x < 2.6) {
      sampled = Math.max(sampled, controller.position.y);
      assert.equal(controller.grounded, true);
    }
  }
  assert.ok(sampled > 0.4, `peak y on the slope was ${sampled}`);
});

test('capsule walks a rising -z ramp onto a platform', () => {
  const ramp: RuntimeBody = {
    shape: 'ramp',
    minX: 0,
    minY: 0,
    minZ: -12,
    maxX: 3,
    maxY: 1.2,
    maxZ: -8,
    color: [0.5, 0.4, 0.4],
    up: '-z',
  };
  const platform: RuntimeBody = {
    shape: 'box',
    minX: -2,
    minY: 0,
    minZ: -16,
    maxX: 4,
    maxY: 1.2,
    maxZ: -12,
    color: [0.5, 0.5, 0.5],
  };
  const controller = new CapsuleController(
    { x: 1.5, y: 0, z: -6 },
    [floor(), ramp, platform],
    defaultControllerOptions(24),
  );
  let onPlatform = false;
  for (let i = 0; i < 160; i++) {
    controller.update(DT, 0, 1, 0, false);
    const { y, z } = controller.position;
    if (z < -12.2 && z > -15.5) {
      onPlatform = true;
      assert.ok(Math.abs(y - 1.2) < 0.05, `y ${y} at z ${z}`);
      assert.equal(controller.grounded, true);
    }
  }
  assert.equal(onPlatform, true);
});

test('capsule does not climb a steep ramp', () => {
  const ramp: RuntimeBody = {
    shape: 'ramp',
    minX: 1,
    minY: 0,
    minZ: -3,
    maxX: 1.5,
    maxY: 2,
    maxZ: 3,
    color: [0.5, 0.4, 0.4],
    up: '+x',
  };
  const controller = walk([floor(), ramp], 2);
  assert.ok(controller.position.y < 0.25, `y ${controller.position.y} climbed the steep ramp`);
  assert.ok(controller.position.x < 1.2, `x ${controller.position.x}`);
});

test('sprint covers more ground than a walk', () => {
  const walking = walk([floor()], 1);
  const sprinting = walk([floor()], 1, true);
  assert.ok(sprinting.position.x > walking.position.x + 1);
});

test('falling lands on the floor', () => {
  const controller = new CapsuleController({ x: 0, y: 3, z: 0 }, [floor()], defaultControllerOptions(24));
  assert.equal(controller.grounded, false);
  for (let i = 0; i < 90; i++) controller.update(DT, 0, 0, 0, false);
  assert.ok(Math.abs(controller.position.y) < 0.02, `y ${controller.position.y}`);
  assert.equal(controller.grounded, true);
});

test('ramp surface rises toward the declared up axis', () => {
  const ramp: RuntimeBody = {
    shape: 'ramp',
    minX: 0,
    minY: 0,
    minZ: 0,
    maxX: 2,
    maxY: 1,
    maxZ: 4,
    color: [1, 1, 1],
    up: '-z',
  };
  assert.ok(Math.abs(surfaceY(ramp, 1, 0) - 1) < 1e-6);
  assert.ok(Math.abs(surfaceY(ramp, 1, 4)) < 1e-6);
});

test('parseScene accepts a floor and rejects an empty world', () => {
  const scene = parseScene(
    JSON.stringify({
      spawn: [0, 1, 0],
      bodies: [{ shape: 'box', position: [-1, -1, -1], size: [2, 1, 2] }],
    }),
  );
  assert.deepEqual(scene.spawn, [0, 1, 0]);
  assert.throws(() => parseScene('{"spawn":[0,0,0],"bodies":[]}'), /at least one body/);
  assert.throws(() => parseScene('{'), /not valid/);
});
