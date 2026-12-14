/**
 * Digital actions shared by keyboard and, for movement, combined with the
 * gamepad sticks in the input manager. Key codes are KeyboardEvent.code
 * (physical keys), so WASD follows the key position, not the typed character.
 */
export interface ActionMap {
  /** Positive forward. */
  readonly forward: readonly string[];
  readonly back: readonly string[];
  readonly left: readonly string[];
  readonly right: readonly string[];
  readonly sprint: readonly string[];
}

export interface DigitalMove {
  /** Strafe. Right is positive. */
  x: number;
  /** Forward is positive. */
  y: number;
  sprint: boolean;
}

export function createDefaultActionMap(): ActionMap {
  return {
    forward: ['KeyW', 'ArrowUp'],
    back: ['KeyS', 'ArrowDown'],
    left: ['KeyA', 'ArrowLeft'],
    right: ['KeyD', 'ArrowRight'],
    sprint: ['ShiftLeft', 'ShiftRight'],
  };
}

/**
 * Lines shown by the sandbox and repeated in the README.
 * WASD and the arrow keys are one move action: either set drives it.
 */
export const defaultControlLines = [
  'Click the view to capture the mouse. Press Esc to release it.',
  'Left-drag orbits the camera when the pointer is not locked.',
  'Move: W, A, S, D or the arrow keys. Either set moves the character. Opposite directions cancel.',
  'Sprint: hold Shift (left or right).',
  'Look: move the mouse while it is captured.',
  'Zoom: mouse wheel.',
  'Gamepad move: left stick.',
  'Gamepad look: right stick.',
  'Gamepad sprint: click the left stick (L3).',
  'A gamepad is picked up automatically. The browser Gamepad API is polled each frame.',
] as const;

export function evaluateActionMap(pressed: ReadonlySet<string>, map: ActionMap): DigitalMove {
  const down = (codes: readonly string[]) => codes.some((code) => pressed.has(code));
  const axis = (positive: boolean, negative: boolean) => (positive ? 1 : 0) - (negative ? 1 : 0);
  return {
    x: axis(down(map.right), down(map.left)),
    y: axis(down(map.forward), down(map.back)),
    sprint: down(map.sprint),
  };
}
