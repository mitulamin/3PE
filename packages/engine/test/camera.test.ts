import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pullCamera } from '../dist/camera/third-person.js';
import { pointInSolid } from '../dist/physics/collision.js';
import type { RuntimeBody } from '../dist/scene/load.js';

const box: RuntimeBody = {
  shape: 'box',
  minX: 0,
  minY: 0,
  minZ: 0,
  maxX: 2,
  maxY: 2,
  maxZ: 2,
  color: [0.4, 0.4, 0.4],
};

test('camera pull-in stops before the eye rests inside a box', () => {
  assert.equal(pointInSolid(1, 1, 1, [box]), true);
  assert.equal(pointInSolid(-1, 1, 1, [box]), false);

  const pivot = { x: -2, y: 1, z: 1 };
  const desired = { x: 1, y: 1, z: 1 };
  const eye = pullCamera(pivot, desired, [box], 0.7, 0.28);
  assert.equal(pointInSolid(eye.x, eye.y, eye.z, [box]), false);
  assert.ok(eye.x < 0, `eye x ${eye.x} is still inside or past the wall`);
  assert.ok(eye.x > pivot.x);
});

test('an unobstructed camera stays on the desired point', () => {
  const pivot = { x: 0, y: 2, z: 0 };
  const desired = { x: 0, y: 3, z: 4 };
  const eye = pullCamera(pivot, desired, [box], 0.7, 0.28);
  assert.ok(Math.abs(eye.x - desired.x) < 1e-6);
  assert.ok(Math.abs(eye.y - desired.y) < 1e-6);
  assert.ok(Math.abs(eye.z - desired.z) < 1e-6);
});
