import type { RampDirection } from '../scene/types.js';

export interface MeshData {
  vertices: Float32Array;
  indices: Uint16Array;
}

/** Unit cube centered on the origin. Scale it with the model matrix. */
export function createBoxMesh(): MeshData {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const face = (normal: [number, number, number], verts: [number, number, number][]) => {
    const base = positions.length / 3;
    for (const vert of verts) {
      positions.push(vert[0], vert[1], vert[2]);
      normals.push(normal[0], normal[1], normal[2]);
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  const h = 0.5;
  face([1, 0, 0], [[h, -h, -h], [h, h, -h], [h, h, h], [h, -h, h]]);
  face([-1, 0, 0], [[-h, -h, h], [-h, h, h], [-h, h, -h], [-h, -h, -h]]);
  face([0, 1, 0], [[-h, h, -h], [-h, h, h], [h, h, h], [h, h, -h]]);
  face([0, -1, 0], [[-h, -h, -h], [h, -h, -h], [h, -h, h], [-h, -h, h]]);
  face([0, 0, 1], [[h, -h, h], [h, h, h], [-h, h, h], [-h, -h, h]]);
  face([0, 0, -1], [[-h, -h, -h], [-h, h, -h], [h, h, -h], [h, -h, -h]]);
  return pack(positions, normals, indices);
}

/**
 * Wedge with its minimum corner at the origin. `run` is the horizontal
 * length of the slope and `width` is the other footprint axis.
 */
export function createRampMesh(run: number, rise: number, width: number, up: RampDirection): MeshData {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  const add = (verts: [number, number, number][]) => {
    const a = verts[0];
    const b = verts[1];
    const c = verts[2];
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const length = Math.hypot(nx, ny, nz) || 1;
    nx /= length;
    ny /= length;
    nz /= length;
    const mappedNormal = mapNormal(nx, ny, nz, up);
    const base = positions.length / 3;
    for (const vert of verts) {
      const point = mapPoint(vert[0], vert[1], vert[2], run, up);
      positions.push(point[0], point[1], point[2]);
      normals.push(mappedNormal[0], mappedNormal[1], mappedNormal[2]);
    }
    if (verts.length === 3) {
      indices.push(base, base + 1, base + 2);
      return;
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };

  // Built as a +X rise, then mapped into `up`. Winding matches the map.
  add([
    [0, 0, 0],
    [0, 0, width],
    [run, rise, width],
    [run, rise, 0],
  ]);
  add([
    [0, 0, 0],
    [run, 0, 0],
    [run, 0, width],
    [0, 0, width],
  ]);
  add([
    [run, 0, 0],
    [run, rise, 0],
    [run, rise, width],
    [run, 0, width],
  ]);
  add([
    [0, 0, 0],
    [run, rise, 0],
    [run, 0, 0],
  ]);
  add([
    [0, 0, width],
    [run, 0, width],
    [run, rise, width],
  ]);
  return pack(positions, normals, indices);
}

/** Capsule standing on y = 0, extending to `height`. */
export function createCapsuleMesh(radius: number, height: number, rings = 8, segments = 18): MeshData {
  const cylinder = Math.max(0, height - radius * 2);
  const bottom = radius;
  const top = radius + cylinder;
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const rows: number[][] = [];

  const addRing = (y: number, ringRadius: number, normalY: number, normalRadial: number) => {
    const row: number[] = [];
    for (let segment = 0; segment <= segments; segment++) {
      const angle = (segment / segments) * Math.PI * 2;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      positions.push(cos * ringRadius, y, sin * ringRadius);
      const nx = cos * normalRadial;
      const nz = sin * normalRadial;
      const length = Math.hypot(nx, normalY, nz) || 1;
      normals.push(nx / length, normalY / length, nz / length);
      row.push(positions.length / 3 - 1);
    }
    rows.push(row);
  };

  for (let i = 0; i <= rings; i++) {
    const theta = Math.PI - (i / rings) * (Math.PI / 2);
    const sy = Math.cos(theta);
    const sr = Math.sin(theta);
    addRing(bottom + sy * radius, sr * radius, sy, sr);
  }
  addRing(top, radius, 0, 1);
  for (let i = 1; i <= rings; i++) {
    const theta = Math.PI / 2 - (i / rings) * (Math.PI / 2);
    const sy = Math.cos(theta);
    const sr = Math.sin(theta);
    addRing(top + sy * radius, sr * radius, sy, sr);
  }

  for (let row = 0; row < rows.length - 1; row++) {
    for (let segment = 0; segment < segments; segment++) {
      const a = rows[row]![segment]!;
      const b = rows[row]![segment + 1]!;
      const c = rows[row + 1]![segment]!;
      const d = rows[row + 1]![segment + 1]!;
      indices.push(a, c, b, b, c, d);
    }
  }
  return pack(positions, normals, indices);
}

function mapPoint(
  x: number,
  y: number,
  z: number,
  run: number,
  up: RampDirection,
): [number, number, number] {
  switch (up) {
    case '+x':
      return [x, y, z];
    case '-x':
      return [run - x, y, z];
    case '+z':
      return [z, y, x];
    case '-z':
      return [z, y, run - x];
  }
}

function mapNormal(nx: number, ny: number, nz: number, up: RampDirection): [number, number, number] {
  switch (up) {
    case '+x':
      return [nx, ny, nz];
    case '-x':
      return [-nx, ny, nz];
    case '+z':
      return [nz, ny, nx];
    case '-z':
      return [nz, ny, -nx];
  }
}

function pack(positions: number[], normals: number[], indices: number[]): MeshData {
  const vertices = new Float32Array((positions.length / 3) * 6);
  const count = positions.length / 3;
  for (let i = 0; i < count; i++) {
    vertices[i * 6] = positions[i * 3]!;
    vertices[i * 6 + 1] = positions[i * 3 + 1]!;
    vertices[i * 6 + 2] = positions[i * 3 + 2]!;
    vertices[i * 6 + 3] = normals[i * 3]!;
    vertices[i * 6 + 4] = normals[i * 3 + 1]!;
    vertices[i * 6 + 5] = normals[i * 3 + 2]!;
  }
  return { vertices, indices: new Uint16Array(indices) };
}
