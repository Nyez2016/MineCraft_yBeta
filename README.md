# MineCraft_yBeta

A personal 3D HTML/WebGL version of Minecraft with Survival Mode, flowing water, villages, chests, inventory & crafting, and 3D NPCs — with zero external dependencies.

## Features

- **Flowing Water Physics** — Water spreads horizontally up to 7 blocks with sloped heights, cascades downward into waterfalls, forms infinite sources, pushes entities/players downstream, shimmers in the shader, and can be placed/scooped with a **Water Bucket**.
- **Villages & Loot Chests** — Procedurally generated **Oakbrook Village** near spawn featuring gravel paths, a cobblestone water well, 3 furnished timber houses (glass windows, torches, crafting tables, and loot chests), and an irrigated wheat farm.
- **Interactive Chests** — Right-click any chest to open its 27-slot storage, swap/stack items, Shift-click quick-transfer, or click **Take All**.
- **36-Slot Inventory & Quick Crafting (`E`)** — Manage your 9-slot hotbar and 27-slot backpack, craft planks, sticks, tools, swords, torches, chests, buckets, glass, bricks, and bread (plus a Creative catalog in Creative Mode).
- **3D Articulated NPCs** — Villagers (Farmer, Blacksmith, Builder — right-click to trade with Emeralds & resources!), wandering Sheep, and hostile Zombies that chase and fight in Survival Mode.
- **Survival & Creative Modes (`G`)** — Full Survival gameplay with Health hearts, Hunger bar (eat Apples & Bread), underwater Air bubbles, Fall damage, hold-to-mine progress accelerated by Pickaxes, combat, and Death/Respawn — or switch to Creative Mode anytime for flight and unlimited blocks.

## Project Structure

- `index.html` — Canvas, Survival HUD, hotbar, pause/death overlays, and modal containers
- `styles/main.css` — Minecraft-inspired HUD, stat bars, pixel-art inventory/chest/trade UI
- `src/blocks.js` — Blocks, items, tools, food, crafting recipes, and procedural 16×16 texture atlas
- `src/noise.js` — Seeded 2D gradient / fBM noise generator
- `src/inventory.js` — 36-slot player inventory, stack management, and chest transfer helpers
- `src/world.js` — Chunked voxel world, flowing water simulation, ores, trees, villages, chests, and raycaster
- `src/entities.js` — 3D NPC AI, villager professions/trades, combat, and entity raycasting
- `src/renderer.js` — WebGL shaders, sloped animated water, ambient occlusion chunks, cross-plants/torches, and articulated 3D NPC meshes
- `src/player.js` — Survival & Creative physics, mining progress, water currents, eating, buckets, and interactions
- `src/ui.js` — HUD, hotbar, inventory/crafting modal, chest modal, and villager trade modal
- `src/main.js` — Game loop, Pointer Lock controls, and `F3` debug panel

## Getting Started

Open `index.html` directly in your browser (works offline with no build step or server required), choose **Survival Mode** or **Creative Mode**, and click **Play World**.
