import { mat4Identity, mat4Multiply, mat4NormalFromScale, mat4ScaleTranslation } from '../math/mat4.js';
import type { ControllerOptions } from '../physics/capsule-controller.js';
import type { LoadedScene } from '../scene/load.js';
import { describeAdapter, requestPresentableAdapter } from './adapter.js';
import { createBoxMesh, createCapsuleMesh, createRampMesh, type MeshData } from './geometry.js';
import { MESH_SHADER } from './shaders.js';

const UNIFORM_FLOATS = 36;
const UNIFORM_BYTES = UNIFORM_FLOATS * 4;

export interface DrawState {
  viewProjection: Float32Array;
  capsuleX: number;
  capsuleY: number;
  capsuleZ: number;
  facingYaw: number;
  radius: number;
  height: number;
}

interface GpuMesh {
  vertexBuffer: GPUBuffer;
  indexBuffer: GPUBuffer;
  indexCount: number;
}

interface DrawItem {
  mesh: GpuMesh;
  model: Float32Array;
  normal: Float32Array;
  color: [number, number, number];
  uniform: GPUBuffer;
  bindGroup: GPUBindGroup;
  dynamic: 'capsule' | 'marker' | null;
}

export class WebGpuRenderer {
  private depth: GPUTexture | null = null;
  private depthView: GPUTextureView | null = null;
  private readonly scratch = new Float32Array(UNIFORM_FLOATS);
  private readonly meshes: GpuMesh[] = [];
  private readonly items: DrawItem[] = [];
  private readonly resizeObserver: ResizeObserver;
  private destroyed = false;
  private lost = false;
  private lastProblem = '';

