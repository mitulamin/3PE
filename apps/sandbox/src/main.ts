import { Engine, createDefaultActionMap, defaultControlLines } from '3pe';
import { sandboxScene } from './scene';

const canvas = document.querySelector<HTMLCanvasElement>('#view');
const status = document.querySelector<HTMLElement>('#status');
const controls = document.querySelector<HTMLUListElement>('#controls');
const pad = document.querySelector<HTMLElement>('#pad');

if (!canvas || !status || !controls || !pad) {
  document.body.textContent = 'Sandbox markup is missing required elements.';
  throw new Error('Sandbox markup is missing required elements.');
}

for (const line of defaultControlLines) {
  const item = document.createElement('li');
  item.textContent = line;
  controls.append(item);
}

void Engine.start({
  canvas,
  scene: sandboxScene,
  actionMap: createDefaultActionMap(),
  statusElement: status,
  onFrame: (frame) => {
    const text = frame.gamepadConnected ? 'Gamepad: connected' : 'Gamepad: not detected';
    if (pad.textContent !== text) pad.textContent = text;
  },
});
