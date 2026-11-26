(function (global) {
  "use strict";

  const MC = (global.MC = global.MC || {});

  const BLOCK = {
    AIR: 0,
    GRASS: 1,
    DIRT: 2,
    STONE: 3,
    SAND: 4,
    WATER: 5,
    OAK_LOG: 6,
    OAK_LEAVES: 7,
    OAK_PLANKS: 8,
    COBBLESTONE: 9,
    BRICK: 10,
    GLASS: 11,
    SNOW_GRASS: 12,
    BEDROCK: 13,
  };

  // Tile indices in the 16x16 procedural texture atlas
  const TILE = {
    GRASS_TOP: 0,
    GRASS_SIDE: 1,
    DIRT: 2,
    STONE: 3,
    SAND: 4,
    WATER: 5,
    LOG_SIDE: 6,
    LOG_TOP: 7,
    LEAVES: 8,
    PLANKS: 9,
    COBBLE: 10,
    BRICK: 11,
    GLASS: 12,
    SNOW_TOP: 13,
    SNOW_SIDE: 14,
    BEDROCK: 15,
  };

  // faces: [top (+Y), bottom (-Y), side (+X/-X/+Z/-Z)]
  const BLOCK_DEF = {
    [BLOCK.AIR]: {
      id: BLOCK.AIR,
      name: "Air",
      solid: false,
      transparent: true,
      occludes: false,
    },
    [BLOCK.GRASS]: {
      id: BLOCK.GRASS,
      name: "Grass",
      solid: true,
      transparent: false,
      occludes: true,
      faces: [TILE.GRASS_TOP, TILE.DIRT, TILE.GRASS_SIDE],
      iconTile: TILE.GRASS_SIDE,
    },
    [BLOCK.DIRT]: {
      id: BLOCK.DIRT,
      name: "Dirt",
      solid: true,
      transparent: false,
      occludes: true,
      faces: [TILE.DIRT, TILE.DIRT, TILE.DIRT],
      iconTile: TILE.DIRT,
    },
    [BLOCK.STONE]: {
      id: BLOCK.STONE,
      name: "Stone",
      solid: true,
      transparent: false,
      occludes: true,
      faces: [TILE.STONE, TILE.STONE, TILE.STONE],
      iconTile: TILE.STONE,
    },
    [BLOCK.SAND]: {
      id: BLOCK.SAND,
      name: "Sand",
      solid: true,
      transparent: false,
      occludes: true,
      faces: [TILE.SAND, TILE.SAND, TILE.SAND],
      iconTile: TILE.SAND,
    },
    [BLOCK.WATER]: {
      id: BLOCK.WATER,
      name: "Water",
      solid: false,
      transparent: true,
      liquid: true,
      occludes: false,
      faces: [TILE.WATER, TILE.WATER, TILE.WATER],
      iconTile: TILE.WATER,
    },
    [BLOCK.OAK_LOG]: {
      id: BLOCK.OAK_LOG,
      name: "Oak Log",
      solid: true,
      transparent: false,
      occludes: true,
      faces: [TILE.LOG_TOP, TILE.LOG_TOP, TILE.LOG_SIDE],
      iconTile: TILE.LOG_SIDE,
    },
    [BLOCK.OAK_LEAVES]: {
      id: BLOCK.OAK_LEAVES,
      name: "Oak Leaves",
      solid: true,
      transparent: false,
      occludes: true,
      faces: [TILE.LEAVES, TILE.LEAVES, TILE.LEAVES],
      iconTile: TILE.LEAVES,
    },
    [BLOCK.OAK_PLANKS]: {
      id: BLOCK.OAK_PLANKS,
      name: "Oak Planks",
      solid: true,
      transparent: false,
      occludes: true,
      faces: [TILE.PLANKS, TILE.PLANKS, TILE.PLANKS],
      iconTile: TILE.PLANKS,
    },
    [BLOCK.COBBLESTONE]: {
      id: BLOCK.COBBLESTONE,
      name: "Cobblestone",
      solid: true,
      transparent: false,
      occludes: true,
      faces: [TILE.COBBLE, TILE.COBBLE, TILE.COBBLE],
      iconTile: TILE.COBBLE,
    },
    [BLOCK.BRICK]: {
      id: BLOCK.BRICK,
      name: "Bricks",
      solid: true,
      transparent: false,
      occludes: true,
      faces: [TILE.BRICK, TILE.BRICK, TILE.BRICK],
      iconTile: TILE.BRICK,
    },
    [BLOCK.GLASS]: {
      id: BLOCK.GLASS,
      name: "Glass",
      solid: true,
      transparent: true,
      cutout: true,
      occludes: false,
      faces: [TILE.GLASS, TILE.GLASS, TILE.GLASS],
      iconTile: TILE.GLASS,
    },
    [BLOCK.SNOW_GRASS]: {
      id: BLOCK.SNOW_GRASS,
      name: "Snow",
      solid: true,
      transparent: false,
      occludes: true,
      faces: [TILE.SNOW_TOP, TILE.DIRT, TILE.SNOW_SIDE],
      iconTile: TILE.SNOW_SIDE,
    },
    [BLOCK.BEDROCK]: {
      id: BLOCK.BEDROCK,
      name: "Bedrock",
      solid: true,
      transparent: false,
      occludes: true,
      unbreakable: true,
      faces: [TILE.BEDROCK, TILE.BEDROCK, TILE.BEDROCK],
      iconTile: TILE.BEDROCK,
    },
  };

  const HOTBAR_BLOCKS = [
    BLOCK.GRASS,
    BLOCK.DIRT,
    BLOCK.STONE,
    BLOCK.COBBLESTONE,
    BLOCK.OAK_PLANKS,
    BLOCK.OAK_LOG,
    BLOCK.SAND,
    BLOCK.BRICK,
    BLOCK.GLASS,
  ];

  // Deterministic pixel PRNG for crisp procedural textures
  function hash2(x, y, seed) {
    let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }

  function clampByte(v) {
    return v < 0 ? 0 : v > 255 ? 255 : v | 0;
  }

  function rgb(r, g, b, a) {
    const alpha = a === undefined ? 1 : a;
    return `rgba(${clampByte(r)},${clampByte(g)},${clampByte(b)},${alpha})`;
  }

  const ATLAS_TILES_PER_ROW = 16;
  const TILE_SIZE = 16;

  function drawTile(ctx, tileIndex, pixelFn) {
    const ox = (tileIndex % ATLAS_TILES_PER_ROW) * TILE_SIZE;
    const oy = Math.floor(tileIndex / ATLAS_TILES_PER_ROW) * TILE_SIZE;
    ctx.clearRect(ox, oy, TILE_SIZE, TILE_SIZE);
    for (let y = 0; y < TILE_SIZE; y++) {
      for (let x = 0; x < TILE_SIZE; x++) {
        const color = pixelFn(x, y);
        if (color) {
          ctx.fillStyle = color;
          ctx.fillRect(ox + x, oy + y, 1, 1);
        }
      }
    }
  }

  function createTextureAtlas() {
    const canvas = document.createElement("canvas");
    canvas.width = ATLAS_TILES_PER_ROW * TILE_SIZE;
    canvas.height = ATLAS_TILES_PER_ROW * TILE_SIZE;
    const ctx = canvas.getContext("2d");

    // 0: Grass Top
    drawTile(ctx, TILE.GRASS_TOP, (x, y) => {
      const n = hash2(x, y, 11);
      const v = (n - 0.5) * 34;
      const blade = hash2(x, y, 17) > 0.84 ? -18 : 0;
      return rgb(92 + v + blade, 162 + v + blade, 58 + v * 0.7);
    });

    // 2: Dirt
    drawTile(ctx, TILE.DIRT, (x, y) => {
      const n = hash2(x, y, 23);
      const pebble = hash2(x, y, 29) > 0.9 ? 22 : 0;
      const v = (n - 0.5) * 32 + pebble;
      return rgb(134 + v, 96 + v * 0.85, 67 + v * 0.7);
    });

    // 1: Grass Side
    drawTile(ctx, TILE.GRASS_SIDE, (x, y) => {
      const edge = 3 + Math.floor(hash2(x, 0, 31) * 3);
      if (y < edge) {
        const n = hash2(x, y, 37);
        const v = (n - 0.5) * 28;
        return rgb(88 + v, 156 + v, 54 + v * 0.6);
      }
      if (y === edge && hash2(x, y, 41) > 0.45) {
        return rgb(76, 134, 46);
      }
      const n = hash2(x, y, 23);
      const v = (n - 0.5) * 30;
      return rgb(134 + v, 96 + v * 0.85, 67 + v * 0.7);
    });

    // 3: Stone
    drawTile(ctx, TILE.STONE, (x, y) => {
      const n = hash2(x, y, 47);
      const streak = hash2(Math.floor(x / 2), y, 53) > 0.78 ? -14 : 0;
      const v = (n - 0.5) * 26 + streak;
      return rgb(128 + v, 128 + v, 130 + v);
    });

    // 4: Sand
    drawTile(ctx, TILE.SAND, (x, y) => {
      const n = hash2(x, y, 59);
      const sparkle = hash2(x, y, 61) > 0.92 ? 14 : 0;
      const v = (n - 0.5) * 22 + sparkle;
      return rgb(219 + v, 206 + v, 152 + v * 0.8);
    });

    // 5: Water
    drawTile(ctx, TILE.WATER, (x, y) => {
      const wave = Math.sin((x + y * 0.7) * 0.75) * 10;
      const n = (hash2(x, y, 67) - 0.5) * 14;
      return rgb(48 + n, 128 + wave + n, 212 + wave * 0.6 + n, 0.76);
    });

    // 6: Oak Log Side
    drawTile(ctx, TILE.LOG_SIDE, (x, y) => {
      const barkRidge = (x % 3 === 0 ? -16 : 6) + (hash2(x, Math.floor(y / 2), 71) - 0.5) * 26;
      const fine = (hash2(x, y, 73) - 0.5) * 14;
      const v = barkRidge + fine;
      return rgb(104 + v, 81 + v * 0.82, 52 + v * 0.65);
    });

    // 7: Oak Log Top
    drawTile(ctx, TILE.LOG_TOP, (x, y) => {
      const dx = x - 7.5;
      const dy = y - 7.5;
      const dist = Math.hypot(dx, dy);
      if (dist > 6.7) {
        const v = (hash2(x, y, 79) - 0.5) * 20;
        return rgb(92 + v, 72 + v * 0.8, 46 + v * 0.6);
      }
      const ring = Math.sin(dist * 2.2) > 0.25 ? -16 : 8;
      const n = (hash2(x, y, 83) - 0.5) * 16;
      return rgb(174 + ring + n, 141 + ring * 0.85 + n, 95 + ring * 0.7 + n);
    });

    // 8: Oak Leaves
    drawTile(ctx, TILE.LEAVES, (x, y) => {
      const n = hash2(x, y, 89);
      const darkHole = n < 0.22;
      if (darkHole) {
        return rgb(34, 78, 28);
      }
      const bright = n > 0.78 ? 22 : 0;
      const v = (hash2(x, y, 97) - 0.5) * 24 + bright;
      return rgb(58 + v * 0.8, 128 + v, 44 + v * 0.7);
    });

    // 9: Oak Planks
    drawTile(ctx, TILE.PLANKS, (x, y) => {
      const row = Math.floor(y / 4);
      const seamH = y % 4 === 0;
      const jointX = row % 2 === 0 ? 7 : 15;
      const seamV = x === jointX;
      if (seamH || seamV) {
        return rgb(120, 92, 54);
      }
      const grain = (hash2(Math.floor(x / 3), y, 101) - 0.5) * 18;
      const rowTint = (row - 1.5) * 5;
      return rgb(168 + grain + rowTint, 134 + grain * 0.85 + rowTint, 84 + grain * 0.65 + rowTint);
    });

    // 10: Cobblestone
    drawTile(ctx, TILE.COBBLE, (x, y) => {
      const cellX = Math.floor(x / 4);
      const cellY = Math.floor(y / 4);
      const border = x % 4 === 0 || y % 4 === 0;
      const stoneShade = (hash2(cellX, cellY, 103) - 0.5) * 44;
      const micro = (hash2(x, y, 107) - 0.5) * 18;
      const mortar = border ? -32 : 0;
      const v = 122 + stoneShade + micro + mortar;
      return rgb(v, v, v + 2);
    });

    // 11: Bricks
    drawTile(ctx, TILE.BRICK, (x, y) => {
      const row = Math.floor(y / 4);
      const mortarH = y % 4 === 0;
      const offset = row % 2 === 0 ? 0 : 4;
      const mortarV = (x + offset) % 8 === 0;
      if (mortarH || mortarV) {
        const m = (hash2(x, y, 109) - 0.5) * 14;
        return rgb(202 + m, 198 + m, 190 + m);
      }
      const brickId = Math.floor((x + offset) / 8);
      const brickTint = (hash2(brickId, row, 113) - 0.5) * 28;
      const n = (hash2(x, y, 127) - 0.5) * 16;
      return rgb(164 + brickTint + n, 76 + brickTint * 0.5 + n * 0.6, 58 + brickTint * 0.4 + n * 0.5);
    });

    // 12: Glass (cutout center with crisp border & specular streaks)
    drawTile(ctx, TILE.GLASS, (x, y) => {
      const frame = x === 0 || x === 15 || y === 0 || y === 15;
      const innerFrame = x === 1 || x === 14 || y === 1 || y === 14;
      if (frame) return rgb(176, 214, 224, 1);
      if (innerFrame) return rgb(216, 240, 248, 1);
      const glint =
        (x + y === 6 && x >= 2 && x <= 4) ||
        (x + y === 7 && x >= 3 && x <= 4) ||
        (x + y === 23 && x >= 11 && x <= 13);
      if (glint) return rgb(238, 250, 255, 1);
      return rgb(0, 0, 0, 0);
    });

    // 13: Snow Top
    drawTile(ctx, TILE.SNOW_TOP, (x, y) => {
      const n = (hash2(x, y, 131) - 0.5) * 16;
      return rgb(238 + n, 244 + n, 250 + n * 0.5);
    });

    // 14: Snow Side
    drawTile(ctx, TILE.SNOW_SIDE, (x, y) => {
      const edge = 3 + Math.floor(hash2(x, 0, 137) * 4);
      if (y < edge) {
        const n = (hash2(x, y, 139) - 0.5) * 14;
        return rgb(236 + n, 243 + n, 250 + n * 0.5);
      }
      const n = (hash2(x, y, 23) - 0.5) * 30;
      return rgb(134 + n, 96 + n * 0.85, 67 + n * 0.7);
    });

    // 15: Bedrock
    drawTile(ctx, TILE.BEDROCK, (x, y) => {
      const n = hash2(x, y, 149);
      const dark = n < 0.35 ? 36 : n < 0.72 ? 62 : 94;
      const fine = (hash2(x, y, 151) - 0.5) * 16;
      const v = dark + fine;
      return rgb(v, v, v + 3);
    });

    return canvas;
  }

  function createTileDataURL(atlasCanvas, tileIndex) {
    const c = document.createElement("canvas");
    c.width = TILE_SIZE;
    c.height = TILE_SIZE;
    const ctx = c.getContext("2d");
    const sx = (tileIndex % ATLAS_TILES_PER_ROW) * TILE_SIZE;
    const sy = Math.floor(tileIndex / ATLAS_TILES_PER_ROW) * TILE_SIZE;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(atlasCanvas, sx, sy, TILE_SIZE, TILE_SIZE, 0, 0, TILE_SIZE, TILE_SIZE);
    return c.toDataURL();
  }

  MC.BLOCK = BLOCK;
  MC.TILE = TILE;
  MC.BLOCK_DEF = BLOCK_DEF;
  MC.HOTBAR_BLOCKS = HOTBAR_BLOCKS;
  MC.ATLAS_TILES_PER_ROW = ATLAS_TILES_PER_ROW;
  MC.TILE_SIZE = TILE_SIZE;
  MC.createTextureAtlas = createTextureAtlas;
  MC.createTileDataURL = createTileDataURL;
})(window);
