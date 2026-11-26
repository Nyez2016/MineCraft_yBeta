(function (global) {
  "use strict";

  const MC = (global.MC = global.MC || {});

  const CHUNK_SIZE = 16;
  const WORLD_HEIGHT = 64;
  const SEA_LEVEL = 22;

  // Water metadata: 0 = full source, 1..7 = horizontal flow decay, 8 = falling waterfall
  const WATER_MAX_SPREAD = 7;

  class World {
    constructor(options) {
      const opts = options || {};
      this.chunksX = opts.chunksX || 8; // 128 blocks wide
      this.chunksZ = opts.chunksZ || 8; // 128 blocks deep
      this.sizeX = this.chunksX * CHUNK_SIZE;
      this.sizeY = WORLD_HEIGHT;
      this.sizeZ = this.chunksZ * CHUNK_SIZE;
      this.seed = opts.seed !== undefined ? opts.seed : 1337;

      this.chunks = new Map();
      this.dirtyChunks = new Set();
      this.chests = new Map();
      this.villages = [];

      // Water simulation queue
      this.waterQueue = [];
      this.waterQueuedSet = new Set();
      this.waterTickAccum = 0;

      this.heightNoise = new MC.SeededNoise(this.seed);
      this.detailNoise = new MC.SeededNoise(this.seed + 101);
      this.treeNoise = new MC.SeededNoise(this.seed + 307);
      this.oreNoise = new MC.SeededNoise(this.seed + 509);

      this.generate();
    }

    chunkKey(cx, cz) {
      return `${cx},${cz}`;
    }

    blockKey(x, y, z) {
      return `${x},${y},${z}`;
    }

    inBounds(x, y, z) {
      return x >= 0 && x < this.sizeX && y >= 0 && y < this.sizeY && z >= 0 && z < this.sizeZ;
    }

    getChunk(cx, cz) {
      return this.chunks.get(this.chunkKey(cx, cz)) || null;
    }

    getBlock(x, y, z) {
      const bx = Math.floor(x);
      const by = Math.floor(y);
      const bz = Math.floor(z);
      if (!this.inBounds(bx, by, bz)) return MC.BLOCK.AIR;
      const chunk = this.getChunk(bx >> 4, bz >> 4);
      if (!chunk) return MC.BLOCK.AIR;
      return chunk.blocks[(by * CHUNK_SIZE + (bz & 15)) * CHUNK_SIZE + (bx & 15)];
    }

    getMeta(x, y, z) {
      const bx = Math.floor(x);
      const by = Math.floor(y);
      const bz = Math.floor(z);
      if (!this.inBounds(bx, by, bz)) return 0;
      const chunk = this.getChunk(bx >> 4, bz >> 4);
      if (!chunk) return 0;
      return chunk.meta[(by * CHUNK_SIZE + (bz & 15)) * CHUNK_SIZE + (bx & 15)];
    }

    setBlock(x, y, z, blockId, markDirty, meta) {
      const bx = Math.floor(x);
      const by = Math.floor(y);
      const bz = Math.floor(z);
      if (!this.inBounds(bx, by, bz)) return false;
      const cx = bx >> 4;
      const cz = bz >> 4;
      const chunk = this.getChunk(cx, cz);
      if (!chunk) return false;

      const lx = bx & 15;
      const lz = bz & 15;
      const idx = (by * CHUNK_SIZE + lz) * CHUNK_SIZE + lx;
      const newMeta = meta !== undefined ? meta : 0;
      const prevBlock = chunk.blocks[idx];
      if (prevBlock === blockId && chunk.meta[idx] === newMeta) return false;

      chunk.blocks[idx] = blockId;
      chunk.meta[idx] = newMeta;

      if (markDirty !== false) {
        this.markChunkDirty(cx, cz);
        if (lx === 0 && cx > 0) this.markChunkDirty(cx - 1, cz);
        if (lx === CHUNK_SIZE - 1 && cx < this.chunksX - 1) this.markChunkDirty(cx + 1, cz);
        if (lz === 0 && cz > 0) this.markChunkDirty(cx, cz - 1);
        if (lz === CHUNK_SIZE - 1 && cz < this.chunksZ - 1) this.markChunkDirty(cx, cz + 1);

        // Trigger water flow around edited cell
        if (blockId === MC.BLOCK.WATER || prevBlock === MC.BLOCK.WATER || blockId === MC.BLOCK.AIR) {
          this.enqueueWaterAndNeighbors(bx, by, bz);
        }
      }
      return true;
    }

    markChunkDirty(cx, cz) {
      const key = this.chunkKey(cx, cz);
      if (this.chunks.has(key)) this.dirtyChunks.add(key);
    }

    isSolidAt(x, y, z) {
      const def = MC.BLOCK_DEF[this.getBlock(x, y, z)];
      return !!(def && def.solid);
    }

    isOccludingAt(x, y, z) {
      const def = MC.BLOCK_DEF[this.getBlock(x, y, z)];
      return !!(def && def.occludes);
    }

    getSurfaceHeight(x, z) {
      const bx = Math.max(0, Math.min(this.sizeX - 1, Math.floor(x)));
      const bz = Math.max(0, Math.min(this.sizeZ - 1, Math.floor(z)));
      for (let y = this.sizeY - 1; y >= 0; y--) {
        const b = this.getBlock(bx, y, bz);
        if (b !== MC.BLOCK.AIR && b !== MC.BLOCK.WATER && b !== MC.BLOCK.TORCH && b !== MC.BLOCK.WHEAT) {
          return y + 1;
        }
      }
      return SEA_LEVEL + 2;
    }

    // --- Chest Storage ---
    getChest(x, y, z) {
      const key = this.blockKey(Math.floor(x), Math.floor(y), Math.floor(z));
      if (!this.chests.has(key)) {
        this.chests.set(key, new Array(27).fill(null));
      }
      return this.chests.get(key);
    }

    setChestLoot(x, y, z, items) {
      const slots = new Array(27).fill(null);
      items.forEach((it, idx) => {
        if (idx < 27 && it) slots[idx] = { id: it.id, count: it.count };
      });
      this.chests.set(this.blockKey(Math.floor(x), Math.floor(y), Math.floor(z)), slots);
    }

    removeChest(x, y, z) {
      const key = this.blockKey(Math.floor(x), Math.floor(y), Math.floor(z));
      const slots = this.chests.get(key) || [];
      this.chests.delete(key);
      return slots.filter(Boolean);
    }

    // --- Flowing Water Simulation ---
    enqueueWater(x, y, z) {
      if (!this.inBounds(x, y, z)) return;
      const key = this.blockKey(x, y, z);
      if (this.waterQueuedSet.has(key)) return;
      this.waterQueuedSet.add(key);
      this.waterQueue.push([x, y, z]);
    }

    enqueueWaterAndNeighbors(x, y, z) {
      this.enqueueWater(x, y, z);
      this.enqueueWater(x + 1, y, z);
      this.enqueueWater(x - 1, y, z);
      this.enqueueWater(x, y + 1, z);
      this.enqueueWater(x, y - 1, z);
      this.enqueueWater(x, y, z + 1);
      this.enqueueWater(x, y, z - 1);
    }

    canWaterReplace(blockId) {
      return (
        blockId === MC.BLOCK.AIR ||
        blockId === MC.BLOCK.WHEAT ||
        blockId === MC.BLOCK.TORCH
      );
    }

    getWaterHeight(x, y, z) {
      if (this.getBlock(x, y, z) !== MC.BLOCK.WATER) return 0;
      if (this.getBlock(x, y + 1, z) === MC.BLOCK.WATER) return 1.0;
      const level = this.getMeta(x, y, z);
      if (level === 0) return 0.88;
      if (level === 8) return 0.96;
      return Math.max(0.14, 0.88 - level * 0.105);
    }

    getWaterFlowVector(x, y, z) {
      const bx = Math.floor(x);
      const by = Math.floor(y);
      const bz = Math.floor(z);
      if (this.getBlock(bx, by, bz) !== MC.BLOCK.WATER) return [0, 0];
      const hCenter = this.getWaterHeight(bx, by, bz);
      let fx = 0;
      let fz = 0;
      const dirs = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ];
      for (let i = 0; i < 4; i++) {
        const nx = bx + dirs[i][0];
        const nz = bz + dirs[i][1];
        const nb = this.getBlock(nx, by, nz);
        if (nb === MC.BLOCK.WATER) {
          const hN = this.getWaterHeight(nx, by, nz);
          const diff = hCenter - hN;
          if (diff > 0.02) {
            fx += dirs[i][0] * diff;
            fz += dirs[i][1] * diff;
          }
        } else if (nb === MC.BLOCK.AIR) {
          fx += dirs[i][0] * 0.25;
          fz += dirs[i][1] * 0.25;
        }
      }
      const len = Math.hypot(fx, fz);
      return len > 0.001 ? [fx / len, fz / len] : [0, 0];
    }

    updateWater(dt) {
      this.waterTickAccum += dt;
      const tickInterval = 0.2;
      if (this.waterTickAccum < tickInterval) return;
      this.waterTickAccum %= tickInterval;
      if (this.waterQueue.length === 0) return;

      const batch = this.waterQueue.splice(0, Math.min(this.waterQueue.length, 220));
      for (let i = 0; i < batch.length; i++) {
        const [x, y, z] = batch[i];
        this.waterQueuedSet.delete(this.blockKey(x, y, z));
        this.stepWaterCell(x, y, z);
      }
    }

    stepWaterCell(x, y, z) {
      const BLOCK = MC.BLOCK;
      if (!this.inBounds(x, y, z)) return;
      const b = this.getBlock(x, y, z);
      if (b !== BLOCK.WATER) return;

      let level = this.getMeta(x, y, z);
      const dirs = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ];

      // 1. Validate non-source water level (or promote to infinite source if >=2 adjacent sources)
      if (level !== 0) {
        let minNeighborLevel = 99;
        let adjacentSources = 0;
        const aboveIsWater = this.getBlock(x, y + 1, z) === BLOCK.WATER;

        for (let i = 0; i < 4; i++) {
          const nx = x + dirs[i][0];
          const nz = z + dirs[i][1];
          if (this.getBlock(nx, y, nz) === BLOCK.WATER) {
            const nm = this.getMeta(nx, y, nz);
            if (nm === 0) adjacentSources++;
            const eff = nm === 8 ? 0 : nm;
            if (eff < minNeighborLevel) minNeighborLevel = eff;
          }
        }

        const belowBlock = this.getBlock(x, y - 1, z);
        const supportedBelow = belowBlock === BLOCK.WATER || this.isSolidAt(x, y - 1, z);

        let desiredLevel;
        if (adjacentSources >= 2 && supportedBelow) {
          desiredLevel = 0;
        } else if (aboveIsWater) {
          desiredLevel = 8;
        } else if (minNeighborLevel < WATER_MAX_SPREAD) {
          desiredLevel = minNeighborLevel + 1;
        } else {
          // Dry up!
          this.setBlock(x, y, z, BLOCK.AIR, true, 0);
          return;
        }

        if (desiredLevel !== level) {
          this.setBlock(x, y, z, BLOCK.WATER, true, desiredLevel);
          level = desiredLevel;
        }
      }

      // 2. Flow straight down first if possible
      if (y > 1) {
        const below = this.getBlock(x, y - 1, z);
        if (this.canWaterReplace(below)) {
          this.setBlock(x, y - 1, z, BLOCK.WATER, true, 8);
          return; // Falls straight down instead of spreading sideways when unsupported
        }
        if (below === BLOCK.WATER) {
          const belowMeta = this.getMeta(x, y - 1, z);
          if (belowMeta !== 0 && belowMeta !== 8) {
            this.setBlock(x, y - 1, z, BLOCK.WATER, true, 8);
          }
          if (level === 8) return; // Falling column hits water pool below
        }
      }

      // 3. Spread horizontally if supported and within max spread distance
      const spreadLevel = level === 8 ? 1 : level + 1;
      if (spreadLevel > WATER_MAX_SPREAD) return;

      for (let i = 0; i < 4; i++) {
        const nx = x + dirs[i][0];
        const nz = z + dirs[i][1];
        if (!this.inBounds(nx, y, nz)) continue;
        const nb = this.getBlock(nx, y, nz);
        if (this.canWaterReplace(nb)) {
          this.setBlock(nx, y, nz, BLOCK.WATER, true, spreadLevel);
        } else if (nb === BLOCK.WATER) {
          const nm = this.getMeta(nx, y, nz);
          if (nm !== 0 && nm !== 8 && nm > spreadLevel) {
            this.setBlock(nx, y, nz, BLOCK.WATER, true, spreadLevel);
          }
        }
      }
    }

    // --- World Generation ---
    generate() {
      const BLOCK = MC.BLOCK;

      for (let cz = 0; cz < this.chunksZ; cz++) {
        for (let cx = 0; cx < this.chunksX; cx++) {
          const key = this.chunkKey(cx, cz);
          this.chunks.set(key, {
            cx,
            cz,
            blocks: new Uint8Array(CHUNK_SIZE * WORLD_HEIGHT * CHUNK_SIZE),
            meta: new Uint8Array(CHUNK_SIZE * WORLD_HEIGHT * CHUNK_SIZE),
          });
          this.dirtyChunks.add(key);
        }
      }

      const heights = new Int16Array(this.sizeX * this.sizeZ);

      // 1. Terrain & Ores pass
      for (let z = 0; z < this.sizeZ; z++) {
        for (let x = 0; x < this.sizeX; x++) {
          const continental = this.heightNoise.fbm2D(x * 0.014, z * 0.014, 4, 2.05, 0.5);
          const hills = this.detailNoise.fbm2D(x * 0.036, z * 0.036, 3, 2.1, 0.45);
          const ridge = 1 - Math.abs(this.heightNoise.noise2D(x * 0.012 + 40, z * 0.012 - 25));
          const mountainBoost = Math.pow(Math.max(0, ridge - 0.58) / 0.42, 2.1) * 18;

          let h = Math.floor(SEA_LEVEL + 2 + continental * 13 + hills * 5.5 + mountainBoost);
          h = Math.max(6, Math.min(WORLD_HEIGHT - 10, h));
          heights[z * this.sizeX + x] = h;

          for (let y = 0; y <= h; y++) {
            let block = BLOCK.STONE;
            if (y === 0) {
              block = BLOCK.BEDROCK;
            } else if (y === h) {
              if (h <= SEA_LEVEL + 1) block = BLOCK.SAND;
              else if (h >= 37) block = BLOCK.SNOW_GRASS;
              else block = BLOCK.GRASS;
            } else if (y >= h - 3) {
              block = h <= SEA_LEVEL + 1 ? BLOCK.SAND : BLOCK.DIRT;
            } else {
              // Underground coal & iron ore veins
              const oreVal = this.oreNoise.noise2D(x * 0.19 + y * 0.37, z * 0.19 - y * 0.29);
              if (oreVal > 0.66) block = BLOCK.COAL_ORE;
              else if (oreVal < -0.68 && y < 24) block = BLOCK.IRON_ORE;
            }
            this.setBlock(x, y, z, block, false, 0);
          }

          if (h < SEA_LEVEL) {
            for (let y = h + 1; y <= SEA_LEVEL; y++) {
              this.setBlock(x, y, z, BLOCK.WATER, false, 0);
            }
          }
        }
      }

      // 2. Generate Villages (before trees so trees don't grow inside houses!)
      this.generateVillages(heights);

      // 3. Trees pass
      for (let z = 4; z < this.sizeZ - 4; z += 2) {
        for (let x = 4; x < this.sizeX - 4; x += 2) {
          const h = heights[z * this.sizeX + x];
          if (h <= SEA_LEVEL + 2 || h >= 35) continue;
          if (Math.hypot(x - this.sizeX * 0.5, z - this.sizeZ * 0.5) < 7) continue;

          // Keep trees out of village clearings
          let nearVillage = false;
          for (let v = 0; v < this.villages.length; v++) {
            if (Math.hypot(x - this.villages[v].x, z - this.villages[v].z) < 20) {
              nearVillage = true;
              break;
            }
          }
          if (nearVillage) continue;

          const density = this.treeNoise.noise2D(x * 0.08, z * 0.08);
          const jitter = Math.sin(x * 12.9898 + z * 78.233 + this.seed) * 43758.5453;
          const rnd = jitter - Math.floor(jitter);

          if (density > 0.06 && rnd > 0.87) {
            const trunkHeight = 4 + Math.floor((rnd * 100) % 3);
            this.placeTree(x, h + 1, z, trunkHeight);
          }
        }
      }

      // 4. Add a scenic natural mountain spring / waterfall on a nearby hill so flowing water is immediately visible!
      this.placeMountainSpring(heights);
    }

    placeMountainSpring(heights) {
      let bestX = -1;
      let bestZ = -1;
      let bestScore = -Infinity;
      const cx = this.sizeX * 0.5;
      const cz = this.sizeZ * 0.5;

      for (let z = 14; z < this.sizeZ - 14; z += 3) {
        for (let x = 14; x < this.sizeX - 14; x += 3) {
          const h = heights[z * this.sizeX + x];
          if (h < SEA_LEVEL + 7 || h > 40) continue;
          const distSpawn = Math.hypot(x - cx, z - cz);
          if (distSpawn < 10 || distSpawn > 38) continue;

          // Prefer steep hillside adjacent to lower ground
          const minAdj = Math.min(
            heights[z * this.sizeX + (x + 2)],
            heights[z * this.sizeX + (x - 2)],
            heights[(z + 2) * this.sizeX + x],
            heights[(z - 2) * this.sizeX + x]
          );
          const drop = h - minAdj;
          if (drop >= 2) {
            const score = drop * 3 - distSpawn * 0.15;
            if (score > bestScore) {
              bestScore = score;
              bestX = x;
              bestZ = z;
            }
          }
        }
      }

      if (bestX !== -1) {
        const y = heights[bestZ * this.sizeX + bestX];
        this.setBlock(bestX, y, bestZ, MC.BLOCK.WATER, false, 0);
        this.enqueueWaterAndNeighbors(bestX, y, bestZ);
      }
    }

    generateVillages(heights) {
      const cx = Math.floor(this.sizeX * 0.5);
      const cz = Math.floor(this.sizeZ * 0.5);

      // Find best dry, relatively flat spot 18..42 blocks from spawn
      let best = null;
      let bestScore = Infinity;

      for (let z = 24; z < this.sizeZ - 24; z += 4) {
        for (let x = 24; x < this.sizeX - 24; x += 4) {
          const dist = Math.hypot(x - cx, z - cz);
          if (dist < 18 || dist > 42) continue;

          const h0 = heights[z * this.sizeX + x];
          if (h0 < SEA_LEVEL + 2 || h0 > 33) continue;

          let minH = h0;
          let maxH = h0;
          let wetCount = 0;
          for (let dz = -12; dz <= 12; dz += 4) {
            for (let dx = -12; dx <= 12; dx += 4) {
              const hh = heights[(z + dz) * this.sizeX + (x + dx)];
              if (hh < minH) minH = hh;
              if (hh > maxH) maxH = hh;
              if (hh <= SEA_LEVEL) wetCount++;
            }
          }
          const score = (maxH - minH) * 4 + wetCount * 10 + Math.abs(dist - 26) * 0.35;
          if (score < bestScore) {
            bestScore = score;
            best = { x, z, y: h0 };
          }
        }
      }

      if (!best) {
        best = { x: cx + 22, z: cz + 14, y: Math.max(SEA_LEVEL + 3, heights[(cz + 14) * this.sizeX + (cx + 22)]) };
      }

      this.buildVillageAt(best.x, best.y, best.z, heights);
    }

    flattenPad(x0, z0, x1, z1, targetY, topBlock) {
      const BLOCK = MC.BLOCK;
      for (let z = z0; z <= z1; z++) {
        for (let x = x0; x <= x1; x++) {
          if (!this.inBounds(x, targetY, z)) continue;
          // Clear everything above pad
          for (let y = targetY + 1; y < Math.min(this.sizeY - 1, targetY + 12); y++) {
            this.setBlock(x, y, z, BLOCK.AIR, false, 0);
          }
          // Fill support down to solid ground
          for (let y = targetY; y >= 1; y--) {
            const cur = this.getBlock(x, y, z);
            if (y === targetY) {
              this.setBlock(x, y, z, topBlock, false, 0);
            } else if (cur === BLOCK.AIR || cur === BLOCK.WATER) {
              this.setBlock(x, y, z, BLOCK.COBBLESTONE, false, 0);
            } else {
              break;
            }
          }
        }
      }
    }

    buildVillageAt(vx, vy, vz, heights) {
      const BLOCK = MC.BLOCK;
      const ITEM = MC.ITEM;

      // Gently level village plaza
      for (let dz = -15; dz <= 15; dz++) {
        for (let dx = -15; dx <= 15; dx++) {
          const dist = Math.hypot(dx, dz);
          if (dist > 15) continue;
          const x = vx + dx;
          const z = vz + dz;
          if (!this.inBounds(x, vy, z)) continue;
          const curH = heights[z * this.sizeX + x];
          const blend = dist < 10 ? 1 : 1 - (dist - 10) / 5;
          const newH = Math.round(curH + (vy - curH) * blend);
          heights[z * this.sizeX + x] = newH;

          for (let y = newH + 1; y < Math.min(this.sizeY - 1, Math.max(curH, vy) + 6); y++) {
            this.setBlock(x, y, z, BLOCK.AIR, false, 0);
          }
          for (let y = newH; y >= Math.max(1, newH - 4); y--) {
            if (y === newH) this.setBlock(x, y, z, BLOCK.GRASS, false, 0);
            else if (this.getBlock(x, y, z) === BLOCK.AIR || this.getBlock(x, y, z) === BLOCK.WATER) {
              this.setBlock(x, y, z, BLOCK.DIRT, false, 0);
            }
          }
        }
      }

      // Cross pathways
      for (let d = -13; d <= 13; d++) {
        for (let w = -1; w <= 1; w++) {
          this.setBlock(vx + d, vy, vz + w, BLOCK.PATH, false, 0);
          this.setBlock(vx + w, vy, vz + d, BLOCK.PATH, false, 0);
        }
      }

      // Centerpiece: Village Well with water!
      this.buildVillageWell(vx, vy, vz);

      // 3 Houses with chests, crafting tables, torches, glass windows
      this.buildHouse(vx - 11, vy, vz - 10, 7, 6, "south", [
        { id: ITEM.BREAD, count: 5 },
        { id: ITEM.APPLE, count: 6 },
        { id: ITEM.STONE_PICKAXE, count: 1 },
        { id: BLOCK.OAK_PLANKS, count: 24 },
        { id: ITEM.EMERALD, count: 4 },
      ]);

      this.buildHouse(vx + 5, vy, vz - 10, 7, 6, "south", [
        { id: ITEM.IRON_SWORD, count: 1 },
        { id: ITEM.IRON_INGOT, count: 6 },
        { id: ITEM.COAL, count: 8 },
        { id: BLOCK.TORCH, count: 12 },
        { id: ITEM.DIAMOND, count: 2 },
      ]);

      this.buildHouse(vx - 11, vy, vz + 5, 7, 6, "north", [
        { id: ITEM.WATER_BUCKET, count: 1 },
        { id: ITEM.BUCKET, count: 1 },
        { id: BLOCK.GLASS, count: 16 },
        { id: BLOCK.BRICK, count: 24 },
        { id: ITEM.BREAD, count: 4 },
      ]);

      // Irrigated Village Wheat Farm (southeast quadrant)
      this.buildVillageFarm(vx + 5, vy, vz + 5);

      this.villages.push({ x: vx, y: vy + 1, z: vz, name: "Oakbrook Village" });
    }

    buildVillageWell(cx, y, cz) {
      const BLOCK = MC.BLOCK;
      // Cobblestone base 4x4 centered
      for (let dz = -1; dz <= 2; dz++) {
        for (let dx = -1; dx <= 2; dx++) {
          const edge = dx === -1 || dx === 2 || dz === -1 || dz === 2;
          this.setBlock(cx + dx, y, cz + dz, BLOCK.COBBLESTONE, false, 0);
          if (edge) {
            this.setBlock(cx + dx, y + 1, cz + dz, BLOCK.COBBLESTONE, false, 0);
          } else {
            this.setBlock(cx + dx, y - 1, cz + dz, BLOCK.COBBLESTONE, false, 0);
            this.setBlock(cx + dx, y, cz + dz, BLOCK.WATER, false, 0);
            this.setBlock(cx + dx, y + 1, cz + dz, BLOCK.WATER, false, 0);
          }
        }
      }
      // 4 Oak Log pillars + Plank roof + Torches
      const corners = [
        [-1, -1],
        [2, -1],
        [-1, 2],
        [2, 2],
      ];
      for (let i = 0; i < corners.length; i++) {
        const [dx, dz] = corners[i];
        this.setBlock(cx + dx, y + 2, cz + dz, BLOCK.OAK_LOG, false, 0);
        this.setBlock(cx + dx, y + 3, cz + dz, BLOCK.OAK_LOG, false, 0);
      }
      for (let dz = -1; dz <= 2; dz++) {
        for (let dx = -1; dx <= 2; dx++) {
          this.setBlock(cx + dx, y + 4, cz + dz, BLOCK.COBBLESTONE, false, 0);
        }
      }
      this.setBlock(cx - 1, y + 2, cz, BLOCK.TORCH, false, 0);
      this.setBlock(cx + 2, y + 2, cz + 1, BLOCK.TORCH, false, 0);
    }

    buildHouse(x0, y, z0, w, d, doorSide, chestLoot) {
      const BLOCK = MC.BLOCK;
      const wallH = 4;

      this.flattenPad(x0, z0, x0 + w - 1, z0 + d - 1, y, BLOCK.COBBLESTONE);

      // Walls
      for (let ly = 1; ly <= wallH; ly++) {
        for (let dz = 0; dz < d; dz++) {
          for (let dx = 0; dx < w; dx++) {
            const onX = dx === 0 || dx === w - 1;
            const onZ = dz === 0 || dz === d - 1;
            if (!onX && !onZ) {
              this.setBlock(x0 + dx, y + ly, z0 + dz, BLOCK.AIR, false, 0);
              continue;
            }
            const isCorner = onX && onZ;
            let block = isCorner ? BLOCK.OAK_LOG : ly === 1 ? BLOCK.COBBLESTONE : BLOCK.OAK_PLANKS;

            // Glass windows on middle wall level
            const midX = dx === Math.floor(w / 2);
            const midZ = dz === Math.floor(d / 2);
            if (ly === 2 && !isCorner && (midX || midZ)) {
              block = BLOCK.GLASS;
            }
            this.setBlock(x0 + dx, y + ly, z0 + dz, block, false, 0);
          }
        }
      }

      // Doorway opening (2 blocks tall)
      const doorX = x0 + Math.floor(w / 2);
      const doorZ = doorSide === "south" ? z0 + d - 1 : z0;
      this.setBlock(doorX, y + 1, doorZ, BLOCK.AIR, false, 0);
      this.setBlock(doorX, y + 2, doorZ, BLOCK.AIR, false, 0);
      // Porch torch next to door
      const porchZ = doorSide === "south" ? doorZ + 1 : doorZ - 1;
      this.setBlock(doorX - 1, y + 2, porchZ, BLOCK.TORCH, false, 0);

      // Sloped timber roof
      for (let dz = -1; dz <= d; dz++) {
        for (let dx = -1; dx <= w; dx++) {
          this.setBlock(x0 + dx, y + wallH + 1, z0 + dz, BLOCK.OAK_PLANKS, false, 0);
        }
      }
      for (let dz = 0; dz < d; dz++) {
        for (let dx = 0; dx < w; dx++) {
          this.setBlock(x0 + dx, y + wallH + 2, z0 + dz, BLOCK.OAK_LOG, false, 0);
        }
      }

      // Interior furnishings: Loot Chest, Crafting Table, Torch
      const backZ = doorSide === "south" ? z0 + 1 : z0 + d - 2;
      const chestX = x0 + 1;
      this.setBlock(chestX, y + 1, backZ, BLOCK.CHEST, false, 0);
      this.setChestLoot(chestX, y + 1, backZ, chestLoot);

      this.setBlock(x0 + w - 2, y + 1, backZ, BLOCK.CRAFTING_TABLE, false, 0);
      this.setBlock(x0 + Math.floor(w / 2), y + 3, backZ, BLOCK.TORCH, false, 0);
    }

    buildVillageFarm(x0, y, z0) {
      const BLOCK = MC.BLOCK;
      const w = 7;
      const d = 7;
      this.flattenPad(x0, z0, x0 + w - 1, z0 + d - 1, y, BLOCK.FARMLAND);

      for (let dz = 0; dz < d; dz++) {
        for (let dx = 0; dx < w; dx++) {
          const border = dx === 0 || dx === w - 1 || dz === 0 || dz === d - 1;
          if (border) {
            this.setBlock(x0 + dx, y, z0 + dz, BLOCK.OAK_LOG, false, 0);
          } else if (dx === 3) {
            // Irrigated water trough!
            this.setBlock(x0 + dx, y, z0 + dz, BLOCK.WATER, false, 0);
          } else {
            this.setBlock(x0 + dx, y, z0 + dz, BLOCK.FARMLAND, false, 0);
            this.setBlock(x0 + dx, y + 1, z0 + dz, BLOCK.WHEAT, false, 0);
          }
        }
      }
      // Corner torches
      this.setBlock(x0, y + 1, z0, BLOCK.TORCH, false, 0);
      this.setBlock(x0 + w - 1, y + 1, z0 + d - 1, BLOCK.TORCH, false, 0);
    }

    placeTree(x, baseY, z, trunkHeight) {
      const BLOCK = MC.BLOCK;
      if (baseY + trunkHeight + 3 >= this.sizeY) return;

      for (let dz = -2; dz <= 2; dz++) {
        for (let dx = -2; dx <= 2; dx++) {
          if (this.getBlock(x + dx, baseY + 1, z + dz) === BLOCK.OAK_LOG) return;
        }
      }

      const topY = baseY + trunkHeight;
      for (let dy = -2; dy <= 1; dy++) {
        const radius = dy === 1 ? 1 : 2;
        for (let dz = -radius; dz <= radius; dz++) {
          for (let dx = -radius; dx <= radius; dx++) {
            const corner = Math.abs(dx) === radius && Math.abs(dz) === radius;
            if (corner && (dy === 1 || (dy === 0 && (dx + dz) % 2 === 0))) continue;
            const ly = topY + dy;
            if (this.getBlock(x + dx, ly, z + dz) === BLOCK.AIR) {
              this.setBlock(x + dx, ly, z + dz, BLOCK.OAK_LEAVES, false, 0);
            }
          }
        }
      }

      for (let i = 0; i < trunkHeight; i++) {
        this.setBlock(x, baseY + i, z, BLOCK.OAK_LOG, false, 0);
      }
    }

    // 3D DDA voxel raycast (optional hitLiquids for scooping water with bucket)
    raycast(origin, dir, maxDist, hitLiquids) {
      let x = Math.floor(origin[0]);
      let y = Math.floor(origin[1]);
      let z = Math.floor(origin[2]);

      const dx = dir[0];
      const dy = dir[1];
      const dz = dir[2];

      const stepX = dx > 0 ? 1 : dx < 0 ? -1 : 0;
      const stepY = dy > 0 ? 1 : dy < 0 ? -1 : 0;
      const stepZ = dz > 0 ? 1 : dz < 0 ? -1 : 0;

      const tDeltaX = dx !== 0 ? Math.abs(1 / dx) : Infinity;
      const tDeltaY = dy !== 0 ? Math.abs(1 / dy) : Infinity;
      const tDeltaZ = dz !== 0 ? Math.abs(1 / dz) : Infinity;

      let tMaxX = dx > 0 ? (x + 1 - origin[0]) * tDeltaX : dx < 0 ? (origin[0] - x) * tDeltaX : Infinity;
      let tMaxY = dy > 0 ? (y + 1 - origin[1]) * tDeltaY : dy < 0 ? (origin[1] - y) * tDeltaY : Infinity;
      let tMaxZ = dz > 0 ? (z + 1 - origin[2]) * tDeltaZ : dz < 0 ? (origin[2] - z) * tDeltaZ : Infinity;

      let dist = 0;
      let nx = 0;
      let ny = 0;
      let nz = 0;

      while (dist <= maxDist) {
        if (this.inBounds(x, y, z)) {
          const id = this.getBlock(x, y, z);
          const def = MC.BLOCK_DEF[id];
          if (def && (def.solid || def.targetable || (hitLiquids && def.liquid))) {
            return {
              block: [x, y, z],
              normal: [nx, ny, nz],
              adjacent: [x + nx, y + ny, z + nz],
              blockId: id,
              distance: dist,
            };
          }
        }

        if (tMaxX < tMaxY && tMaxX < tMaxZ) {
          x += stepX;
          dist = tMaxX;
          tMaxX += tDeltaX;
          nx = -stepX;
          ny = 0;
          nz = 0;
        } else if (tMaxY < tMaxZ) {
          y += stepY;
          dist = tMaxY;
          tMaxY += tDeltaY;
          nx = 0;
          ny = -stepY;
          nz = 0;
        } else {
          z += stepZ;
          dist = tMaxZ;
          tMaxZ += tDeltaZ;
          nx = 0;
          ny = 0;
          nz = -stepZ;
        }
      }

      return null;
    }
  }

  MC.CHUNK_SIZE = CHUNK_SIZE;
  MC.WORLD_HEIGHT = WORLD_HEIGHT;
  MC.SEA_LEVEL = SEA_LEVEL;
  MC.World = World;
})(window);
