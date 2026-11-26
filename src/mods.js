(function (global) {
  "use strict";

  const MC = (global.MC = global.MC || {});

  const STORAGE_KEY = "minecraft_ybeta_mods_v1";

  const SKY_THEMES = {
    day: {
      name: "Sunny Day",
      sky: [0.55, 0.78, 0.98],
      sun: [1.0, 0.97, 0.8, 1.0],
      cloud: [1.0, 1.0, 1.0, 0.72],
      ambient: 1.0,
    },
    sunset: {
      name: "Golden Sunset",
      sky: [0.88, 0.48, 0.34],
      sun: [1.0, 0.72, 0.32, 1.0],
      cloud: [1.0, 0.82, 0.7, 0.7],
      ambient: 0.86,
    },
    night: {
      name: "Starry Night",
      sky: [0.06, 0.09, 0.2],
      sun: [0.88, 0.93, 1.0, 1.0], // Moon!
      cloud: [0.22, 0.26, 0.38, 0.55],
      ambient: 0.52,
    },
  };

  class ModManager {
    constructor() {
      this.state = {
        spawnEggs: true,
        tntMod: true,
        magicGadgets: true,
        lowGravity: false,
        superSpeed: false,
        superJump: false,
        instantMine: false,
        godMode: false,
        skyTheme: "day",
      };
      this.load();

      // Dynamic world effects created by mods
      this.primedTnts = []; // { x, y, z, fuse }
      this.lightnings = []; // { x, y, z, timer }
      this.skyFlashTimer = 0;
    }

    load() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          Object.assign(this.state, parsed);
        }
      } catch (e) {
        // Ignore storage restrictions on file://
      }
    }

    save() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
      } catch (e) {
        // Ignore storage restrictions
      }
    }

    toggle(key) {
      if (typeof this.state[key] === "boolean") {
        this.state[key] = !this.state[key];
        this.save();
      }
      return this.state[key];
    }

    setSkyTheme(theme) {
      if (SKY_THEMES[theme]) {
        this.state.skyTheme = theme;
        this.save();
      }
    }

    getSkyTheme() {
      return SKY_THEMES[this.state.skyTheme] || SKY_THEMES.day;
    }

    getActiveCount() {
      let count = 0;
      const keys = [
        "spawnEggs",
        "tntMod",
        "magicGadgets",
        "lowGravity",
        "superSpeed",
        "superJump",
        "instantMine",
        "godMode",
      ];
      for (let i = 0; i < keys.length; i++) {
        if (this.state[keys[i]]) count++;
      }
      if (this.state.skyTheme !== "day") count++;
      return count;
    }

    resetEffects() {
      this.primedTnts = [];
      this.lightnings = [];
      this.skyFlashTimer = 0;
    }

    igniteTnt(world, bx, by, bz) {
      if (!this.state.tntMod) return false;
      world.setBlock(bx, by, bz, MC.BLOCK.AIR, true, 0);
      this.primedTnts.push({ x: bx, y: by, z: bz, fuse: 2.0 });
      return true;
    }

    spawnLightning(x, y, z, entityManager, player) {
      this.lightnings.push({ x, y, z, timer: 0.45 });
      this.skyFlashTimer = 0.2;

      if (entityManager) {
        for (let i = 0; i < entityManager.entities.length; i++) {
          const e = entityManager.entities[i];
          if (e.dead) continue;
          const dist = Math.hypot(e.x - x, e.z - z);
          if (dist < 4.5 && Math.abs(e.y - y) < 5) {
            const dx = (e.x - x) / (dist || 1);
            const dz = (e.z - z) / (dist || 1);
            e.takeDamage(14, dx * 1.4, dz * 1.4);
          }
        }
      }

      if (player) {
        const pDist = Math.hypot(player.x - x, player.z - z);
        if (pDist < 2.2 && !this.state.godMode) {
          player.damage(3, "Lightning");
        }
      }
    }

    explode(world, cx, cy, cz, radius, entityManager, player) {
      const r = radius || 3.4;
      const rCeil = Math.ceil(r);
      for (let dy = -rCeil; dy <= rCeil; dy++) {
        for (let dz = -rCeil; dz <= rCeil; dz++) {
          for (let dx = -rCeil; dx <= rCeil; dx++) {
            const dist = Math.hypot(dx, dy, dz);
            if (dist > r) continue;
            const bx = cx + dx;
            const by = cy + dy;
            const bz = cz + dz;
            if (!world.inBounds(bx, by, bz)) continue;
            const b = world.getBlock(bx, by, bz);
            if (b === MC.BLOCK.AIR || b === MC.BLOCK.BEDROCK) continue;

            // Chain-react adjacent TNT!
            if (b === MC.BLOCK.TNT) {
              world.setBlock(bx, by, bz, MC.BLOCK.AIR, true, 0);
              this.primedTnts.push({ x: bx, y: by, z: bz, fuse: 0.35 + Math.random() * 0.35 });
              continue;
            }
            if (b === MC.BLOCK.CHEST) {
              world.removeChest(bx, by, bz);
            }
            world.setBlock(bx, by, bz, MC.BLOCK.AIR, true, 0);
          }
        }
      }

      this.skyFlashTimer = 0.14;

      // Blast knockback & damage to nearby entities
      if (entityManager) {
        for (let i = 0; i < entityManager.entities.length; i++) {
          const e = entityManager.entities[i];
          if (e.dead) continue;
          const dist = Math.hypot(e.x - (cx + 0.5), e.y - cy, e.z - (cz + 0.5));
          if (dist < r + 2.5) {
            const dx = (e.x - (cx + 0.5)) / (dist || 1);
            const dz = (e.z - (cz + 0.5)) / (dist || 1);
            const dmg = Math.max(2, Math.round((1 - dist / (r + 2.5)) * 18));
            e.takeDamage(dmg, dx * 2.0, dz * 2.0);
          }
        }
      }

      // Blast knockback to player
      if (player) {
        const pDist = Math.hypot(player.x - (cx + 0.5), player.y - cy, player.z - (cz + 0.5));
        if (pDist < r + 2.5) {
          const dx = (player.x - (cx + 0.5)) / (pDist || 1);
          const dz = (player.z - (cz + 0.5)) / (pDist || 1);
          const dmg = Math.max(1, Math.round((1 - pDist / (r + 2.5)) * 10));
          player.damage(dmg, "TNT Explosion", dx * 1.8, dz * 1.8);
        }
      }
    }

    update(dt, world, entityManager, player) {
      const clampedDt = Math.min(dt, 0.05);
      if (this.skyFlashTimer > 0) {
        this.skyFlashTimer = Math.max(0, this.skyFlashTimer - clampedDt);
      }

      for (let i = this.primedTnts.length - 1; i >= 0; i--) {
        const t = this.primedTnts[i];
        t.fuse -= clampedDt;
        if (t.fuse <= 0) {
          this.primedTnts.splice(i, 1);
          this.explode(world, t.x, t.y, t.z, 3.4, entityManager, player);
        }
      }

      for (let i = this.lightnings.length - 1; i >= 0; i--) {
        this.lightnings[i].timer -= clampedDt;
        if (this.lightnings[i].timer <= 0) {
          this.lightnings.splice(i, 1);
        }
      }
    }

    giveKit(inventory, kitName) {
      if (kitName === "spawnEggs") {
        inventory.addItem(MC.ITEM.EGG_VILLAGER, 4);
        inventory.addItem(MC.ITEM.EGG_SHEEP, 4);
        inventory.addItem(MC.ITEM.EGG_ZOMBIE, 4);
        inventory.addItem(MC.ITEM.EGG_GOLEM, 2);
        return "Added Spawn Eggs (Villager, Sheep, Zombie, Iron Golem)!";
      }
      if (kitName === "tntMod") {
        inventory.addItem(MC.BLOCK.TNT, 16);
        return "Added 16× TNT to your inventory! Right-click placed TNT to ignite.";
      }
      if (kitName === "magicGadgets") {
        inventory.addItem(MC.ITEM.ENDER_PEARL, 8);
        inventory.addItem(MC.ITEM.LIGHTNING_WAND, 1);
        inventory.addItem(MC.BLOCK.SLIME, 16);
        return "Added Ender Pearls, Lightning Wand & Slime Blocks!";
      }
      return "";
    }
  }

  MC.SKY_THEMES = SKY_THEMES;
  MC.ModManager = ModManager;
})(window);
