# MineCraft_yBeta

A personal 3D HTML/WebGL version of Minecraft with zero external dependencies.

## Features

- **3D WebGL Voxel Engine** — Chunked `128 × 64 × 128` terrain with face culling, per-vertex Minecraft-style ambient occlusion, distance sky fog, translucent water, sun, and drifting blocky clouds.
- **Procedural 16×16 Pixel-Art Textures** — Grass, Dirt, Stone, Cobblestone, Oak Log, Oak Planks, Oak Leaves, Sand, Water, Bricks, Glass, Snow, and Bedrock generated directly onto a texture atlas at startup.
- **Procedural World Generation** — Rolling hills, beaches, lakes, snowy peaks, and oak trees using seeded fBM noise (with a **Generate New World** button for new seeds).
- **First-Person Controls & Building** — Pointer Lock mouse look, WASD walking/sprinting/swimming, double-tap `Space` (or `F`) fly mode, AABB collision, DDA voxel raycast highlight, and block breaking/placing.

## Project Structure

- `index.html` — Canvas, HUD, hotbar, and pause menu
- `styles/main.css` — Styling for HUD, pixel-art hotbar, and overlay
- `src/blocks.js` — Block definitions and procedural 16×16 texture atlas
- `src/noise.js` — Seeded 2D gradient / fBM noise generator
- `src/world.js` — Chunked voxel world, terrain/tree generation, and 3D DDA raycaster
- `src/renderer.js` — WebGL shaders, chunk mesher with ambient occlusion, clouds, sun, and selection wireframe
- `src/player.js` — First-person camera, physics, swimming/flying, and block interaction
- `src/main.js` — Game loop, input bindings, hotbar, and `F3` debug HUD

## Getting Started

Open `index.html` directly in your browser (works offline with no build step or server required), then click **Play World**.
