# Assumptions

Decisions made while standing up the engine core. They are engine choices, not game design.

1. **Workspace split.** `packages/engine` is the package `3pe`. `apps/sandbox` is the only app. The sandbox imports `3pe` through the workspace, which is the same import a game repo would use.

2. **No runtime dependencies and no WASM.** Math, collision, input, and WebGPU are in this repo. Nothing here is a hot enough loop to justify WebAssembly on the first pass. `@webgpu/types` is a dev-only typings package. TypeScript 5.9's DOM lib does not include the WebGPU API.

3. **TypeScript, ES modules, Node 22.** The engine compiles with `tsc` to `packages/engine/dist`. Consumers import that build. The package is private and is not published to npm.

4. **Units.** Metres, Y up, right-handed. Yaw `0` faces −Z. The camera sits on the +Z side of the capsule at that yaw.

5. **Scene loading is a description, not a file format.** `SceneDescription` is a JSON-compatible list of boxes and ramps plus a spawn point and optional gravity. `parseScene` validates JSON. The sandbox authors the greybox in code. There is no glTF, no entity system, and no content type for characters, items, or story.

6. **The pawn is not a scene object.** The renderer always draws a generated capsule and a small heading box so facing is visible. A scene cannot reference a mesh. Radius 0.3 m, height 1.7 m. Color is fixed in the renderer.

7. **Kinematic capsule, not a rigid-body solver.** Discrete horizontal slides, a step height of 0.45 m, and ground snap. Walk 4.5 m/s, sprint 8 m/s, acceleration 30 m/s², gravity 24 m/s² (override with `scene.gravity`). Slopes steeper than 50° block instead of being climbed. There is no jump. Frame time is clamped to 50 ms.

8. **Ramps.** `up` is the direction the surface rises (`+x`, `-x`, `+z`, `-z`). The low edge is `position.y`. The rise is `size.y`. Walkable ramps are followed by snapping the feet to the surface. The high face and the steep sides push the capsule out.

9. **Camera.** Orbit around a chest-height pivot. Pitch is limited so the camera stays near the horizon-to-above range. Collision is a short segment march from the pivot to the desired eye; the eye stops before a sample lands inside a box or under a ramp surface. That is a pull-in, not a swept camera volume. Scroll changes distance between 1.6 m and 8 m.

10. **Mouse capture.** A left click calls `requestPointerLock` on the canvas. Esc releases it (the browser does that). If the pointer is not locked, holding the left button and dragging also orbits. The wheel zooms.

11. **Default action map.** Forward is `KeyW` and `ArrowUp`. Back is `KeyS` and `ArrowDown`. Left is `KeyA` and `ArrowLeft`. Right is `KeyD` and `ArrowRight`. Sprint is `ShiftLeft` and `ShiftRight`. Either key set moves the character. Two keys on the same axis do not add. Opposite keys cancel. Codes are physical (`KeyboardEvent.code`).

12. **Gamepad.** The first connected pad is polled with `navigator.getGamepads()` every frame. A pad whose `mapping` is `standard` wins over an unmapped pad. Axes are the standard layout: left stick 0/1, right stick 2/3, sprint is button 10 (left stick click). Stick up is negative, so forward negates axis 1. Deadzone is 0.15, then rescaled. Keyboard and stick are added and clamped to length 1.

13. **Rendering.** One WGSL pipeline, one draw per primitive, Lambert plus a hemisphere ambient. Faces are double-sided so a winding mistake cannot hide a greybox face. The clear color is a dark grey-blue. The adapter request prefers `low-power` (the GPU wired to the display). On a hybrid laptop, drawing on the discrete GPU and presenting through the integrated GPU's compositor shows a correct frame as speckled bands. `high-performance` is used only when the integrated adapter is missing or is a software fallback. The HUD names the adapter and surfaces validation errors. Missing WebGPU, a failed adapter, or a lost device writes an on-screen message and does not throw out of `Engine.start` for the missing-API case. `Engine.start` returns `null` when it cannot draw.

14. **Pages.** The sandbox base path is `/3PE/` so assets resolve on `https://mitulamin.github.io/3PE/`. The workflow deploys `apps/sandbox/dist` on push to `main`. It does not change repository settings.

15. **License.** This repo had no license file. None was added. The owner still needs to choose one before other people should depend on the package.

16. **What was left out on purpose.** Jump, animation clips, authored meshes, inventories, named characters, networked play, and a physics middleware. Those belong in a game repo or a later engine change, not in this core.
