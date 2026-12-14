import { ThirdPersonCamera } from './camera/third-person.js';
import type { ActionMap } from './input/actions.js';
import { createDefaultActionMap } from './input/actions.js';
import { InputManager } from './input/input-manager.js';
import { mat4LookAt, mat4Multiply, mat4Perspective } from './math/mat4.js';
import { CapsuleController, defaultControllerOptions, type ControllerOptions } from './physics/capsule-controller.js';
import { loadScene, type LoadedScene } from './scene/load.js';
import type { SceneDescription, Vec3 } from './scene/types.js';
import { GameLoop } from './time/loop.js';
import { WebGpuRenderer } from './renderer/webgpu-renderer.js';

export interface FrameInfo {
  time: number;
  dt: number;
  /** Feet position in metres. */
  position: Vec3;
  facingYaw: number;
  grounded: boolean;
  /** True while the sprint binding or left-stick click is held. */
  sprinting: boolean;
  gamepadConnected: boolean;
}

export interface EngineOptions {
  canvas: HTMLCanvasElement;
  /** Greybox or game scene. The engine does not ship a world of its own. */
  scene: SceneDescription;
  /** Defaults to WASD and the arrow keys on the same move axes. */
  actionMap?: ActionMap;
  /** Receives ready and failure text. A fallback element is created if omitted. */
  statusElement?: HTMLElement;
  onFrame?: (frame: FrameInfo) => void;
}

/**
 * Browser third-person engine. Construct it with {@link Engine.start}.
 * A game repo supplies the scene and imports this class; it does not
 * subclass a character or a level.
 */
export class Engine {
  private failed = false;

  private constructor(
    private readonly options: EngineOptions,
    private readonly report: (message: string, isError?: boolean) => void,
    private readonly scene: LoadedScene,
    private readonly input: InputManager,
    private readonly camera: ThirdPersonCamera,
    private readonly controller: CapsuleController,
    private readonly renderer: WebGpuRenderer,
    private readonly loop: GameLoop,
    private readonly pawn: ControllerOptions,
  ) {}

  static async start(options: EngineOptions): Promise<Engine | null> {
    const report = (message: string, isError = false) => {
      const element = options.statusElement ?? fallbackStatus();
      element.textContent = message;
      element.classList.toggle('error', isError);
    };

    let renderer: WebGpuRenderer | null = null;
    try {
      if (!navigator.gpu) {
        report(webgpuUnavailableMessage(), true);
        return null;
      }
      const scene = loadScene(options.scene);
      const pawn = defaultControllerOptions(scene.gravity);
      renderer = await WebGpuRenderer.create(options.canvas, scene, pawn, (message) => report(message, true));
      if (!renderer) {
        report(webgpuUnavailableMessage(), true);
        return null;
      }
      const input = new InputManager(options.canvas, options.actionMap ?? createDefaultActionMap());
      const camera = new ThirdPersonCamera();
      const controller = new CapsuleController(
        { x: scene.spawn[0], y: scene.spawn[1], z: scene.spawn[2] },
        scene.bodies,
        pawn,
      );
      const loop = new GameLoop();
      const engine = new Engine(options, report, scene, input, camera, controller, renderer, loop, pawn);
      loop.start((dt, time) => engine.frame(dt, time));
      report(`WebGPU ready on ${renderer.adapterLabel}. Click the view to capture the mouse.`);
      return engine;
    } catch (error) {
      renderer?.destroy();
      const message = error instanceof Error ? error.message : 'The engine failed to start.';
      report(message, true);
      return null;
    }
  }

  stop(): void {
    this.loop.stop();
    this.input.dispose();
    this.renderer.destroy();
  }

  private frame(dt: number, time: number): void {
    if (this.failed || this.renderer.isLost) return;
    try {
      const input = this.input.poll(dt);
      this.camera.applyLook(input.lookX, input.lookY, input.zoom);
      this.controller.update(dt, input.moveX, input.moveY, this.camera.yaw, input.sprint);
      const pose = this.camera.pose(this.controller.position, this.pawn.height, this.scene.bodies);
      const size = this.renderer.prepare();
      const aspect = size.width / Math.max(1, size.height);
      const projection = mat4Perspective(Math.PI / 3, aspect, 0.08, 250);
      const view = mat4LookAt(pose.eye, pose.target, { x: 0, y: 1, z: 0 });
      this.renderer.render({
        viewProjection: mat4Multiply(projection, view),
        capsuleX: this.controller.position.x,
        capsuleY: this.controller.position.y,
        capsuleZ: this.controller.position.z,
        facingYaw: this.controller.facingYaw,
        radius: this.pawn.radius,
        height: this.pawn.height,
      });
      this.options.onFrame?.({
        time,
        dt,
        position: [this.controller.position.x, this.controller.position.y, this.controller.position.z],
        facingYaw: this.controller.facingYaw,
        grounded: this.controller.grounded,
        sprinting: input.sprint,
        gamepadConnected: input.gamepadConnected,
      });
    } catch (error) {
      this.failed = true;
      this.loop.stop();
      const message = error instanceof Error ? error.message : 'The engine stopped after a render error.';
      this.report(message, true);
    }
  }
}

function webgpuUnavailableMessage(): string {
  if (typeof window !== 'undefined' && window.isSecureContext === false) {
    return 'WebGPU is unavailable because this page is not a secure context. Open it on https or localhost.';
  }
  if (typeof navigator === 'undefined' || !navigator.gpu) {
    return 'WebGPU is not available in this browser. Use a current version of Chrome, Edge, or Firefox with WebGPU enabled.';
  }
  return 'WebGPU could not be initialized on this device. Try another browser or update the graphics drivers.';
}

let fallback: HTMLElement | null = null;

function fallbackStatus(): HTMLElement {
  if (fallback) return fallback;
  fallback = document.createElement('p');
  fallback.id = '3pe-status';
  fallback.style.cssText = [
    'position:fixed',
    'top:16px',
    'left:16px',
    'z-index:2',
    'max-width:28rem',
    'margin:0',
    'padding:12px 14px',
    'border-radius:8px',
    'background:rgba(0,0,0,.72)',
    'color:#fff',
    'font:14px/1.4 system-ui,sans-serif',
  ].join(';');
  document.body.append(fallback);
  return fallback;
}