  private constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly device: GPUDevice,
    private readonly context: GPUCanvasContext,
    private readonly pipeline: GPURenderPipeline,
    private readonly bindGroupLayout: GPUBindGroupLayout,
    private readonly onError: (message: string) => void,
    readonly adapterLabel: string,
    pawn: ControllerOptions,
    scene: LoadedScene,
  ) {
    const box = this.uploadMesh(createBoxMesh());
    for (const body of scene.bodies) {
      if (body.shape === 'box') {
        const sx = body.maxX - body.minX;
        const sy = body.maxY - body.minY;
        const sz = body.maxZ - body.minZ;
        this.addItem(
          box,
          mat4ScaleTranslation(
            sx,
            sy,
            sz,
            (body.minX + body.maxX) / 2,
            (body.minY + body.maxY) / 2,
            (body.minZ + body.maxZ) / 2,
          ),
          mat4NormalFromScale(sx, sy, sz),
          body.color,
          null,
        );
        continue;
      }
      const up = body.up ?? '+x';
      const alongX = up === '+x' || up === '-x';
      const run = alongX ? body.maxX - body.minX : body.maxZ - body.minZ;
      const width = alongX ? body.maxZ - body.minZ : body.maxX - body.minX;
      this.addItem(
        this.uploadMesh(createRampMesh(run, body.maxY - body.minY, width, up)),
        mat4ScaleTranslation(1, 1, 1, body.minX, body.minY, body.minZ),
        mat4Identity(),
        body.color,
        null,
      );
    }

    this.addItem(
      this.uploadMesh(createCapsuleMesh(pawn.radius, pawn.height)),
      mat4Identity(),
      mat4Identity(),
      [0.86, 0.88, 0.92],
      'capsule',
    );
    this.addItem(
      box,
      mat4ScaleTranslation(0.18, 0.14, 0.18, 0, pawn.height * 0.72, -(pawn.radius + 0.1)),
      mat4NormalFromScale(0.18, 0.14, 0.18),
      [0.2, 0.22, 0.26],
      'marker',
    );

    this.resizeObserver = new ResizeObserver(() => this.fit());
    this.resizeObserver.observe(canvas);
    this.fit();
  }

  static async create(
    canvas: HTMLCanvasElement,
    scene: LoadedScene,
    pawn: ControllerOptions,
    onError: (message: string) => void,
  ): Promise<WebGpuRenderer | null> {
    const gpu = navigator.gpu;
    if (!gpu) return null;
    const chosen = await requestPresentableAdapter(gpu);
    if (!chosen) return null;
    const { adapter } = chosen;
    const adapterLabel = describeAdapter(adapter.info, chosen.preference);
    const device = await adapter.requestDevice();
    const context = canvas.getContext('webgpu');
    if (!context) return null;

    const format = gpu.getPreferredCanvasFormat();
    context.configure({ device, format, alphaMode: 'opaque' });
    const module = device.createShaderModule({ code: MESH_SHADER });
    const compiled = await module.getCompilationInfo();
    const errors = compiled.messages.filter((message) => message.type === 'error');
    if (errors.length > 0) {
      device.destroy();
      throw new Error(errors.map((message) => message.message).join('\n'));
    }

    const bindGroupLayout = device.createBindGroupLayout({
      entries: [
        {
          binding: 0,
          visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
          buffer: { type: 'uniform' },
        },
      ],
    });
    const pipeline = device.createRenderPipeline({
      layout: device.createPipelineLayout({ bindGroupLayouts: [bindGroupLayout] }),
      vertex: {
        module,
        entryPoint: 'vs',
        buffers: [
          {
            arrayStride: 24,
            attributes: [
              { shaderLocation: 0, offset: 0, format: 'float32x3' },
              { shaderLocation: 1, offset: 12, format: 'float32x3' },
            ],
          },
        ],
      },
      fragment: {
        module,
        entryPoint: 'fs',
        targets: [{ format }],
      },
      primitive: { topology: 'triangle-list', cullMode: 'none' },
      depthStencil: {
        format: 'depth24plus',
        depthWriteEnabled: true,
        depthCompare: 'less',
      },
    });

    const renderer = new WebGpuRenderer(
      canvas,
      device,
      context,
      pipeline,
      bindGroupLayout,
      onError,
      adapterLabel,
      pawn,
      scene,
    );
    device.lost.then((info) => {
      if (renderer.destroyed) return;
      renderer.lost = true;
      renderer.reportProblem(`WebGPU device was lost (${info.reason}). Reload the page.`);
    });
    device.onuncapturederror = (event) => {
      if (renderer.destroyed) return;
      renderer.reportProblem(event.error.message);
    };
    return renderer;
  }

  get isLost(): boolean {
    return this.lost;
  }

  /** Canvas backing-store size in pixels. Call before building the projection. */
  prepare(): { width: number; height: number } {
    this.fit();
    return { width: this.canvas.width, height: this.canvas.height };
  }

  render(state: DrawState): void {
    if (this.lost || this.destroyed) return;
    const { width, height } = this.prepare();
    if (width === 0 || height === 0) return;
    this.ensureDepth(width, height);

    for (const item of this.items) {
      if (item.dynamic === 'capsule') {
        item.model[12] = state.capsuleX;
        item.model[13] = state.capsuleY;
        item.model[14] = state.capsuleZ;
      } else if (item.dynamic === 'marker') {
        const reach = state.radius + 0.1;
        item.model[12] = state.capsuleX + Math.sin(state.facingYaw) * reach;
        item.model[13] = state.capsuleY + state.height * 0.72;
        item.model[14] = state.capsuleZ - Math.cos(state.facingYaw) * reach;
      }
    }

    const view = this.depthView;
    if (!view) return;
    const color = this.context.getCurrentTexture();
    const depth = this.depth;
    if (!depth || depth.width !== color.width || depth.height !== color.height) {
      this.reportProblem(
        `Depth buffer is ${depth ? `${depth.width}x${depth.height}` : 'missing'} but the canvas texture is ${color.width}x${color.height}.`,
      );
      return;
    }
    const encoder = this.device.createCommandEncoder();
    const pass = encoder.beginRenderPass({
      colorAttachments: [
        {
          view: color.createView(),
          loadOp: 'clear',
          storeOp: 'store',
          clearValue: { r: 0.12, g: 0.14, b: 0.17, a: 1 },
        },
      ],
      depthStencilAttachment: {
        view,
        depthClearValue: 1,
        depthLoadOp: 'clear',
        depthStoreOp: 'store',
      },
    });
    pass.setPipeline(this.pipeline);
    for (const item of this.items) {
      const mvp = mat4Multiply(state.viewProjection, item.model);
      this.scratch.set(mvp, 0);
      this.scratch.set(item.normal, 16);
      this.scratch[32] = item.color[0];
      this.scratch[33] = item.color[1];
      this.scratch[34] = item.color[2];
      this.scratch[35] = 1;
      this.device.queue.writeBuffer(item.uniform, 0, gpuBytes(this.scratch));
      pass.setBindGroup(0, item.bindGroup);
      pass.setVertexBuffer(0, item.mesh.vertexBuffer);
      pass.setIndexBuffer(item.mesh.indexBuffer, 'uint16');
      pass.drawIndexed(item.mesh.indexCount);
    }
    pass.end();
    this.submit(encoder.finish());
  }

  private submit(command: GPUCommandBuffer): void {
    // Pop immediately. The promises can resolve in either order, so keep each result with its call.
    this.device.pushErrorScope('internal');
    this.device.pushErrorScope('validation');
    this.device.queue.submit([command]);
    const validation = this.device.popErrorScope();
    const internal = this.device.popErrorScope();
    void Promise.all([validation, internal]).then(
      ([validationError, internalError]) => {
        const error = validationError ?? internalError;
        if (!error || this.destroyed) return;
        this.reportProblem(error.message);
      },
      () => {
        // The device is already lost. device.lost reports that.
      },
    );
  }

  private reportProblem(message: string): void {
    const text = `${this.adapterLabel}: ${message}`;
    if (text === this.lastProblem) return;
    this.lastProblem = text;
    this.onError(text);
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.resizeObserver.disconnect();
    this.depth?.destroy();
    for (const mesh of this.meshes) {
      mesh.vertexBuffer.destroy();
      mesh.indexBuffer.destroy();
    }
    for (const item of this.items) item.uniform.destroy();
    this.device.destroy();
  }

  private addItem(
    mesh: GpuMesh,
    model: Float32Array,
    normal: Float32Array,
    color: [number, number, number],
    dynamic: DrawItem['dynamic'],
  ): void {
    const uniform = this.device.createBuffer({
      size: UNIFORM_BYTES,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    const bindGroup = this.device.createBindGroup({
      layout: this.bindGroupLayout,
      entries: [{ binding: 0, resource: { buffer: uniform } }],
    });
    this.items.push({ mesh, model, normal, color, uniform, bindGroup, dynamic });
  }

  private uploadMesh(data: MeshData): GpuMesh {
    const vertexBuffer = this.device.createBuffer({
      size: data.vertices.byteLength,
      usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
    });
    this.device.queue.writeBuffer(vertexBuffer, 0, gpuBytes(data.vertices));
    const indices = padIndexBuffer(data.indices);
    const indexBuffer = this.device.createBuffer({
      size: indices.byteLength,
      usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST,
    });
    this.device.queue.writeBuffer(indexBuffer, 0, gpuBytes(indices));
    const mesh = { vertexBuffer, indexBuffer, indexCount: data.indices.length };
    this.meshes.push(mesh);
    return mesh;
  }

  private fit(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.floor(this.canvas.clientWidth * dpr));
    const height = Math.max(1, Math.floor(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
  }

  private ensureDepth(width: number, height: number): void {
    if (this.depth && this.depth.width === width && this.depth.height === height) return;
    this.depth?.destroy();
    this.depth = this.device.createTexture({
      size: [width, height],
      format: 'depth24plus',
      usage: GPUTextureUsage.RENDER_ATTACHMENT,
    });
    this.depthView = this.depth.createView();
  }
}

/** Copy into a fresh ArrayBuffer. TS 5.9 types mesh views as ArrayBufferLike. */
function gpuBytes(view: ArrayBufferView): Uint8Array<ArrayBuffer> {
  const copy = new Uint8Array(view.byteLength);
  copy.set(new Uint8Array(view.buffer, view.byteOffset, view.byteLength));
  return copy;
}

function padIndexBuffer(indices: Uint16Array): Uint16Array {
  if (indices.byteLength % 4 === 0) return indices;
  const padded = new Uint16Array(indices.length + 1);
  padded.set(indices);
  return padded;
}
