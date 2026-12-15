---
name: three-2d
description: 2D animation & motion graphics engine built on Three.js WebGL (orthographic camera, 2D layers, vector shapes, kinetic typography, shaders, particles) with Motion Score camera parity and headless Chrome render.mjs.
---

# Three.js 2D Engine (`three-2d`)

Renders **pure 2D animation and motion graphics** using **Three.js** (`THREE.OrthographicCamera` + `THREE.WebGLRenderer`) while keeping the exact same `studio.html` / `render.mjs` / `Score` contract as ReelMimic's other engines.

## Project setup
Copy `template/` into `<project>/build/` (plus `kit.js` and `score.js` into `src/`), then install dependencies:
```bash
npm install
```

## File structure
- `src/config.js` — `PROJECT = { duration, fps, bpm, offset, audio }`, `SHOTS = []`, `LOOPS = {}`
- `src/kit.js` — shared timing/math/random helpers (`clamp`, `lerp`, `ease`, `rnd`, `beatN`, `pulse`, `onTwos`)
- `src/score.js` — compiled Motion Score (`Score.cam(shotId, t)`), if using `motion_score.py`
- `src/three2d.js` — Three.js orthographic 2D runtime (`T2D`) + `window.renderAt` / `window.renderSheet` / `window.ready`
- `src/shots/S1.js` … `src/shots/SN.js` — one file per shot, pushing `{ id, start, end, draw(t, lt, dur, cam) }` to `SHOTS`

## `T2D` 2D Drawing API (inside each shot's `draw(t, lt, dur, cam)`)
1. `T2D.clear()` — clears the 2D orthographic scene for this frame
2. `T2D.bgGradient(topHex, bottomHex)` — full-screen 2D vertical gradient backdrop
3. `T2D.applyCamera(cam)` — maps `{ x, y, zoom, rot }` (1920×1080 stage coordinates, `Score.cam(...)` compatible) onto the orthographic camera
4. `T2D.rect(x, y, w, h, { color, radius, opacity, rot, z, stroke, strokeWidth })` — crisp 2D rounded rectangle / card
5. `T2D.circle(x, y, r, { color, opacity, z, stroke, strokeWidth })` — 2D circle / ring
6. `T2D.polygon(points, { color, opacity, x, y, rot, scale, z })` — 2D vector shape
7. `T2D.text(str, x, y, { size, color, font, align, maxWidth, bg, pad, radius, opacity, rot, z })` — high-DPI 2D typography plane
8. `T2D.particles(seed, count, t, { color, minR, maxR, speed, area, z })` — deterministic seeded 2D particle field
9. `T2D.vignette(strength)` — subtle 2D edge vignette overlay

## Rules & Determinism
- **2D only**: always use the orthographic 2D plane (`z` is only for 2D layer depth sorting, e.g. `-10` to `+10`).
- **Pure function of `t`**: never use `Math.random()` or mutate state across frames; use `rnd(seed)` or `hash(i)`.
- **Preview & Export**:
  - Preview sheet: `node render.mjs --sheet=0.5,1,2 --out=out/check/sheet.jpg`
  - Render frames: `node render.mjs --frames --workers=4`
  - Encode MP4: `node render.mjs --encode --out=out/video.mp4`
