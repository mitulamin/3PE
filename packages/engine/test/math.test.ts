import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mat4LookAt, mat4Perspective, mat4ScaleTranslation, mat4TransformPoint } from '../dist/math/mat4.js';
import { createCapsuleMesh, createRampMesh } from '../dist/renderer/geometry.js';
import type { MeshData } from '../dist/renderer/geometry.js';

test('lookAt places the target in front of the camera', () => {
  const view = mat4LookAt({ x: 0, y: 1, z: 5 }, { x: 0, y: 1, z: 0 }, { x: 0, y: 1, z: 0 });
  const point = mat4TransformPoint(view, 0, 1, 0);
  assert.ok(Math.abs(point[0]) < 1e-5);
  assert.ok(Math.abs(point[1]) < 1e-5);
  assert.ok(point[2] < 0);
});

test('perspective maps the near and far planes into WebGPU clip z', () => {
  const projection = mat4Perspective(Math.PI / 3, 1, 0.1, 100);
  const near = mat4TransformPoint(projection, 0, 0, -0.1);
  const far = mat4TransformPoint(projection, 0, 0, -100);
  assert.ok(Math.abs(near[2]) < 1e-5);
  assert.ok(Math.abs(far[2] - 1) < 1e-4);
});

test('scale and translation land on the expected point', () => {
  const model = mat4ScaleTranslation(2, 3, 4, 10, 0, -5);
  const point = mat4TransformPoint(model, 0.5, 0.5, 0.5);
  assert.ok(Math.abs(point[0] - 11) < 1e-5);
  assert.ok(Math.abs(point[1] - 1.5) < 1e-5);
  assert.ok(Math.abs(point[2] - -3) < 1e-5);
});

function assertMesh(mesh: MeshData, label: string): void {
  assert.equal(mesh.vertices.length % 6, 0, label);
  assert.equal(mesh.indices.length % 3, 0, label);
  const vertexCount = mesh.vertices.length / 6;
  for (const index of mesh.indices) assert.ok(index < vertexCount, label);
}

test('ramp slope faces up and a -z ramp is high at min z', () => {
  const rising = createRampMesh(4, 1, 2, '+x');
  assertMesh(rising, '+x ramp');
  assert.ok(rising.vertices[4]! > 0.2);

  const towardMinZ = createRampMesh(4, 1.2, 2, '-z');
  assertMesh(towardMinZ, '-z ramp');
  assert.ok(towardMinZ.vertices[4]! > 0.2);
  let highZ = Infinity;
  for (let i = 0; i < towardMinZ.vertices.length; i += 6) {
    if (towardMinZ.vertices[i + 1]! > 1) highZ = Math.min(highZ, towardMinZ.vertices[i + 2]!);
  }
  assert.ok(highZ < 0.01);
});

test('capsule mesh stands on y = 0 and reaches its height', () => {
  const mesh = createCapsuleMesh(0.3, 1.7);
  assertMesh(mesh, 'capsule');
  let minY = Infinity;
  let maxY = -Infinity;
  let maxRadius = 0;
  for (let i = 0; i < mesh.vertices.length; i += 6) {
    const x = mesh.vertices[i]!;
    const y = mesh.vertices[i + 1]!;
    const z = mesh.vertices[i + 2]!;
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
    maxRadius = Math.max(maxRadius, Math.hypot(x, z));
    const nx = mesh.vertices[i + 3]!;
    const ny = mesh.vertices[i + 4]!;
    const nz = mesh.vertices[i + 5]!;
    const length = Math.hypot(nx, ny, nz);
    assert.ok(Math.abs(length - 1) < 1e-4);
  }
  assert.ok(Math.abs(minY) < 1e-4);
  assert.ok(Math.abs(maxY - 1.7) < 1e-4);
  assert.ok(Math.abs(maxRadius - 0.3) < 1e-4);
});
