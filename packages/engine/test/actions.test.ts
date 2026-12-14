import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createDefaultActionMap, evaluateActionMap } from '../dist/index.js';

test('WASD and arrow keys both move, and they do not stack', () => {
  const map = createDefaultActionMap();
  assert.deepEqual(evaluateActionMap(new Set(['KeyW']), map), { x: 0, y: 1, sprint: false });
  assert.deepEqual(evaluateActionMap(new Set(['ArrowUp']), map), { x: 0, y: 1, sprint: false });
  assert.deepEqual(evaluateActionMap(new Set(['KeyS']), map), { x: 0, y: -1, sprint: false });
  assert.deepEqual(evaluateActionMap(new Set(['ArrowDown']), map), { x: 0, y: -1, sprint: false });
  assert.equal(evaluateActionMap(new Set(['KeyA']), map).x, -1);
  assert.equal(evaluateActionMap(new Set(['ArrowLeft']), map).x, -1);
  assert.equal(evaluateActionMap(new Set(['KeyD']), map).x, 1);
  assert.equal(evaluateActionMap(new Set(['ArrowRight']), map).x, 1);

  assert.equal(evaluateActionMap(new Set(['KeyW', 'ArrowUp']), map).y, 1);
  assert.equal(evaluateActionMap(new Set(['KeyD', 'ArrowRight']), map).x, 1);
  assert.equal(evaluateActionMap(new Set(['KeyA', 'ArrowLeft']), map).x, -1);
  assert.equal(evaluateActionMap(new Set(['KeyW', 'ArrowDown']), map).y, 0);
  assert.equal(evaluateActionMap(new Set(['ArrowUp', 'KeyS']), map).y, 0);
  assert.equal(evaluateActionMap(new Set(['KeyA', 'KeyD']), map).x, 0);
  assert.equal(evaluateActionMap(new Set(['ShiftLeft']), map).sprint, true);
  assert.equal(evaluateActionMap(new Set(['ShiftRight']), map).sprint, true);
});
