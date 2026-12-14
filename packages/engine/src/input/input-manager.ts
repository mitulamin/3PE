import { evaluateActionMap, type ActionMap } from './actions.js';

export interface InputFrame {
  /** Strafe, right positive, length clamped with moveY. */
  moveX: number;
  /** Forward positive. */
  moveY: number;
  /** Radians to add to camera yaw this frame. Right is positive. */
  lookX: number;
  /** Radians to add to camera pitch this frame. Down is positive. */
  lookY: number;
  /** Metres to add to camera distance. Positive zooms out. */
  zoom: number;
  sprint: boolean;
  gamepadConnected: boolean;
}

const MOUSE_LOOK = 0.0022;
const STICK_LOOK = 2.4;
const WHEEL_ZOOM = 0.006;

export function applyDeadzone(value: number, deadzone = 0.15): number {
  if (!Number.isFinite(value)) return 0;
  const magnitude = Math.abs(value);
  if (magnitude < deadzone) return 0;
  const scaled = (magnitude - deadzone) / (1 - deadzone);
  return Math.sign(value) * Math.min(1, scaled);
}

/**
 * Keyboard and mouse listeners, plus a per-frame gamepad poll.
 * Browsers often do not emit gamepad events, so sticks are read from
 * getGamepads() inside the frame, not from event handlers.
 */
export class InputManager {
  private readonly pressed = new Set<string>();
  private mouseX = 0;
  private mouseY = 0;
  private wheel = 0;
  private dragging = false;

  private readonly onKeyDown = (event: KeyboardEvent) => {
    this.pressed.add(event.code);
    if (this.uses(event.code)) event.preventDefault();
  };

  private readonly onKeyUp = (event: KeyboardEvent) => {
    this.pressed.delete(event.code);
  };

  private readonly onBlur = () => {
    this.pressed.clear();
    this.dragging = false;
  };

  private readonly onPointerDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    this.canvas.requestPointerLock();
    this.dragging = true;
  };

  private readonly onPointerUp = () => {
    this.dragging = false;
  };

  private readonly onMouseMove = (event: MouseEvent) => {
    const locked = document.pointerLockElement === this.canvas;
    if (!locked && !this.dragging) return;
    this.mouseX += event.movementX;
    this.mouseY += event.movementY;
  };

  private readonly onWheel = (event: WheelEvent) => {
    this.wheel += event.deltaY * WHEEL_ZOOM;
    event.preventDefault();
  };

  private readonly onContextMenu = (event: Event) => {
    event.preventDefault();
  };

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly map: ActionMap,
  ) {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('mousemove', this.onMouseMove);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false });
    this.canvas.addEventListener('contextmenu', this.onContextMenu);
  }

  poll(dt: number): InputFrame {
    const digital = evaluateActionMap(this.pressed, this.map);
    const pad = this.readGamepad();
    let moveX = digital.x + pad.moveX;
    let moveY = digital.y + pad.moveY;
    const length = Math.hypot(moveX, moveY);
    if (length > 1) {
      moveX /= length;
      moveY /= length;
    }

    const frame: InputFrame = {
      moveX,
      moveY,
      lookX: this.mouseX * MOUSE_LOOK + pad.lookX * STICK_LOOK * dt,
      lookY: this.mouseY * MOUSE_LOOK + pad.lookY * STICK_LOOK * dt,
      zoom: this.wheel,
      sprint: digital.sprint || pad.sprint,
      gamepadConnected: pad.connected,
    };
    this.mouseX = 0;
    this.mouseY = 0;
    this.wheel = 0;
    return frame;
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('wheel', this.onWheel);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
  }

  private uses(code: string): boolean {
    const { forward, back, left, right, sprint } = this.map;
    return forward.includes(code) || back.includes(code) || left.includes(code) || right.includes(code) || sprint.includes(code);
  }

  private readGamepad(): {
    moveX: number;
    moveY: number;
    lookX: number;
    lookY: number;
    sprint: boolean;
    connected: boolean;
  } {
    const empty = { moveX: 0, moveY: 0, lookX: 0, lookY: 0, sprint: false, connected: false };
    const getGamepads = navigator.getGamepads?.bind(navigator);
    if (!getGamepads) return empty;
    let pads: ReturnType<Navigator['getGamepads']>;
    try {
      pads = getGamepads();
    } catch {
      return empty;
    }
    let chosen: Gamepad | null = null;
    for (const pad of pads) {
      if (!pad || !pad.connected) continue;
      if (pad.mapping === 'standard') {
        chosen = pad;
        break;
      }
      chosen ??= pad;
    }
    if (!chosen) return empty;
    // Standard mapping: 0/1 left stick, 2/3 right stick, button 10 is L3.
    // Stick up is negative Y, so forward negates that axis.
    return {
      moveX: applyDeadzone(chosen.axes[0] ?? 0),
      moveY: -applyDeadzone(chosen.axes[1] ?? 0),
      lookX: applyDeadzone(chosen.axes[2] ?? 0),
      lookY: applyDeadzone(chosen.axes[3] ?? 0),
      sprint: Boolean(chosen.buttons[10]?.pressed),
      connected: true,
    };
  }
}
