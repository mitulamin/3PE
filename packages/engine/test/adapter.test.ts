import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chooseAdapter, describeAdapter, type AdapterCandidate } from '../dist/renderer/adapter.js';

test('the display GPU is preferred over the discrete GPU', () => {
  const candidates: AdapterCandidate[] = [
    { preference: 'low-power', fallback: false },
    { preference: 'high-performance', fallback: false },
  ];
  assert.deepEqual(chooseAdapter(candidates), candidates[0]);
});

test('a software fallback does not beat a real discrete GPU', () => {
  const integrated: AdapterCandidate = { preference: 'low-power', fallback: true };
  const discrete: AdapterCandidate = { preference: 'high-performance', fallback: false };
  assert.deepEqual(chooseAdapter([integrated, discrete]), discrete);
});

test('the only adapter is used even when it is a fallback', () => {
  const only: AdapterCandidate = { preference: 'low-power', fallback: true };
  assert.deepEqual(chooseAdapter([only]), only);
  assert.equal(chooseAdapter([]), null);
});

test('adapter text names the GPU and the preference that selected it', () => {
  assert.equal(
    describeAdapter(
      { description: 'AMD Radeon 780M Graphics (RADV PHOENIX)', vendor: 'amd', architecture: 'rdna3' },
      'low-power',
    ),
    'AMD Radeon 780M Graphics (RADV PHOENIX) (low-power)',
  );
  assert.equal(
    describeAdapter({ vendor: 'amd', architecture: 'rdna3', device: '7700S' }, 'high-performance'),
    'amd rdna3 7700S (high-performance)',
  );
  assert.equal(describeAdapter({}, 'default'), 'unknown adapter (default)');
});
