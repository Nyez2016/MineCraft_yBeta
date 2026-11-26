# MineCraft_yBeta

A personal 3D HTML/WebGL version of Minecraft with zero external dependencies.

## Features

- **Mods & Add-ons Manager (`Mods` button / `M`)** — Built-in toggleable mods persisted in `localStorage`: **Spawn Eggs Pack** (Villager, Sheep, Zombie, protective **Iron Golem**), **TNT & Explosives** (chain-reacting craters), **Magic & Gadgets** (Teleport Pearl, Lightning Wand, bouncy Slime Blocks), **Moon Gravity**, **Super Speed**, **Super Jump**, **Instant Mine**, **God Mode**, and **Day / Sunset / Night** sky themes, plus 1-click Mod Kits!
- **Flowing Water Physics** — Water flows downhill, cascades into waterfalls, spreads up to 7 blocks horizontally, forms infinite sources, shimmers with animated ripples, pushes players/NPCs downstream, and can be placed/scooped with a Water Bucket.
- **Villages & Loot Chests** — Procedural **Oakbrook Village** with cobblestone pathways, a centerpiece water well, 3 timber/glass houses furnished with torches, crafting tables, and loot-filled 27-slot Chests, plus an irrigated wheat farm.
- **3D Articulated NPCs** — Villagers (Farmer, Blacksmith, Builder — right-click to trade!), wandering Sheep, and hostile Zombies (chase and attack in Survival Mode; left-click to fight!).
- **36-Slot Inventory & Crafting (`E`)** — Full backpack + 9-slot hotbar with click/swap, right-click stack splitting, Shift-click quick transfer with Chests, and a built-in Quick Crafting panel (plus Creative Item Palette in Creative Mode).
- **Survival & Creative Modes (`G`)** — Full Survival gameplay with Health (hearts), Hunger (eat Apples & Bread), Underwater Oxygen bubbles, Fall Damage, tool-accelerated hold-to-mine progress, Death/Respawn screen, and instant toggle to Creative Mode (fly + infinite blocks).
- **Zero-Dependency WebGL Engine** — Chunked `128 × 64 × 128` voxel world with face culling, per-vertex ambient occlusion, procedural 16×16 pixel-art texture atlas, sun, and drifting blocky clouds.

## Project Structure

- `index.html` — Canvas, Survival HUD, hotbar, modals, and pause menu
- `styles/main.css` — Minecraft-inspired UI styling (hearts, hunger, bubbles, inventory, chest, trade screens)
- `src/blocks.js` — Blocks, items, tools, food, crafting recipes, and procedural 16×16 texture & icon atlas
- `src/noise.js` — Seeded 2D gradient / fBM noise generator
- `src/inventory.js` — 36-slot inventory, stack management, chest transfer, and crafting engine
- `src/world.js` — Chunked voxel world, flowing water simulation, village & ore generator, chest storage, and 3D DDA raycaster
- `src/entities.js` — Articulated 3D Villagers, Sheep, and Zombies with AI, auto-step movement, and combat
- `src/renderer.js` — WebGL shaders, sloped/animated water meshing, crossed plants/torches, entity renderer, clouds, sun, and wireframe
- `src/player.js` — First-person camera, Survival stats, hold-to-mine, water current physics, bucket/food/block/NPC interactions
- `src/ui.js` — Survival HUD, Inventory/Crafting modal, Chest modal, Villager trading UI, and Death screen
- `src/main.js` — Game loop and input bindings

## Getting Started

Open `index.html` directly in your browser (works offline with no build step or server required), pick **Survival Mode** or **Creative Mode**, and click **Play World**.
