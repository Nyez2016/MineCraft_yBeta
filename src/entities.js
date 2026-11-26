(function (global) {
  "use strict";

  const MC = (global.MC = global.MC || {});

  const VILLAGER_PROFESSIONS = [
    {
      role: "Farmer",
      robeColor: [0.56, 0.38, 0.22],
      hatColor: [0.85, 0.72, 0.34],
      trades: [
        { costId: MC.ITEM.WHEAT_ITEM, costCount: 4, rewardId: MC.ITEM.EMERALD, rewardCount: 1 },
        { costId: MC.ITEM.EMERALD, costCount: 1, rewardId: MC.ITEM.BREAD, rewardCount: 4 },
        { costId: MC.ITEM.EMERALD, costCount: 1, rewardId: MC.ITEM.APPLE, rewardCount: 5 },
      ],
    },
    {
      role: "Blacksmith",
      robeColor: [0.28, 0.3, 0.36],
      hatColor: [0.46, 0.48, 0.54],
      trades: [
        { costId: MC.ITEM.COAL, costCount: 4, rewardId: MC.ITEM.EMERALD, rewardCount: 1 },
        { costId: MC.ITEM.EMERALD, costCount: 2, rewardId: MC.ITEM.IRON_SWORD, rewardCount: 1 },
        { costId: MC.ITEM.EMERALD, costCount: 2, rewardId: MC.ITEM.STONE_PICKAXE, rewardCount: 1 },
        { costId: MC.ITEM.EMERALD, costCount: 1, rewardId: MC.ITEM.WATER_BUCKET, rewardCount: 1 },
      ],
    },
    {
      role: "Builder",
      robeColor: [0.22, 0.44, 0.62],
      hatColor: [0.34, 0.56, 0.74],
      trades: [
        { costId: MC.BLOCK.COBBLESTONE, costCount: 16, rewardId: MC.ITEM.EMERALD, rewardCount: 1 },
        { costId: MC.ITEM.EMERALD, costCount: 1, rewardId: MC.BLOCK.BRICK, rewardCount: 16 },
        { costId: MC.ITEM.EMERALD, costCount: 1, rewardId: MC.BLOCK.GLASS, rewardCount: 16 },
        { costId: MC.ITEM.EMERALD, costCount: 1, rewardId: MC.BLOCK.TORCH, rewardCount: 16 },
      ],
    },
  ];

  const VILLAGER_NAMES = ["Alden", "Bram", "Clara", "Doran", "Elina", "Fletcher", "Greta"];

  class Entity {
    constructor(type, x, y, z, options) {
      const opts = options || {};
      this.id = Entity.nextId++;
      this.type = type; // "villager" | "sheep" | "zombie" | "golem"
      this.x = x;
      this.y = y;
      this.z = z;
      this.vx = 0;
      this.vy = 0;
      this.vz = 0;
      this.yaw = Math.random() * Math.PI * 2;

      this.halfWidth = type === "golem" ? 0.55 : type === "sheep" ? 0.42 : 0.32;
      this.height = type === "golem" ? 2.55 : type === "sheep" ? 1.15 : 1.85;
      this.maxHealth = type === "golem" ? 60 : type === "zombie" ? 16 : type === "villager" ? 20 : 10;
      this.health = this.maxHealth;
      this.dead = false;

      this.onGround = false;
      this.walkPhase = Math.random() * Math.PI * 2;
      this.aiTimer = 0.5 + Math.random() * 2.5;
      this.moveDirX = 0;
      this.moveDirZ = 0;
      this.hurtTimer = 0;
      this.attackCooldown = 0;

      this.homeX = opts.homeX !== undefined ? opts.homeX : x;
      this.homeZ = opts.homeZ !== undefined ? opts.homeZ : z;
      this.name = opts.name || type;
      this.profession = opts.profession || null;
      this.woolColor = opts.woolColor || [0.94, 0.94, 0.92];
    }

    collidesAt(world, x, y, z) {
      const minX = Math.floor(x - this.halfWidth);
      const maxX = Math.floor(x + this.halfWidth);
      const minY = Math.floor(y);
      const maxY = Math.floor(y + this.height - 0.01);
      const minZ = Math.floor(z - this.halfWidth);
      const maxZ = Math.floor(z + this.halfWidth);
      for (let by = minY; by <= maxY; by++) {
        for (let bz = minZ; bz <= maxZ; bz++) {
          for (let bx = minX; bx <= maxX; bx++) {
            if (world.isSolidAt(bx, by, bz)) return true;
          }
        }
      }
      return false;
    }

    takeDamage(amount, knockX, knockZ, launchY) {
      if (this.dead) return;
      this.health -= amount;
      this.hurtTimer = 0.25;
      const kbResist = this.type === "golem" ? 0.25 : 1.0;
      this.vx = knockX * 5.2 * kbResist;
      this.vz = knockZ * 5.2 * kbResist;
      this.vy = (launchY !== undefined ? launchY : 4.5) * kbResist;
      if (this.health <= 0) this.dead = true;
    }

    update(dt, world, player, allEntities) {
      const clampedDt = Math.min(dt, 0.05);
      if (this.hurtTimer > 0) this.hurtTimer = Math.max(0, this.hurtTimer - clampedDt);
      if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - clampedDt);

      const dxP = player.x - this.x;
      const dyP = player.y - this.y;
      const dzP = player.z - this.z;
      const distPlayer = Math.hypot(dxP, dzP);

      let targetSpeed = 0;
      let wishX = 0;
      let wishZ = 0;

      if (this.type === "golem") {
        // Iron Golem hunts nearby Zombies and launches them skyward!
        let targetZombie = null;
        let bestDist = 20;
        for (let i = 0; i < allEntities.length; i++) {
          const other = allEntities[i];
          if (other.dead || other.type !== "zombie") continue;
          const d = Math.hypot(other.x - this.x, other.z - this.z);
          if (d < bestDist) {
            bestDist = d;
            targetZombie = other;
          }
        }

        if (targetZombie) {
          const dx = targetZombie.x - this.x;
          const dz = targetZombie.z - this.z;
          const len = Math.hypot(dx, dz) || 1;
          wishX = dx / len;
          wishZ = dz / len;
          targetSpeed = 2.4;
          this.yaw = Math.atan2(wishX, -wishZ);

          if (len < 1.9 && Math.abs(targetZombie.y - this.y) < 2.2 && this.attackCooldown <= 0) {
            targetZombie.takeDamage(10, wishX * 1.4, wishZ * 1.4, 9.5);
            this.attackCooldown = 0.9;
          }
        } else {
          // Patrol peacefully
          this.aiTimer -= clampedDt;
          if (this.aiTimer <= 0) {
            this.aiTimer = 2.0 + Math.random() * 3.0;
            if (Math.random() < 0.35) {
              this.moveDirX = 0;
              this.moveDirZ = 0;
            } else {
              const a = Math.random() * Math.PI * 2;
              this.moveDirX = Math.sin(a);
              this.moveDirZ = -Math.cos(a);
            }
          }
          wishX = this.moveDirX;
          wishZ = this.moveDirZ;
          targetSpeed = 1.4;
          if (wishX !== 0 || wishZ !== 0) this.yaw = Math.atan2(wishX, -wishZ);
        }
      } else if (this.type === "zombie" && player.gameMode === "survival" && !player.isDead && distPlayer < 18) {
        const len = distPlayer || 1;
        wishX = dxP / len;
        wishZ = dzP / len;
        targetSpeed = 2.65;
        this.yaw = Math.atan2(wishX, -wishZ);

        if (distPlayer < 1.35 && Math.abs(dyP) < 1.6 && this.attackCooldown <= 0) {
          player.damage(3, "Zombie", wishX, wishZ);
          this.attackCooldown = 1.05;
        }
      } else {
        this.aiTimer -= clampedDt;
        if (this.aiTimer <= 0) {
          this.aiTimer = 1.5 + Math.random() * 3.5;
          const distHome = Math.hypot(this.homeX - this.x, this.homeZ - this.z);
          if (this.type === "villager" && distHome > 13) {
            const len = distHome || 1;
            this.moveDirX = (this.homeX - this.x) / len;
            this.moveDirZ = (this.homeZ - this.z) / len;
          } else if (Math.random() < 0.35) {
            this.moveDirX = 0;
            this.moveDirZ = 0;
          } else {
            const angle = Math.random() * Math.PI * 2;
            this.moveDirX = Math.sin(angle);
            this.moveDirZ = -Math.cos(angle);
          }
        }

        wishX = this.moveDirX;
        wishZ = this.moveDirZ;
        targetSpeed = this.type === "sheep" ? 1.35 : 1.7;

        if (this.type === "villager" && distPlayer < 4.5) {
          wishX = 0;
          wishZ = 0;
          this.yaw = Math.atan2(dxP, -dzP);
        } else if (wishX !== 0 || wishZ !== 0) {
          this.yaw = Math.atan2(wishX, -wishZ);
        }
      }

      const inWater = world.getBlock(this.x, this.y + 0.3, this.z) === MC.BLOCK.WATER;
      const flow = inWater ? world.getWaterFlowVector(this.x, this.y + 0.3, this.z) : [0, 0];

      const blend = Math.min(1, 6 * clampedDt);
      this.vx += (wishX * targetSpeed + flow[0] * 1.6 - this.vx) * blend;
      this.vz += (wishZ * targetSpeed + flow[1] * 1.6 - this.vz) * blend;

      if (inWater) {
        this.vy = Math.min(this.vy + 11 * clampedDt, 2.8);
      } else {
        this.vy -= 24 * clampedDt;
        if (this.vy < -28) this.vy = -28;
      }

      let blockedHoriz = false;
      const nextX = this.x + this.vx * clampedDt;
      if (nextX > 1 && nextX < world.sizeX - 1 && !this.collidesAt(world, nextX, this.y, this.z)) {
        this.x = nextX;
      } else {
        blockedHoriz = true;
        this.vx = 0;
      }

      const nextZ = this.z + this.vz * clampedDt;
      if (nextZ > 1 && nextZ < world.sizeZ - 1 && !this.collidesAt(world, this.x, this.y, nextZ)) {
        this.z = nextZ;
      } else {
        blockedHoriz = true;
        this.vz = 0;
      }

      if (blockedHoriz && this.onGround) {
        this.vy = 7.4;
        this.onGround = false;
      }

      const nextY = this.y + this.vy * clampedDt;
      if (!this.collidesAt(world, this.x, nextY, this.z)) {
        this.y = nextY;
        this.onGround = false;
      } else {
        if (this.vy < 0) {
          this.y = Math.floor(nextY) + 1.0001;
          while (this.collidesAt(world, this.x, this.y, this.z)) this.y += 1;
          this.onGround = true;
        }
        this.vy = 0;
      }

      const horizSpeed = Math.hypot(this.vx, this.vz);
      if (horizSpeed > 0.15) {
        this.walkPhase += horizSpeed * clampedDt * 4.5;
      }
    }
  }
  Entity.nextId = 1;

  class EntityManager {
    constructor(world) {
      this.world = world;
      this.entities = [];
      this.spawnInitial();
    }

    spawnEntityAt(type, x, y, z) {
      if (type === "villager") {
        const idx = Math.floor(Math.random() * VILLAGER_PROFESSIONS.length);
        const prof = VILLAGER_PROFESSIONS[idx];
        const name = VILLAGER_NAMES[Math.floor(Math.random() * VILLAGER_NAMES.length)];
        const e = new Entity("villager", x, y, z, {
          homeX: x,
          homeZ: z,
          name: `${name} (${prof.role})`,
          profession: prof,
        });
        this.entities.push(e);
        return e;
      }
      if (type === "sheep") {
        const colors = [
          [0.95, 0.95, 0.92],
          [0.92, 0.88, 0.82],
          [0.96, 0.68, 0.78],
          [0.52, 0.78, 0.96],
          [0.32, 0.3, 0.3],
        ];
        const e = new Entity("sheep", x, y, z, {
          name: "Sheep",
          woolColor: colors[Math.floor(Math.random() * colors.length)],
        });
        this.entities.push(e);
        return e;
      }
      if (type === "golem") {
        const e = new Entity("golem", x, y, z, { name: "Iron Golem" });
        this.entities.push(e);
        return e;
      }
      const e = new Entity("zombie", x, y, z, { name: "Zombie" });
      this.entities.push(e);
      return e;
    }

    spawnInitial() {
      this.entities = [];
      const world = this.world;

      world.villages.forEach((v) => {
        const offsets = [
          [-3, 2],
          [3, -2],
          [-2, -4],
          [4, 3],
          [0, 5],
        ];
        offsets.forEach((off, idx) => {
          const sx = v.x + off[0] + 0.5;
          const sz = v.z + off[1] + 0.5;
          const sy = world.getSurfaceHeight(sx, sz) + 0.05;
          const prof = VILLAGER_PROFESSIONS[idx % VILLAGER_PROFESSIONS.length];
          const name = VILLAGER_NAMES[idx % VILLAGER_NAMES.length];
          this.entities.push(
            new Entity("villager", sx, sy, sz, {
              homeX: v.x,
              homeZ: v.z,
              name: `${name} (${prof.role})`,
              profession: prof,
            })
          );
        });
      });

      const woolColors = [
        [0.95, 0.95, 0.92],
        [0.92, 0.88, 0.82],
        [0.32, 0.3, 0.3],
      ];
      let sheepCount = 0;
      for (let attempt = 0; attempt < 90 && sheepCount < 9; attempt++) {
        const x = 12 + Math.floor(Math.random() * (world.sizeX - 24));
        const z = 12 + Math.floor(Math.random() * (world.sizeZ - 24));
        const y = world.getSurfaceHeight(x, z);
        if (y > MC.SEA_LEVEL + 2 && world.getBlock(x, y - 1, z) === MC.BLOCK.GRASS) {
          this.entities.push(
            new Entity("sheep", x + 0.5, y + 0.05, z + 0.5, {
              name: "Sheep",
              woolColor: woolColors[sheepCount % woolColors.length],
            })
          );
          sheepCount++;
        }
      }

      const cx = world.sizeX * 0.5;
      const cz = world.sizeZ * 0.5;
      let zombieCount = 0;
      for (let attempt = 0; attempt < 120 && zombieCount < 6; attempt++) {
        const x = 10 + Math.floor(Math.random() * (world.sizeX - 20));
        const z = 10 + Math.floor(Math.random() * (world.sizeZ - 20));
        if (Math.hypot(x - cx, z - cz) < 24) continue;
        let nearVillage = false;
        for (let v = 0; v < world.villages.length; v++) {
          if (Math.hypot(x - world.villages[v].x, z - world.villages[v].z) < 18) nearVillage = true;
        }
        if (nearVillage) continue;
        const y = world.getSurfaceHeight(x, z);
        if (y > MC.SEA_LEVEL + 1) {
          this.entities.push(new Entity("zombie", x + 0.5, y + 0.05, z + 0.5, { name: "Zombie" }));
          zombieCount++;
        }
      }
    }

    update(dt, player) {
      for (let i = this.entities.length - 1; i >= 0; i--) {
        const ent = this.entities[i];
        if (ent.dead) {
          this.entities.splice(i, 1);
          continue;
        }
        ent.update(dt, this.world, player, this.entities);
      }
    }

    raycastEntity(origin, dir, maxDist) {
      let best = null;
      let bestDist = maxDist;

      for (let i = 0; i < this.entities.length; i++) {
        const e = this.entities[i];
        if (e.dead) continue;
        const pad = 0.12;
        const minX = e.x - e.halfWidth - pad;
        const maxX = e.x + e.halfWidth + pad;
        const minY = e.y;
        const maxY = e.y + e.height + pad;
        const minZ = e.z - e.halfWidth - pad;
        const maxZ = e.z + e.halfWidth + pad;

        let tMin = 0;
        let tMax = bestDist;

        const axes = [
          [origin[0], dir[0], minX, maxX],
          [origin[1], dir[1], minY, maxY],
          [origin[2], dir[2], minZ, maxZ],
        ];
        let hit = true;
        for (let a = 0; a < 3; a++) {
          const [o, d, lo, hi] = axes[a];
          if (Math.abs(d) < 1e-6) {
            if (o < lo || o > hi) {
              hit = false;
              break;
            }
          } else {
            let t1 = (lo - o) / d;
            let t2 = (hi - o) / d;
            if (t1 > t2) {
              const tmp = t1;
              t1 = t2;
              t2 = tmp;
            }
            if (t1 > tMin) tMin = t1;
            if (t2 < tMax) tMax = t2;
            if (tMin > tMax) {
              hit = false;
              break;
            }
          }
        }

        if (hit && tMin >= 0 && tMin < bestDist) {
          bestDist = tMin;
          best = { entity: e, distance: tMin };
        }
      }
      return best;
    }
  }

  MC.Entity = Entity;
  MC.EntityManager = EntityManager;
})(window);
