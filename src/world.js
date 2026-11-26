(function (global) {
  "use strict";

  const MC = (global.MC = global.MC || {});

  const CHUNK_SIZE = 16;
  const WORLD_HEIGHT = 64;
  const SEA_LEVEL = 22;

  class World {
    constructor(options) {
      const opts = options || {};
      this.chunksX = opts.chunksX || 8; // 8 * 16 = 128 blocks wide
      this.chunksZ = opts.chunksZ || 8; // 8 * 16 = 128 blocks deep
      this.sizeX = this.chunksX * CHUNK_SIZE;
      this.sizeY = WORLD_HEIGHT;
      this.sizeZ = this.chunksZ * CHUNK_SIZE;
      this.seed = opts.seed !== undefined ? opts.seed : 1337;

      this.chunks = new Map();
      this.dirtyChunks = new Set();
      this.heightNoise = new MC.SeededNoise(this.seed);
      this.detailNoise = new MC.SeededNoise(this.seed + 101);
      this.treeNoise = new MC.SeededNoise(this.seed + 307);

      this.generate();
    }

    chunkKey(cx, cz) {
      return `${cx},${cz}`;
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
      const cx = bx >> 4;
      const cz = bz >> 4;
      const chunk = this.getChunk(cx, cz);
      if (!chunk) return MC.BLOCK.AIR;
      const lx = bx & 15;
      const lz = bz & 15;
      return chunk.blocks[(by * CHUNK_SIZE + lz) * CHUNK_SIZE + lx];
    }

    setBlock(x, y, z, blockId, markDirty) {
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
      if (chunk.blocks[idx] === blockId) return false;
      chunk.blocks[idx] = blockId;

      if (markDirty !== false) {
        this.markChunkDirty(cx, cz);
        if (lx === 0 && cx > 0) this.markChunkDirty(cx - 1, cz);
        if (lx === CHUNK_SIZE - 1 && cx < this.chunksX - 1) this.markChunkDirty(cx + 1, cz);
        if (lz === 0 && cz > 0) this.markChunkDirty(cx, cz - 1);
        if (lz === CHUNK_SIZE - 1 && cz < this.chunksZ - 1) this.markChunkDirty(cx, cz + 1);
      }
      return true;
    }

    markChunkDirty(cx, cz) {
      const key = this.chunkKey(cx, cz);
      if (this.chunks.has(key)) {
        this.dirtyChunks.add(key);
      }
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
        if (b !== MC.BLOCK.AIR && b !== MC.BLOCK.WATER) {
          return y + 1;
        }
      }
      return SEA_LEVEL + 2;
    }

    generate() {
      const BLOCK = MC.BLOCK;

      // Allocate chunks
      for (let cz = 0; cz < this.chunksZ; cz++) {
        for (let cx = 0; cx < this.chunksX; cx++) {
          const key = this.chunkKey(cx, cz);
          this.chunks.set(key, {
            cx,
            cz,
            blocks: new Uint8Array(CHUNK_SIZE * WORLD_HEIGHT * CHUNK_SIZE),
          });
          this.dirtyChunks.add(key);
        }
      }

      const heights = new Int16Array(this.sizeX * this.sizeZ);

      // Terrain pass
      for (let z = 0; z < this.sizeZ; z++) {
        for (let x = 0; x < this.sizeX; x++) {
          const continental = this.heightNoise.fbm2D(x * 0.014, z * 0.014, 4, 2.05, 0.5);
          const hills = this.detailNoise.fbm2D(x * 0.036, z * 0.036, 3, 2.1, 0.45);
          const ridge = 1 - Math.abs(this.heightNoise.noise2D(x * 0.012 + 40, z * 0.012 - 25));
          const mountainBoost = Math.pow(Math.max(0, ridge - 0.58) / 0.42, 2.1) * 18;

          let h = Math.floor(SEA_LEVEL + 2 + continental * 14 + hills * 6 + mountainBoost);
          h = Math.max(6, Math.min(WORLD_HEIGHT - 10, h));
          heights[z * this.sizeX + x] = h;

          for (let y = 0; y <= h; y++) {
            let block = BLOCK.STONE;
            if (y === 0) {
              block = BLOCK.BEDROCK;
            } else if (y === h) {
              if (h <= SEA_LEVEL + 1) {
                block = BLOCK.SAND;
              } else if (h >= 37) {
                block = BLOCK.SNOW_GRASS;
              } else {
                block = BLOCK.GRASS;
              }
            } else if (y >= h - 3) {
              block = h <= SEA_LEVEL + 1 ? BLOCK.SAND : BLOCK.DIRT;
            }
            this.setBlock(x, y, z, block, false);
          }

          // Fill water up to sea level
          if (h < SEA_LEVEL) {
            for (let y = h + 1; y <= SEA_LEVEL; y++) {
              this.setBlock(x, y, z, BLOCK.WATER, false);
            }
          }
        }
      }

      // Trees pass
      for (let z = 4; z < this.sizeZ - 4; z += 2) {
        for (let x = 4; x < this.sizeX - 4; x += 2) {
          const h = heights[z * this.sizeX + x];
          if (h <= SEA_LEVEL + 2 || h >= 35) continue;

          // Keep a small clearing around world center spawn
          const distSpawn = Math.hypot(x - this.sizeX * 0.5, z - this.sizeZ * 0.5);
          if (distSpawn < 7) continue;

          const density = this.treeNoise.noise2D(x * 0.08, z * 0.08);
          const jitter = Math.sin(x * 12.9898 + z * 78.233 + this.seed) * 43758.5453;
          const rnd = jitter - Math.floor(jitter);

          if (density > 0.08 && rnd > 0.87) {
            const trunkHeight = 4 + Math.floor(((rnd * 100) % 3));
            this.placeTree(x, h + 1, z, trunkHeight);
          }
        }
      }
    }

    placeTree(x, baseY, z, trunkHeight) {
      const BLOCK = MC.BLOCK;
      if (baseY + trunkHeight + 3 >= this.sizeY) return;

      // Avoid overlapping trunks too closely
      for (let dz = -2; dz <= 2; dz++) {
        for (let dx = -2; dx <= 2; dx++) {
          if (this.getBlock(x + dx, baseY + 1, z + dz) === BLOCK.OAK_LOG) {
            return;
          }
        }
      }

      // Canopy
      const topY = baseY + trunkHeight;
      for (let dy = -2; dy <= 1; dy++) {
        const radius = dy === 1 ? 1 : dy === 0 ? 2 : 2;
        for (let dz = -radius; dz <= radius; dz++) {
          for (let dx = -radius; dx <= radius; dx++) {
            const corner = Math.abs(dx) === radius && Math.abs(dz) === radius;
            if (corner && (dy === 1 || (dy === 0 && (dx + dz) % 2 === 0))) continue;
            const ly = topY + dy;
            if (this.getBlock(x + dx, ly, z + dz) === BLOCK.AIR) {
              this.setBlock(x + dx, ly, z + dz, BLOCK.OAK_LEAVES, false);
            }
          }
        }
      }

      // Trunk
      for (let i = 0; i < trunkHeight; i++) {
        this.setBlock(x, baseY + i, z, BLOCK.OAK_LOG, false);
      }
    }

    // Fast Amanatides-Woo 3D DDA voxel raycast
    raycast(origin, dir, maxDist) {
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
          if (def && def.solid) {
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
