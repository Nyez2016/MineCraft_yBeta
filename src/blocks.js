(function (global) {
  "use strict";

  const MC = (global.MC = global.MC || {});

  // Block IDs (0..63 fit in Uint8Array chunk storage)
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
    CHEST: 14,
    CRAFTING_TABLE: 15,
    PATH: 16,
    WHEAT: 17,
    TORCH: 18,
    COAL_ORE: 19,
    IRON_ORE: 20,
    FARMLAND: 21,
    TNT: 22,
    SLIME: 23,
  };

  // Non-block Item IDs (100+)
  const ITEM = {
    STICK: 101,
    APPLE: 102,
    BREAD: 103,
    WHEAT_ITEM: 104,
    COAL: 105,
    IRON_INGOT: 106,
    DIAMOND: 107,
    BUCKET: 108,
    WATER_BUCKET: 109,
    WOOD_PICKAXE: 110,
    STONE_PICKAXE: 111,
    WOOD_SWORD: 112,
    IRON_SWORD: 113,
    EMERALD: 114,
    // Mod Items!
    EGG_VILLAGER: 120,
    EGG_SHEEP: 121,
    EGG_ZOMBIE: 122,
    EGG_GOLEM: 123,
    ENDER_PEARL: 124,
    LIGHTNING_WAND: 125,
  };

  // Atlas tile indices (16x16 grid of 16x16px tiles = 256x256px)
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
    CHEST_TOP: 16,
    CHEST_SIDE: 17,
    CHEST_FRONT: 18,
    CRAFT_TOP: 19,
    CRAFT_SIDE: 20,
    PATH_TOP: 21,
    PATH_SIDE: 22,
    WHEAT: 23,
    TORCH: 24,
    COAL_ORE: 25,
    IRON_ORE: 26,
    FARMLAND_TOP: 27,
    TNT_TOP: 28,
    TNT_SIDE: 29,
    SLIME: 30,
    // Item icons (row 2+)
    ICON_STICK: 32,
    ICON_APPLE: 33,
    ICON_BREAD: 34,
    ICON_WHEAT: 35,
    ICON_COAL: 36,
    ICON_IRON: 37,
    ICON_DIAMOND: 38,
    ICON_BUCKET: 39,
    ICON_WATER_BUCKET: 40,
    ICON_WOOD_PICK: 41,
    ICON_STONE_PICK: 42,
    ICON_WOOD_SWORD: 43,
    ICON_IRON_SWORD: 44,
    ICON_EMERALD: 45,
    ICON_EGG_VILLAGER: 48,
    ICON_EGG_SHEEP: 49,
    ICON_EGG_ZOMBIE: 50,
    ICON_EGG_GOLEM: 51,
    ICON_ENDER_PEARL: 52,
    ICON_LIGHTNING_WAND: 53,
  };

  const BLOCK_DEF = {
    [BLOCK.AIR]: {
      id: BLOCK.AIR,
      name: "Air",
      solid: false,
      transparent: true,
      occludes: false,
      hardness: 0,
    },
    [BLOCK.GRASS]: {
      id: BLOCK.GRASS,
      name: "Grass Block",
      solid: true,
      transparent: false,
      occludes: true,
      hardness: 0.45,
      dropId: BLOCK.DIRT,
      faces: [TILE.GRASS_TOP, TILE.DIRT, TILE.GRASS_SIDE],
      iconTile: TILE.GRASS_SIDE,
    },
    [BLOCK.DIRT]: {
      id: BLOCK.DIRT,
      name: "Dirt",
      solid: true,
      transparent: false,
      occludes: true,
      hardness: 0.4,
      faces: [TILE.DIRT, TILE.DIRT, TILE.DIRT],
      iconTile: TILE.DIRT,
    },
    [BLOCK.STONE]: {
      id: BLOCK.STONE,
      name: "Stone",
      solid: true,
      transparent: false,
      occludes: true,
      hardness: 1.5,
      preferredTool: "pickaxe",
      dropId: BLOCK.COBBLESTONE,
      faces: [TILE.STONE, TILE.STONE, TILE.STONE],
      iconTile: TILE.STONE,
    },
    [BLOCK.SAND]: {
      id: BLOCK.SAND,
      name: "Sand",
      solid: true,
      transparent: false,
      occludes: true,
      hardness: 0.4,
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
      hardness: 0,
      faces: [TILE.WATER, TILE.WATER, TILE.WATER],
      iconTile: TILE.WATER,
    },
    [BLOCK.OAK_LOG]: {
      id: BLOCK.OAK_LOG,
      name: "Oak Log",
      solid: true,
      transparent: false,
      occludes: true,
      hardness: 1.1,
      faces: [TILE.LOG_TOP, TILE.LOG_TOP, TILE.LOG_SIDE],
      iconTile: TILE.LOG_SIDE,
    },
    [BLOCK.OAK_LEAVES]: {
      id: BLOCK.OAK_LEAVES,
      name: "Oak Leaves",
      solid: true,
      transparent: false,
      occludes: true,
      hardness: 0.25,
      faces: [TILE.LEAVES, TILE.LEAVES, TILE.LEAVES],
      iconTile: TILE.LEAVES,
    },
    [BLOCK.OAK_PLANKS]: {
      id: BLOCK.OAK_PLANKS,
      name: "Oak Planks",
      solid: true,
      transparent: false,
      occludes: true,
      hardness: 0.9,
      faces: [TILE.PLANKS, TILE.PLANKS, TILE.PLANKS],
      iconTile: TILE.PLANKS,
    },
    [BLOCK.COBBLESTONE]: {
      id: BLOCK.COBBLESTONE,
      name: "Cobblestone",
      solid: true,
      transparent: false,
      occludes: true,
      hardness: 1.6,
      preferredTool: "pickaxe",
      faces: [TILE.COBBLE, TILE.COBBLE, TILE.COBBLE],
      iconTile: TILE.COBBLE,
    },
    [BLOCK.BRICK]: {
      id: BLOCK.BRICK,
      name: "Bricks",
      solid: true,
      transparent: false,
      occludes: true,
      hardness: 1.6,
      preferredTool: "pickaxe",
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
      hardness: 0.3,
      faces: [TILE.GLASS, TILE.GLASS, TILE.GLASS],
      iconTile: TILE.GLASS,
    },
    [BLOCK.SNOW_GRASS]: {
      id: BLOCK.SNOW_GRASS,
      name: "Snow Block",
      solid: true,
      transparent: false,
      occludes: true,
      hardness: 0.45,
      dropId: BLOCK.DIRT,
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
      hardness: Infinity,
      faces: [TILE.BEDROCK, TILE.BEDROCK, TILE.BEDROCK],
      iconTile: TILE.BEDROCK,
    },
    [BLOCK.CHEST]: {
      id: BLOCK.CHEST,
      name: "Chest",
      solid: true,
      transparent: false,
      occludes: true,
      interactive: "chest",
      hardness: 1.0,
      faces: [TILE.CHEST_TOP, TILE.CHEST_TOP, TILE.CHEST_FRONT, TILE.CHEST_SIDE, TILE.CHEST_SIDE, TILE.CHEST_SIDE],
      iconTile: TILE.CHEST_FRONT,
    },
    [BLOCK.CRAFTING_TABLE]: {
      id: BLOCK.CRAFTING_TABLE,
      name: "Crafting Table",
      solid: true,
      transparent: false,
      occludes: true,
      interactive: "craft",
      hardness: 1.0,
      faces: [TILE.CRAFT_TOP, TILE.PLANKS, TILE.CRAFT_SIDE],
      iconTile: TILE.CRAFT_TOP,
    },
    [BLOCK.PATH]: {
      id: BLOCK.PATH,
      name: "Village Path",
      solid: true,
      transparent: false,
      occludes: true,
      hardness: 0.45,
      dropId: BLOCK.DIRT,
      faces: [TILE.PATH_TOP, TILE.DIRT, TILE.PATH_SIDE],
      iconTile: TILE.PATH_TOP,
    },
    [BLOCK.WHEAT]: {
      id: BLOCK.WHEAT,
      name: "Wheat Crop",
      solid: false,
      targetable: true,
      transparent: true,
      cutout: true,
      plant: true,
      occludes: false,
      hardness: 0.15,
      dropId: ITEM.WHEAT_ITEM,
      faces: [TILE.WHEAT, TILE.WHEAT, TILE.WHEAT],
      iconTile: TILE.WHEAT,
    },
    [BLOCK.TORCH]: {
      id: BLOCK.TORCH,
      name: "Torch",
      solid: false,
      targetable: true,
      transparent: true,
      cutout: true,
      torch: true,
      occludes: false,
      hardness: 0.1,
      faces: [TILE.TORCH, TILE.TORCH, TILE.TORCH],
      iconTile: TILE.TORCH,
    },
    [BLOCK.COAL_ORE]: {
      id: BLOCK.COAL_ORE,
      name: "Coal Ore",
      solid: true,
      transparent: false,
      occludes: true,
      hardness: 1.8,
      preferredTool: "pickaxe",
      dropId: ITEM.COAL,
      faces: [TILE.COAL_ORE, TILE.COAL_ORE, TILE.COAL_ORE],
      iconTile: TILE.COAL_ORE,
    },
    [BLOCK.IRON_ORE]: {
      id: BLOCK.IRON_ORE,
      name: "Iron Ore",
      solid: true,
      transparent: false,
      occludes: true,
      hardness: 2.1,
      preferredTool: "pickaxe",
      dropId: ITEM.IRON_INGOT,
      faces: [TILE.IRON_ORE, TILE.IRON_ORE, TILE.IRON_ORE],
      iconTile: TILE.IRON_ORE,
    },
    [BLOCK.FARMLAND]: {
      id: BLOCK.FARMLAND,
      name: "Farmland",
      solid: true,
      transparent: false,
      occludes: true,
      hardness: 0.45,
      dropId: BLOCK.DIRT,
      faces: [TILE.FARMLAND_TOP, TILE.DIRT, TILE.DIRT],
      iconTile: TILE.FARMLAND_TOP,
    },
    [BLOCK.TNT]: {
      id: BLOCK.TNT,
      name: "TNT",
      solid: true,
      transparent: false,
      occludes: true,
      interactive: "tnt",
      hardness: 0.35,
      faces: [TILE.TNT_TOP, TILE.TNT_TOP, TILE.TNT_SIDE],
      iconTile: TILE.TNT_SIDE,
    },
    [BLOCK.SLIME]: {
      id: BLOCK.SLIME,
      name: "Slime Block",
      solid: true,
      transparent: false,
      occludes: true,
      bouncy: true,
      hardness: 0.25,
      faces: [TILE.SLIME, TILE.SLIME, TILE.SLIME],
      iconTile: TILE.SLIME,
    },
  };

  // Unified Item Definitions
  const ITEM_DEF = {};
  for (const key in BLOCK_DEF) {
    const def = BLOCK_DEF[key];
    if (def.id === BLOCK.AIR || def.id === BLOCK.WATER) continue;
    ITEM_DEF[def.id] = {
      id: def.id,
      name: def.name,
      isBlock: true,
      blockId: def.id,
      maxStack: 64,
      iconTile: def.iconTile,
    };
  }

  Object.assign(ITEM_DEF, {
    [ITEM.STICK]: { id: ITEM.STICK, name: "Stick", maxStack: 64, iconTile: TILE.ICON_STICK },
    [ITEM.APPLE]: {
      id: ITEM.APPLE,
      name: "Apple",
      maxStack: 64,
      food: { hunger: 4, health: 2 },
      iconTile: TILE.ICON_APPLE,
    },
    [ITEM.BREAD]: {
      id: ITEM.BREAD,
      name: "Bread",
      maxStack: 64,
      food: { hunger: 6, health: 4 },
      iconTile: TILE.ICON_BREAD,
    },
    [ITEM.WHEAT_ITEM]: { id: ITEM.WHEAT_ITEM, name: "Wheat", maxStack: 64, iconTile: TILE.ICON_WHEAT },
    [ITEM.COAL]: { id: ITEM.COAL, name: "Coal", maxStack: 64, iconTile: TILE.ICON_COAL },
    [ITEM.IRON_INGOT]: { id: ITEM.IRON_INGOT, name: "Iron Ingot", maxStack: 64, iconTile: TILE.ICON_IRON },
    [ITEM.DIAMOND]: { id: ITEM.DIAMOND, name: "Diamond", maxStack: 64, iconTile: TILE.ICON_DIAMOND },
    [ITEM.EMERALD]: { id: ITEM.EMERALD, name: "Emerald", maxStack: 64, iconTile: TILE.ICON_EMERALD },
    [ITEM.BUCKET]: {
      id: ITEM.BUCKET,
      name: "Empty Bucket",
      maxStack: 1,
      toolType: "bucket",
      iconTile: TILE.ICON_BUCKET,
    },
    [ITEM.WATER_BUCKET]: {
      id: ITEM.WATER_BUCKET,
      name: "Water Bucket",
      maxStack: 1,
      toolType: "water_bucket",
      iconTile: TILE.ICON_WATER_BUCKET,
    },
    [ITEM.WOOD_PICKAXE]: {
      id: ITEM.WOOD_PICKAXE,
      name: "Wood Pickaxe",
      maxStack: 1,
      toolType: "pickaxe",
      miningSpeed: 2.6,
      damage: 3,
      iconTile: TILE.ICON_WOOD_PICK,
    },
    [ITEM.STONE_PICKAXE]: {
      id: ITEM.STONE_PICKAXE,
      name: "Stone Pickaxe",
      maxStack: 1,
      toolType: "pickaxe",
      miningSpeed: 4.2,
      damage: 4,
      iconTile: TILE.ICON_STONE_PICK,
    },
    [ITEM.WOOD_SWORD]: {
      id: ITEM.WOOD_SWORD,
      name: "Wood Sword",
      maxStack: 1,
      toolType: "sword",
      damage: 5,
      iconTile: TILE.ICON_WOOD_SWORD,
    },
    [ITEM.IRON_SWORD]: {
      id: ITEM.IRON_SWORD,
      name: "Iron Sword",
      maxStack: 1,
      toolType: "sword",
      damage: 8,
      iconTile: TILE.ICON_IRON_SWORD,
    },
    // --- Mod Items ---
    [ITEM.EGG_VILLAGER]: {
      id: ITEM.EGG_VILLAGER,
      name: "Spawn Villager",
      maxStack: 64,
      spawnMob: "villager",
      modKey: "spawnEggs",
      iconTile: TILE.ICON_EGG_VILLAGER,
    },
    [ITEM.EGG_SHEEP]: {
      id: ITEM.EGG_SHEEP,
      name: "Spawn Sheep",
      maxStack: 64,
      spawnMob: "sheep",
      modKey: "spawnEggs",
      iconTile: TILE.ICON_EGG_SHEEP,
    },
    [ITEM.EGG_ZOMBIE]: {
      id: ITEM.EGG_ZOMBIE,
      name: "Spawn Zombie",
      maxStack: 64,
      spawnMob: "zombie",
      modKey: "spawnEggs",
      iconTile: TILE.ICON_EGG_ZOMBIE,
    },
    [ITEM.EGG_GOLEM]: {
      id: ITEM.EGG_GOLEM,
      name: "Spawn Iron Golem",
      maxStack: 64,
      spawnMob: "golem",
      modKey: "spawnEggs",
      iconTile: TILE.ICON_EGG_GOLEM,
    },
    [ITEM.ENDER_PEARL]: {
      id: ITEM.ENDER_PEARL,
      name: "Teleport Pearl",
      maxStack: 16,
      toolType: "ender_pearl",
      modKey: "magicGadgets",
      iconTile: TILE.ICON_ENDER_PEARL,
    },
    [ITEM.LIGHTNING_WAND]: {
      id: ITEM.LIGHTNING_WAND,
      name: "Lightning Wand",
      maxStack: 1,
      toolType: "lightning_wand",
      damage: 6,
      modKey: "magicGadgets",
      iconTile: TILE.ICON_LIGHTNING_WAND,
    },
  });

  const BASE_CREATIVE_CATALOG = [
    BLOCK.GRASS,
    BLOCK.DIRT,
    BLOCK.STONE,
    BLOCK.COBBLESTONE,
    BLOCK.OAK_PLANKS,
    BLOCK.OAK_LOG,
    BLOCK.OAK_LEAVES,
    BLOCK.SAND,
    BLOCK.BRICK,
    BLOCK.GLASS,
    BLOCK.CHEST,
    BLOCK.CRAFTING_TABLE,
    BLOCK.TORCH,
    BLOCK.PATH,
    BLOCK.SNOW_GRASS,
    ITEM.WATER_BUCKET,
    ITEM.BUCKET,
    ITEM.STONE_PICKAXE,
    ITEM.IRON_SWORD,
    ITEM.BREAD,
    ITEM.APPLE,
    ITEM.EMERALD,
  ];

  function getCreativeCatalog(mods) {
    const list = BASE_CREATIVE_CATALOG.slice();
    if (!mods || mods.state.spawnEggs) {
      list.push(ITEM.EGG_VILLAGER, ITEM.EGG_SHEEP, ITEM.EGG_ZOMBIE, ITEM.EGG_GOLEM);
    }
    if (!mods || mods.state.tntMod) {
      list.push(BLOCK.TNT);
    }
    if (!mods || mods.state.magicGadgets) {
      list.push(ITEM.ENDER_PEARL, ITEM.LIGHTNING_WAND, BLOCK.SLIME);
    }
    return list;
  }

  const RECIPES = [
    { name: "Oak Planks", output: { id: BLOCK.OAK_PLANKS, count: 4 }, ingredients: [{ id: BLOCK.OAK_LOG, count: 1 }] },
    { name: "Sticks", output: { id: ITEM.STICK, count: 4 }, ingredients: [{ id: BLOCK.OAK_PLANKS, count: 2 }] },
    { name: "Crafting Table", output: { id: BLOCK.CRAFTING_TABLE, count: 1 }, ingredients: [{ id: BLOCK.OAK_PLANKS, count: 4 }] },
    { name: "Chest", output: { id: BLOCK.CHEST, count: 1 }, ingredients: [{ id: BLOCK.OAK_PLANKS, count: 8 }] },
    {
      name: "Torches",
      output: { id: BLOCK.TORCH, count: 4 },
      ingredients: [{ id: ITEM.COAL, count: 1 }, { id: ITEM.STICK, count: 1 }],
    },
    {
      name: "Wood Pickaxe",
      output: { id: ITEM.WOOD_PICKAXE, count: 1 },
      ingredients: [{ id: BLOCK.OAK_PLANKS, count: 3 }, { id: ITEM.STICK, count: 2 }],
    },
    {
      name: "Stone Pickaxe",
      output: { id: ITEM.STONE_PICKAXE, count: 1 },
      ingredients: [{ id: BLOCK.COBBLESTONE, count: 3 }, { id: ITEM.STICK, count: 2 }],
    },
    {
      name: "Wood Sword",
      output: { id: ITEM.WOOD_SWORD, count: 1 },
      ingredients: [{ id: BLOCK.OAK_PLANKS, count: 2 }, { id: ITEM.STICK, count: 1 }],
    },
    {
      name: "Iron Sword",
      output: { id: ITEM.IRON_SWORD, count: 1 },
      ingredients: [{ id: ITEM.IRON_INGOT, count: 2 }, { id: ITEM.STICK, count: 1 }],
    },
    { name: "Bread", output: { id: ITEM.BREAD, count: 1 }, ingredients: [{ id: ITEM.WHEAT_ITEM, count: 3 }] },
    { name: "Empty Bucket", output: { id: ITEM.BUCKET, count: 1 }, ingredients: [{ id: ITEM.IRON_INGOT, count: 3 }] },
    { name: "Glass", output: { id: BLOCK.GLASS, count: 4 }, ingredients: [{ id: BLOCK.SAND, count: 4 }] },
    { name: "Bricks", output: { id: BLOCK.BRICK, count: 4 }, ingredients: [{ id: BLOCK.COBBLESTONE, count: 4 }] },
    {
      name: "TNT (Mod)",
      modKey: "tntMod",
      output: { id: BLOCK.TNT, count: 2 },
      ingredients: [{ id: BLOCK.SAND, count: 4 }, { id: ITEM.COAL, count: 2 }],
    },
    {
      name: "Slime Block (Mod)",
      modKey: "magicGadgets",
      output: { id: BLOCK.SLIME, count: 2 },
      ingredients: [{ id: BLOCK.OAK_LEAVES, count: 4 }, { id: ITEM.EMERALD, count: 1 }],
    },
    {
      name: "Teleport Pearl (Mod)",
      modKey: "magicGadgets",
      output: { id: ITEM.ENDER_PEARL, count: 2 },
      ingredients: [{ id: ITEM.EMERALD, count: 1 }, { id: ITEM.DIAMOND, count: 1 }],
    },
    {
      name: "Lightning Wand (Mod)",
      modKey: "magicGadgets",
      output: { id: ITEM.LIGHTNING_WAND, count: 1 },
      ingredients: [{ id: ITEM.DIAMOND, count: 1 }, { id: ITEM.STICK, count: 2 }],
    },
  ];

  // Deterministic pixel PRNG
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

  function drawSprite(ctx, tileIndex, rows, palette) {
    drawTile(ctx, tileIndex, (x, y) => {
      const ch = rows[y] ? rows[y][x] : ".";
      return palette[ch] || null;
    });
  }

  const EGG_PATTERN = [
    "................",
    "......oooo......",
    ".....oBBBBoo....",
    "....oBssBBBo....",
    "...oBBssBBBBo...",
    "...oBBBBBBsso...",
    "..oBBBBBBBsBBo..",
    "..oBsBBBBBBBBo..",
    "..oBssBBBBBBBo..",
    "..oBBBBsBBBBBo..",
    "..oBBBBssBBBBo..",
    "...oBBBBBBBBo...",
    "...oBBsBBBBBo...",
    "....oBBBBBBoo...",
    ".....oooooo.....",
    "................",
  ];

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
        const v = (hash2(x, y, 37) - 0.5) * 28;
        return rgb(88 + v, 156 + v, 54 + v * 0.6);
      }
      if (y === edge && hash2(x, y, 41) > 0.45) return rgb(76, 134, 46);
      const v = (hash2(x, y, 23) - 0.5) * 30;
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
      const wave = Math.sin((x + y * 0.7) * 0.75) * 12;
      const n = (hash2(x, y, 67) - 0.5) * 14;
      return rgb(44 + n, 126 + wave + n, 214 + wave * 0.6 + n, 0.78);
    });

    // 6: Oak Log Side
    drawTile(ctx, TILE.LOG_SIDE, (x, y) => {
      const barkRidge = (x % 3 === 0 ? -16 : 6) + (hash2(x, Math.floor(y / 2), 71) - 0.5) * 26;
      const v = barkRidge + (hash2(x, y, 73) - 0.5) * 14;
      return rgb(104 + v, 81 + v * 0.82, 52 + v * 0.65);
    });

    // 7: Oak Log Top
    drawTile(ctx, TILE.LOG_TOP, (x, y) => {
      const dist = Math.hypot(x - 7.5, y - 7.5);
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
      if (n < 0.22) return rgb(34, 78, 28);
      const bright = n > 0.78 ? 22 : 0;
      const v = (hash2(x, y, 97) - 0.5) * 24 + bright;
      return rgb(58 + v * 0.8, 128 + v, 44 + v * 0.7);
    });

    // 9: Oak Planks
    drawTile(ctx, TILE.PLANKS, (x, y) => {
      const row = Math.floor(y / 4);
      const jointX = row % 2 === 0 ? 7 : 15;
      if (y % 4 === 0 || x === jointX) return rgb(120, 92, 54);
      const grain = (hash2(Math.floor(x / 3), y, 101) - 0.5) * 18;
      const rowTint = (row - 1.5) * 5;
      return rgb(168 + grain + rowTint, 134 + grain * 0.85 + rowTint, 84 + grain * 0.65 + rowTint);
    });

    // 10: Cobblestone
    drawTile(ctx, TILE.COBBLE, (x, y) => {
      const border = x % 4 === 0 || y % 4 === 0;
      const stoneShade = (hash2(Math.floor(x / 4), Math.floor(y / 4), 103) - 0.5) * 44;
      const v = 122 + stoneShade + (hash2(x, y, 107) - 0.5) * 18 + (border ? -32 : 0);
      return rgb(v, v, v + 2);
    });

    // 11: Bricks
    drawTile(ctx, TILE.BRICK, (x, y) => {
      const row = Math.floor(y / 4);
      const offset = row % 2 === 0 ? 0 : 4;
      if (y % 4 === 0 || (x + offset) % 8 === 0) {
        const m = (hash2(x, y, 109) - 0.5) * 14;
        return rgb(202 + m, 198 + m, 190 + m);
      }
      const brickTint = (hash2(Math.floor((x + offset) / 8), row, 113) - 0.5) * 28;
      const n = (hash2(x, y, 127) - 0.5) * 16;
      return rgb(164 + brickTint + n, 76 + brickTint * 0.5 + n * 0.6, 58 + brickTint * 0.4 + n * 0.5);
    });

    // 12: Glass
    drawTile(ctx, TILE.GLASS, (x, y) => {
      if (x === 0 || x === 15 || y === 0 || y === 15) return rgb(176, 214, 224, 1);
      if (x === 1 || x === 14 || y === 1 || y === 14) return rgb(216, 240, 248, 1);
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
      const v = dark + (hash2(x, y, 151) - 0.5) * 16;
      return rgb(v, v, v + 3);
    });

    // 16-18: Chest
    drawTile(ctx, TILE.CHEST_TOP, (x, y) => {
      if (x === 0 || x === 15 || y === 0 || y === 15) return rgb(64, 42, 18);
      if (x === 1 || x === 14 || y === 1 || y === 14) return rgb(110, 74, 34);
      const n = (hash2(x, y, 161) - 0.5) * 16;
      const plank = y % 4 === 0 ? -16 : 0;
      return rgb(164 + n + plank, 114 + n * 0.8 + plank, 52 + n * 0.5 + plank);
    });
    drawTile(ctx, TILE.CHEST_SIDE, (x, y) => {
      if (x === 0 || x === 15 || y === 0 || y === 15) return rgb(62, 40, 18);
      if (y === 5) return rgb(52, 34, 15);
      if (x === 1 || x === 14 || y === 1 || y === 14) return rgb(104, 70, 32);
      const n = (hash2(x, y, 163) - 0.5) * 18;
      return rgb(158 + n, 108 + n * 0.8, 48 + n * 0.5);
    });
    drawTile(ctx, TILE.CHEST_FRONT, (x, y) => {
      if (x >= 6 && x <= 9 && y >= 4 && y <= 8) {
        if (x === 6 || x === 9 || y === 4 || y === 8) return rgb(96, 86, 62);
        return rgb(228, 206, 134);
      }
      if (x === 0 || x === 15 || y === 0 || y === 15) return rgb(62, 40, 18);
      if (y === 5) return rgb(46, 30, 14);
      if (x === 1 || x === 14 || y === 1 || y === 14) return rgb(104, 70, 32);
      const n = (hash2(x, y, 167) - 0.5) * 18;
      return rgb(162 + n, 112 + n * 0.8, 50 + n * 0.5);
    });

    // 19-20: Crafting Table
    drawTile(ctx, TILE.CRAFT_TOP, (x, y) => {
      if (x === 0 || x === 15 || y === 0 || y === 15) return rgb(86, 54, 28);
      if (x === 5 || x === 10 || y === 5 || y === 10) return rgb(72, 46, 24);
      const n = (hash2(x, y, 173) - 0.5) * 14;
      return rgb(166 + n, 114 + n * 0.8, 66 + n * 0.6);
    });
    drawTile(ctx, TILE.CRAFT_SIDE, (x, y) => {
      if (y < 3) return rgb(120, 74, 38);
      if ((x >= 3 && x <= 5 && y >= 5 && y <= 12) || (x >= 10 && x <= 12 && y >= 6 && y <= 11)) return rgb(76, 78, 86);
      if (y % 4 === 0) return rgb(110, 82, 48);
      const n = (hash2(x, y, 179) - 0.5) * 16;
      return rgb(164 + n, 128 + n * 0.85, 80 + n * 0.65);
    });

    // 21-22: Village Path
    drawTile(ctx, TILE.PATH_TOP, (x, y) => {
      const pebble = hash2(x, y, 191) > 0.85 ? -18 : 0;
      const v = (hash2(x, y, 181) - 0.5) * 26 + pebble;
      return rgb(190 + v, 164 + v * 0.9, 108 + v * 0.75);
    });
    drawTile(ctx, TILE.PATH_SIDE, (x, y) => {
      if (y < 3) {
        const v = (hash2(x, y, 181) - 0.5) * 20;
        return rgb(186 + v, 160 + v * 0.9, 104 + v * 0.75);
      }
      const v = (hash2(x, y, 23) - 0.5) * 30;
      return rgb(134 + v, 96 + v * 0.85, 67 + v * 0.7);
    });

    // 23-27: Wheat, Torch, Coal Ore, Iron Ore, Farmland
    drawTile(ctx, TILE.WHEAT, (x, y) => {
      const stalk = x === 2 || x === 5 || x === 8 || x === 11 || x === 14;
      const head = y >= 2 && y <= 7 && (x % 3 === 2 || (y >= 3 && y <= 6 && x % 3 === 1));
      if (head) {
        const v = (hash2(x, y, 193) - 0.5) * 24;
        return rgb(228 + v, 194 + v, 62 + v * 0.5, 1);
      }
      if (stalk && y >= 6) {
        const v = (hash2(x, y, 197) - 0.5) * 20;
        return rgb(156 + v, 158 + v, 48 + v * 0.5, 1);
      }
      return rgb(0, 0, 0, 0);
    });
    drawTile(ctx, TILE.TORCH, (x, y) => {
      if (x >= 6 && x <= 9 && y >= 2 && y <= 5) {
        if (x >= 7 && x <= 8 && y >= 3 && y <= 4) return rgb(255, 246, 170, 1);
        return rgb(255, 164, 34, 1);
      }
      if (x >= 7 && x <= 8 && y >= 6 && y <= 15) {
        const v = (hash2(x, y, 199) - 0.5) * 18;
        return rgb(136 + v, 98 + v * 0.8, 56 + v * 0.6, 1);
      }
      return rgb(0, 0, 0, 0);
    });
    drawTile(ctx, TILE.COAL_ORE, (x, y) => {
      const speck =
        (x >= 3 && x <= 5 && y >= 3 && y <= 5) ||
        (x >= 10 && x <= 12 && y >= 4 && y <= 6) ||
        (x >= 6 && x <= 9 && y >= 9 && y <= 12) ||
        (x >= 2 && x <= 4 && y >= 11 && y <= 13);
      if (speck && hash2(x, y, 211) > 0.25) return rgb(34, 34, 38);
      const v = (hash2(x, y, 47) - 0.5) * 26;
      return rgb(128 + v, 128 + v, 130 + v);
    });
    drawTile(ctx, TILE.IRON_ORE, (x, y) => {
      const speck =
        (x >= 3 && x <= 5 && y >= 4 && y <= 6) ||
        (x >= 9 && x <= 12 && y >= 3 && y <= 5) ||
        (x >= 5 && x <= 8 && y >= 10 && y <= 12) ||
        (x >= 11 && x <= 13 && y >= 10 && y <= 12);
      if (speck && hash2(x, y, 223) > 0.25) return rgb(216, 178, 146);
      const v = (hash2(x, y, 47) - 0.5) * 26;
      return rgb(128 + v, 128 + v, 130 + v);
    });
    drawTile(ctx, TILE.FARMLAND_TOP, (x, y) => {
      const furrow = y % 4 === 1 ? -22 : 0;
      const v = (hash2(x, y, 227) - 0.5) * 22 + furrow;
      return rgb(98 + v, 64 + v * 0.8, 38 + v * 0.6);
    });

    // 28: TNT Top
    drawTile(ctx, TILE.TNT_TOP, (x, y) => {
      if (x >= 7 && x <= 8 && y >= 7 && y <= 8) return rgb(36, 36, 36);
      const ring = x % 4 === 0 || y % 4 === 0 ? -24 : 0;
      const v = (hash2(x, y, 233) - 0.5) * 18 + ring;
      return rgb(206 + v, 60 + v * 0.4, 46 + v * 0.4);
    });

    // 29: TNT Side (classic red + white band + pixel "TNT")
    drawTile(ctx, TILE.TNT_SIDE, (x, y) => {
      if (y >= 5 && y <= 10) {
        // Pixel letters T N T
        const t1 = (y === 6 && x >= 1 && x <= 5) || (y >= 6 && y <= 9 && x === 3);
        const n1 =
          (y >= 6 && y <= 9 && (x === 7 || x === 10)) ||
          (y === 7 && x === 8) ||
          (y === 8 && x === 9);
        const t2 = (y === 6 && x >= 11 && x <= 14) || (y >= 6 && y <= 9 && x === 12);
        if (t1 || n1 || t2) return rgb(24, 24, 24);
        return rgb(242, 242, 238);
      }
      const stripe = x % 4 === 0 ? -26 : 0;
      const v = (hash2(x, y, 239) - 0.5) * 18 + stripe;
      return rgb(214 + v, 46 + v * 0.4, 38 + v * 0.4);
    });

    // 30: Slime Block (vibrant bouncy green!)
    drawTile(ctx, TILE.SLIME, (x, y) => {
      const border = x === 0 || x === 15 || y === 0 || y === 15;
      const core = x >= 3 && x <= 12 && y >= 3 && y <= 12;
      const shine = (x === 4 && y === 4) || (x === 5 && y === 4) || (x === 4 && y === 5);
      if (shine) return rgb(214, 255, 198);
      const n = (hash2(x, y, 241) - 0.5) * 20;
      if (border) return rgb(86 + n, 178 + n, 72 + n);
      if (core) return rgb(118 + n, 224 + n, 92 + n);
      return rgb(138 + n, 236 + n, 114 + n);
    });

    // --- Item Sprites ---
    drawSprite(ctx, TILE.ICON_STICK, [
      "................","................","...........bb...","..........bBB...",
      ".........bBB....","........bBB.....",".......bBB......","......bBB.......",
      ".....bBB........","....bBB.........","...bBB..........","..bBB...........",
      "..bb............","................","................","................",
    ], { b: "#6e4b26", B: "#a4743c" });

    drawSprite(ctx, TILE.ICON_APPLE, [
      "................","........gg......",".......gS.......",".......S........",
      ".....rrrrrr.....","....rRRhRRrr....","...rRRhhRRRrr...","...rRRRRRRRRr...",
      "...rRRRRRRRRr...","...rRRRRRRRRr...","....rRRRRRRr....","....rRRRRRRr....",
      ".....rRRRRr.....","......rrrr......","................","................",
    ], { g: "#4da636", S: "#6e4b26", r: "#a61c1c", R: "#e03131", h: "#ff8585" });

    drawSprite(ctx, TILE.ICON_BREAD, [
      "................","................","................","......bbbb......",
      "....bbBBBBbb....","...bBBhBBhBBb...","..bBBBhBBhBBBb..","..bBBBBBBBBBBb..",
      "..bBBBBBBBBBBb..","..bddBBBBBBddb..","...bddddddddb...","....bbbbbbbb....",
      "................","................","................","................",
    ], { b: "#7a4a18", d: "#a86b28", B: "#d99e42", h: "#f0c878" });

    drawSprite(ctx, TILE.ICON_WHEAT, [
      "................","..........yy....",".........yYYy...","........yYYy....",
      ".......yYYy.....","......yYYy......",".....yYYy.......","....yYYy........",
      "....gGG.........","...gGG..........","..gGG...........","..gG............",
      "................","................","................","................",
    ], { y: "#b89624", Y: "#eed048", g: "#788424", G: "#a4b038" });

    drawSprite(ctx, TILE.ICON_COAL, [
      "................","................","................",".....cccccc.....",
      "....cCCddCCc....","...cCCCdCCCCc...","...cCCCCCCCCc...","...cCCdCCCCCc...",
      "....cCCCCCCc....","....cCCCCCc.....",".....ccccc......","................",
      "................","................","................","................",
    ], { c: "#16161a", C: "#2e2e36", d: "#4e4e58" });

    drawSprite(ctx, TILE.ICON_IRON, [
      "................","................","................","......gggggg....",
      "....ggHHHHHHg...","...gHHHHHHHHg...","..gHHHHgggggg...","..gHHHgggggg....",
      "..ggggggggg.....","...ggggggg......","................","................",
      "................","................","................","................",
    ], { g: "#8e929a", H: "#e2e6ee" });

    drawSprite(ctx, TILE.ICON_DIAMOND, [
      "................","................","......bbbb......","....bbDDDDbb....",
      "...bDDhhDDDDb...","..bDDhhhDDDDDb..","..bDDDDDDDDDDb..","..bDDDDDDDDDDb..",
      "...bDDDDDDDDb...","....bDDDDDDb....",".....bDDDDb.....","......bbbb......",
      "................","................","................","................",
    ], { b: "#1d9eb0", D: "#4ce8f4", h: "#c8fcff" });

    drawSprite(ctx, TILE.ICON_EMERALD, [
      "................","................","......gggg......",".....gEEEEg.....",
      "....gEhhEEEg....","...gEEhhEEEEg...","...gEEEEEEEEg...","...gEEEEEEEEg...",
      "...gEEEEEEEEg...","....gEEEEEEg....",".....gEEEEg.....","......gggg......",
      "................","................","................","................",
    ], { g: "#137a38", E: "#2ee068", h: "#a8ffbf" });

    drawSprite(ctx, TILE.ICON_BUCKET, [
      "................","................","................","...gggggggggg...",
      "..gHHHHHHHHHHg..","..gHddddddddHg..","..gHddddddddHg..","...gHHHHHHHHg...",
      "...gHHHHHHHHg...","....gHHHHHHg....","....gHHHHHHg....",".....gggggg.....",
      "................","................","................","................",
    ], { g: "#6a6e76", H: "#cfd4dc", d: "#4e525a" });

    drawSprite(ctx, TILE.ICON_WATER_BUCKET, [
      "................","................","................","...gggggggggg...",
      "..gHHwwwwwwHHg..","..gHwwWWWWwwHg..","..gHwwwwwwwwHg..","...gHHHHHHHHg...",
      "...gHHHHHHHHg...","....gHHHHHHg....","....gHHHHHHg....",".....gggggg.....",
      "................","................","................","................",
    ], { g: "#6a6e76", H: "#cfd4dc", w: "#2a7ee0", W: "#66b8ff" });

    drawSprite(ctx, TILE.ICON_WOOD_PICK, [
      "................",".....bbbbbbb....","....bBBBBBBBb...","....bb....bBBb..",
      "..........bBBb..",".........bBBb...","........bBb.....",".......bBb......",
      "......bBb.......",".....bBb........","....bBb.........","...bBb..........",
      "..bBb...........","..bb............","................","................",
    ], { b: "#6c4824", B: "#b28246" });

    drawSprite(ctx, TILE.ICON_STONE_PICK, [
      "................",".....sssssss....","....sSSSSSSSs...","....ss....sSSs..",
      "..........sSSs..",".........bSSs...","........bBb.....",".......bBb......",
      "......bBb.......",".....bBb........","....bBb.........","...bBb..........",
      "..bBb...........","..bb............","................","................",
    ], { s: "#565a62", S: "#9ea4ae", b: "#6c4824", B: "#a6763c" });

    drawSprite(ctx, TILE.ICON_WOOD_SWORD, [
      "................","............bb..","...........bBB..","..........bBB...",
      ".........bBB....","........bBB.....",".......bBB......","....bb.bB.......",
      ".....bBB........",".....bBBb.......","....bBb.bb......","...bBb..........",
      "..bBb...........","..bb............","................","................",
    ], { b: "#6c4824", B: "#b88a4c" });

    drawSprite(ctx, TILE.ICON_IRON_SWORD, [
      "................","............ss..","...........sSS..","..........sSS...",
      ".........sSS....","........sSS.....",".......sSS......","....gg.sS.......",
      ".....gGG........",".....bGGg.......","....bBb.gg......","...bBb..........",
      "..bBb...........","..bb............","................","................",
    ], { s: "#7a828e", S: "#e6ecf5", g: "#5a606a", G: "#9ca4b0", b: "#6c4824", B: "#a6763c" });

    // --- Spawn Eggs & Mod Gadget Icons ---
    drawSprite(ctx, TILE.ICON_EGG_VILLAGER, EGG_PATTERN, { o: "#3a2210", B: "#8c5b38", s: "#d9a77c" });
    drawSprite(ctx, TILE.ICON_EGG_SHEEP, EGG_PATTERN, { o: "#6e6258", B: "#f0ece4", s: "#ffb8c8" });
    drawSprite(ctx, TILE.ICON_EGG_ZOMBIE, EGG_PATTERN, { o: "#10322e", B: "#209c96", s: "#64b848" });
    drawSprite(ctx, TILE.ICON_EGG_GOLEM, EGG_PATTERN, { o: "#464a52", B: "#d6dbe2", s: "#4ca644" });

    drawSprite(ctx, TILE.ICON_ENDER_PEARL, [
      "................","................",".....pppppp.....","...ppPPPPPPpp...",
      "..pPPPhhPPPPPp..","..pPPhhhPPPPPp..",".pPPPPhPPPPPPp..",".pPPPPPPPPPPPp..",
      ".pPPPPPPPPPPPp..",".pPPPPPPPPPPPp..","..pPPPPPPPPPp...","..pPPPPPPPPPp...",
      "...ppPPPPPPpp...",".....pppppp.....","................","................",
    ], { p: "#1c0e36", P: "#7426c8", h: "#d89cff" });

    drawSprite(ctx, TILE.ICON_LIGHTNING_WAND, [
      "................","...........yy...","..........yYYy..",".........yYhhY..",
      "........yYYYYy..",".........yyYy...","........bB.y....",".......bBB......",
      "......bBB.......",".....bBB........","....bBB.........","...bBB..........",
      "..bBB...........","..bb............","................","................",
    ], { y: "#c8860a", Y: "#ffe036", h: "#ffffff", b: "#4c321a", B: "#966634" });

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
  MC.ITEM = ITEM;
  MC.TILE = TILE;
  MC.BLOCK_DEF = BLOCK_DEF;
  MC.ITEM_DEF = ITEM_DEF;
  MC.getCreativeCatalog = getCreativeCatalog;
  MC.RECIPES = RECIPES;
  MC.ATLAS_TILES_PER_ROW = ATLAS_TILES_PER_ROW;
  MC.TILE_SIZE = TILE_SIZE;
  MC.createTextureAtlas = createTextureAtlas;
  MC.createTileDataURL = createTileDataURL;
})(window);
