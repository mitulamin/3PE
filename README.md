# 3PE

3PE is a modular third-person engine for the browser. This repository is the **engine core and a greybox sandbox**. It is a test bed for mechanics, physics, cameras, controllers, and the web platform.

There is no game world and no characters here. A later game repo depends on the `3pe` package and supplies its own scene. The sandbox in `apps/sandbox` is not game content: a capsule, a grey floor, boxes, and ramps.

## Run the sandbox

Requires Node 22+ and pnpm 10.

```sh
pnpm install
pnpm dev
```

Open [http://localhost:5173/3PE/](http://localhost:5173/3PE/). The dev server uses the same `/3PE/` base path as GitHub Pages.

Typecheck, unit tests, and the production build:

```sh
pnpm typecheck
pnpm test
pnpm build
pnpm preview
```

`pnpm build` compiles the engine, typechecks the sandbox, and writes the static site to `apps/sandbox/dist`. `pnpm preview` serves that folder at [http://localhost:4173/3PE/](http://localhost:4173/3PE/).

## Pages

Pushing `main` runs `.github/workflows/pages.yml`. It builds the sandbox and deploys it with `actions/configure-pages`, `actions/upload-pages-artifact`, and `actions/deploy-pages`.

The site is [https://mitulamin.github.io/3PE/](https://mitulamin.github.io/3PE/).

Vite is configured with `base: '/3PE/'`. This repo does not change GitHub Pages settings. Pages is already set to deploy from GitHub Actions.

## Controls

The on-screen list is the same text, from `defaultControlLines`. Bindings use physical keys (`KeyboardEvent.code`).

- Click the view to capture the mouse. Press Esc to release it.
- Left-drag orbits the camera when the pointer is not locked.
- Move: W, A, S, D or the arrow keys. Either set moves the character. Opposite directions cancel.
- Sprint: hold Shift (left or right).
- Look: move the mouse while it is captured.
- Zoom: mouse wheel.
- Gamepad move: left stick.
- Gamepad look: right stick.
- Gamepad sprint: click the left stick (L3).
- A gamepad is picked up automatically. The browser Gamepad API is polled each frame.

WASD and the arrow keys share one move action. Holding both W and Up is the same speed as either key. W against Down, or A against D, cancels. Keyboard movement is combined with the left stick and then clamped so the two devices do not stack past full speed.

## Module layout

```
packages/engine/          npm name: 3pe. The reusable engine. No game content.
  src/index.ts            Public barrel. Games import from here.
  src/engine.ts           Wires the loop, input, controller, camera, and renderer.
  src/math/               vec3 helpers and column-major mat4 for WebGPU.
  src/time/               Delta clock and the requestAnimationFrame loop.
  src/input/              Action map, keyboard, mouse, and polled gamepad.
  src/scene/              Scene description types and the loader that validates them.
  src/physics/            Capsule locomotion and box/ramp collision.
  src/camera/             Third-person orbit and collision pull-in.
  src/renderer/           Generated primitives, WGSL, and the WebGPU backend.
apps/sandbox/             Greybox app. Depends on 3pe the way a game would.
  src/main.ts             Starts the engine and prints the control list.
  src/scene.ts            Floor, boxes, and ramps. Not a game level.
.github/workflows/pages.yml
```

What a game imports:

```ts
import { Engine, createDefaultActionMap, parseScene } from '3pe';
```

`Engine.start({ canvas, scene, actionMap })` loads the scene description, owns the frame loop, and draws a capsule. `parseScene` accepts the same description as JSON. The scene format is boxes and ramps plus a spawn point. It is not a content pipeline.

## Depending on the engine from a game repo

`3pe` is not published to npm. The sandbox depends on it as a workspace package:

```json
{
  "dependencies": {
    "3pe": "workspace:*"
  }
}
```

A separate game repo can point at a checkout after `pnpm --filter 3pe build`:

```json
{
  "dependencies": {
    "3pe": "file:../3PE/packages/engine"
  }
}
```

Or pack it with `pnpm --filter 3pe pack` and depend on the tarball. The package entry is `packages/engine/dist/index.js`. Worlds, characters, and rules stay in the game repo. They show up here only as a `SceneDescription` passed into `Engine.start`.
