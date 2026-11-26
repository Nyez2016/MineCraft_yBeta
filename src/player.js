(function (global) {
  "use strict";

  const MC = (global.MC = global.MC || {});

  const PLAYER_HALF_WIDTH = 0.3;
  const PLAYER_HEIGHT = 1.8;
  const EYE_HEIGHT = 1.62;
  const REACH_DISTANCE = 6.0;

  class Player {
    constructor(world, inventory, gameMode, mods) {
      this.world = world;
      this.inventory = inventory;
      this.gameMode = gameMode || "survival"; // "survival" | "creative"
      this.mods = mods || null;

      this.x = 0;
      this.y = 0;
      this.z = 0;
      this.vx = 0;
      this.vy = 0;
      this.vz = 0;

      this.yaw = Math.PI * 0.25;
      this.pitch = -0.16;

      this.onGround = false;
      this.flying = false;
      this.keys = Object.create(null);
      this.lastSpaceTime = 0;
      this.pointerLocked = false;

      // Survival stats
      this.maxHealth = 20;
      this.health = 20;
      this.maxHunger = 20;
      this.hunger = 20;
      this.maxAir = 20;
      this.air = 20;

      this.isDead = false;
      this.deathReason = "";
      this.hurtFlashTimer = 0;
      this.invulnTimer = 0;
      this.exhaustion = 0;
      this.regenTimer = 0;
      this.starveTimer = 0;
      this.drownTimer = 0;
      this.fallStartY = null;

      // Mining state (Survival hold-to-mine)
      this.mining = false;
      this.miningBlockKey = null;
      this.miningProgress = 0;

      this.onToast = null;
      this.spawn();
    }

    toast(msg) {
      if (this.onToast) this.onToast(msg);
    }

    setGameMode(mode) {
      this.gameMode = mode;
      if (mode === "survival") {
        this.flying = false;
      } else {
        this.health = this.maxHealth;
        this.hunger = this.maxHunger;
        this.air = this.maxAir;
        this.isDead = false;
      }
      this.cancelMining();
    }

    spawn() {
      const cx = Math.floor(this.world.sizeX * 0.5);
      const cz = Math.floor(this.world.sizeZ * 0.5);
      let bestX = cx;
      let bestZ = cz;
      let foundDry = false;

      for (let r = 0; r <= 24 && !foundDry; r++) {
        for (let dz = -r; dz <= r && !foundDry; dz++) {
          for (let dx = -r; dx <= r && !foundDry; dx++) {
            const tx = cx + dx;
            const tz = cz + dz;
            const h = this.world.getSurfaceHeight(tx, tz);
            if (h > MC.SEA_LEVEL + 1 && this.world.getBlock(tx, h - 1, tz) !== MC.BLOCK.OAK_LEAVES) {
              bestX = tx;
              bestZ = tz;
              foundDry = true;
            }
          }
        }
      }

      this.x = bestX + 0.5;
      this.z = bestZ + 0.5;
      this.y = this.world.getSurfaceHeight(bestX, bestZ) + 0.05;
      this.vx = 0;
      this.vy = 0;
      this.vz = 0;
      this.fallStartY = null;

      // Face toward nearest village on initial spawn!
      if (this.world.villages.length > 0) {
        const v = this.world.villages[0];
        this.yaw = Math.atan2(v.x - this.x, -(v.z - this.z));
      }
    }

    respawn() {
      this.health = this.maxHealth;
      this.hunger = this.maxHunger;
      this.air = this.maxAir;
      this.isDead = false;
      this.deathReason = "";
      this.hurtFlashTimer = 0;
      this.invulnTimer = 1.0;
      this.cancelMining();
      this.spawn();
    }

    getEyePosition() {
      return [this.x, this.y + EYE_HEIGHT, this.z];
    }

    getLookDirection() {
      const cosPitch = Math.cos(this.pitch);
      return [
        Math.sin(this.yaw) * cosPitch,
        Math.sin(this.pitch),
        -Math.cos(this.yaw) * cosPitch,
      ];
    }

    damage(amount, reason, knockX, knockZ) {
      if (this.gameMode !== "survival" || this.isDead || this.invulnTimer > 0) return;
      if (this.mods && this.mods.state.godMode) return;
      this.health = Math.max(0, this.health - amount);
      this.hurtFlashTimer = 0.3;
      this.invulnTimer = 0.5;
      if (knockX !== undefined && knockZ !== undefined) {
        this.vx += knockX * 5.0;
        this.vz += knockZ * 5.0;
        this.vy = Math.max(this.vy, 3.6);
      }
      if (this.health <= 0) {
        this.isDead = true;
        this.deathReason = reason || "Adventure";
        this.clearKeys();
        this.cancelMining();
      }
    }

    onMouseMove(dx, dy) {
      if (!this.pointerLocked || this.isDead) return;
      const sensitivity = 0.0022;
      this.yaw += dx * sensitivity;
      this.pitch -= dy * sensitivity;
      const maxPitch = Math.PI * 0.495;
      if (this.pitch > maxPitch) this.pitch = maxPitch;
      if (this.pitch < -maxPitch) this.pitch = -maxPitch;
    }

    onKeyDown(code) {
      const wasDown = !!this.keys[code];
      this.keys[code] = true;

      if (code === "Space" && !wasDown && this.gameMode === "creative") {
        const now = performance.now();
        if (now - this.lastSpaceTime < 280) {
          this.flying = !this.flying;
          this.vy = 0;
          this.lastSpaceTime = 0;
        } else {
          this.lastSpaceTime = now;
        }
      } else if (code === "KeyF" && !wasDown) {
        if (this.gameMode === "creative") {
          this.flying = !this.flying;
          this.vy = 0;
        } else {
          this.toast("Flight is only available in Creative Mode (press G to switch)");
        }
      } else if (code.startsWith("Digit") && !wasDown) {
        const num = parseInt(code.slice(5), 10);
        if (num >= 1 && num <= 9) {
          this.inventory.selectSlot(num - 1);
          return { slotChanged: true };
        }
      }
      return null;
    }

    onKeyUp(code) {
      this.keys[code] = false;
    }

    clearKeys() {
      this.keys = Object.create(null);
      this.cancelMining();
    }

    cancelMining() {
      this.mining = false;
      this.miningBlockKey = null;
      this.miningProgress = 0;
    }

    collidesAt(x, y, z) {
      const minX = Math.floor(x - PLAYER_HALF_WIDTH);
      const maxX = Math.floor(x + PLAYER_HALF_WIDTH);
      const minY = Math.floor(y);
      const maxY = Math.floor(y + PLAYER_HEIGHT - 0.001);
      const minZ = Math.floor(z - PLAYER_HALF_WIDTH);
      const maxZ = Math.floor(z + PLAYER_HALF_WIDTH);

      for (let by = minY; by <= maxY; by++) {
        for (let bz = minZ; bz <= maxZ; bz++) {
          for (let bx = minX; bx <= maxX; bx++) {
            if (this.world.isSolidAt(bx, by, bz)) return true;
          }
        }
      }
      return false;
    }

    blockIntersectsPlayer(bx, by, bz) {
      return (
        this.x + PLAYER_HALF_WIDTH > bx &&
        this.x - PLAYER_HALF_WIDTH < bx + 1 &&
        this.y + PLAYER_HEIGHT > by &&
        this.y < by + 1 &&
        this.z + PLAYER_HALF_WIDTH > bz &&
        this.z - PLAYER_HALF_WIDTH < bz + 1
      );
    }

    isInWater() {
      return (
        this.world.getBlock(this.x, this.y + 0.25, this.z) === MC.BLOCK.WATER ||
        this.world.getBlock(this.x, this.y + 1.1, this.z) === MC.BLOCK.WATER
      );
    }

    isHeadUnderwater() {
      const eye = this.getEyePosition();
      return this.world.getBlock(eye[0], eye[1], eye[2]) === MC.BLOCK.WATER;
    }

    update(dt) {
      if (this.isDead) return;
      const clampedDt = Math.min(dt, 0.05);

      if (this.hurtFlashTimer > 0) this.hurtFlashTimer = Math.max(0, this.hurtFlashTimer - clampedDt);
      if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - clampedDt);

      const inWater = this.isInWater();
      const flow = inWater ? this.world.getWaterFlowVector(this.x, this.y + 0.25, this.z) : [0, 0];

      // Horizontal input
      let moveForward = 0;
      let moveRight = 0;
      if (this.keys.KeyW || this.keys.ArrowUp) moveForward += 1;
      if (this.keys.KeyS || this.keys.ArrowDown) moveForward -= 1;
      if (this.keys.KeyD || this.keys.ArrowRight) moveRight += 1;
      if (this.keys.KeyA || this.keys.ArrowLeft) moveRight -= 1;

      const fx = Math.sin(this.yaw);
      const fz = -Math.cos(this.yaw);
      const rx = Math.cos(this.yaw);
      const rz = Math.sin(this.yaw);

      let wishX = fx * moveForward + rx * moveRight;
      let wishZ = fz * moveForward + rz * moveRight;
      const wishLen = Math.hypot(wishX, wishZ);
      if (wishLen > 0) {
        wishX /= wishLen;
        wishZ /= wishLen;
      }

      const canSprint = this.gameMode === "creative" || this.hunger > 4;
      const sprinting = canSprint && !!(this.keys.ControlLeft || this.keys.ControlRight || this.keys.KeyR);
      const sneaking = !!(this.keys.ShiftLeft || this.keys.ShiftRight);
      const modState = this.mods ? this.mods.state : null;

      let speed = this.flying ? 11.5 : 4.8;
      if (modState && modState.superSpeed) speed *= 1.85;
      if (sprinting) speed *= 1.48;
      else if (sneaking && !this.flying) speed *= 0.55;
      if (inWater && !this.flying) speed *= 0.68;

      const accel = this.flying ? 14 : this.onGround ? 18 : 6;
      const blend = Math.min(1, accel * clampedDt);
      const flowPush = this.flying ? 0 : 2.3;
      this.vx += (wishX * speed + flow[0] * flowPush - this.vx) * blend;
      this.vz += (wishZ * speed + flow[1] * flowPush - this.vz) * blend;

      // Vertical physics (with Low Gravity & Super Jump mods)
      const gravity = modState && modState.lowGravity ? 10.0 : 26.0;
      const jumpVel = modState && modState.superJump ? 13.2 : 8.4;

      if (this.flying) {
        let wishY = 0;
        if (this.keys.Space) wishY += 1;
        if (sneaking) wishY -= 1;
        const flyVertSpeed = sprinting ? 11 : 7.5;
        this.vy += (wishY * flyVertSpeed - this.vy) * Math.min(1, 14 * clampedDt);
        this.onGround = false;
        this.fallStartY = null;
      } else if (inWater) {
        this.fallStartY = null;
        if (this.keys.Space) {
          this.vy = Math.min(this.vy + 14 * clampedDt, 4.2);
        } else {
          this.vy -= 7.0 * clampedDt;
          if (this.vy < -2.4) this.vy = -2.4;
        }
      } else {
        this.vy -= gravity * clampedDt;
        if (this.vy < -38) this.vy = -38;
        if (this.keys.Space && this.onGround) {
          this.vy = jumpVel;
          this.onGround = false;
          if (this.gameMode === "survival") this.exhaustion += 0.25;
        }
      }

      // Track peak fall height for Survival fall damage
      if (!this.onGround && !this.flying && !inWater) {
        if (this.fallStartY === null || this.y > this.fallStartY) {
          this.fallStartY = this.y;
        }
      }

      // Axis-separated collisions
      const nextX = this.x + this.vx * clampedDt;
      if (
        nextX > PLAYER_HALF_WIDTH + 0.05 &&
        nextX < this.world.sizeX - PLAYER_HALF_WIDTH - 0.05 &&
        !this.collidesAt(nextX, this.y, this.z)
      ) {
        this.x = nextX;
      } else {
        this.vx = 0;
      }

      const nextZ = this.z + this.vz * clampedDt;
      if (
        nextZ > PLAYER_HALF_WIDTH + 0.05 &&
        nextZ < this.world.sizeZ - PLAYER_HALF_WIDTH - 0.05 &&
        !this.collidesAt(this.x, this.y, nextZ)
      ) {
        this.z = nextZ;
      } else {
        this.vz = 0;
      }

      const nextY = this.y + this.vy * clampedDt;
      if (!this.collidesAt(this.x, nextY, this.z)) {
        this.y = nextY;
        this.onGround = false;
      } else {
        if (this.vy < 0) {
          const impactSpeed = -this.vy;
          this.y = Math.floor(nextY) + 1.0001;
          while (this.collidesAt(this.x, this.y, this.z)) this.y += 1;

          const landedBlock = this.world.getBlock(this.x, this.y - 0.2, this.z);
          const landedDef = MC.BLOCK_DEF[landedBlock];

          if (landedDef && landedDef.bouncy && !sneaking) {
            // Bouncy Slime Block!
            const bounceVel = Math.max(12.5, Math.min(20, impactSpeed * 0.92 + 5.0));
            this.vy = bounceVel;
            this.fallStartY = null;
            this.onGround = false;
          } else {
            if (this.gameMode === "survival" && this.fallStartY !== null && !(modState && modState.lowGravity)) {
              const drop = this.fallStartY - this.y;
              if (drop > 3.5) {
                const dmg = Math.floor(drop - 3);
                if (dmg > 0) this.damage(dmg, "Fall Damage");
              }
            }
            this.fallStartY = null;
            this.onGround = true;
            this.vy = 0;
          }
        } else {
          this.vy = 0;
        }
      }

      if (this.y < -8) this.spawn();

      // Survival hunger, healing, and underwater oxygen
      if (this.gameMode === "survival") {
        if (modState && modState.godMode) {
          this.health = this.maxHealth;
          this.hunger = this.maxHunger;
          this.air = this.maxAir;
        } else {
          if (wishLen > 0) {
            this.exhaustion += (sprinting ? 0.38 : 0.08) * clampedDt;
          }
          if (this.exhaustion >= 4.0) {
            this.exhaustion -= 4.0;
            if (this.hunger > 0) this.hunger = Math.max(0, this.hunger - 1);
          }

          if (this.hunger >= 17 && this.health < this.maxHealth) {
            this.regenTimer += clampedDt;
            if (this.regenTimer >= 2.6) {
              this.regenTimer = 0;
              this.health = Math.min(this.maxHealth, this.health + 1);
              this.exhaustion += 1.0;
            }
          } else {
            this.regenTimer = 0;
          }

          if (this.hunger === 0) {
            this.starveTimer += clampedDt;
            if (this.starveTimer >= 3.5) {
              this.starveTimer = 0;
              this.damage(1, "Starvation");
            }
          } else {
            this.starveTimer = 0;
          }

          if (this.isHeadUnderwater()) {
            this.air = Math.max(0, this.air - 2.0 * clampedDt);
            if (this.air <= 0) {
              this.drownTimer += clampedDt;
              if (this.drownTimer >= 1.2) {
                this.drownTimer = 0;
                this.damage(2, "Drowning");
              }
            }
          } else {
            this.air = Math.min(this.maxAir, this.air + 7.0 * clampedDt);
            this.drownTimer = 0;
          }
        }
      }

      // Survival hold-to-mine update
      if (this.mining && this.gameMode === "survival") {
        this.updateMining(clampedDt);
      }
    }

    getTargetBlock(hitLiquids) {
      return this.world.raycast(this.getEyePosition(), this.getLookDirection(), REACH_DISTANCE, hitLiquids);
    }

    getMiningSpeedFor(blockDef) {
      const held = this.inventory.getSelectedItem();
      const itemDef = held ? MC.ITEM_DEF[held.id] : null;
      if (itemDef && blockDef.preferredTool && itemDef.toolType === blockDef.preferredTool) {
        return itemDef.miningSpeed || 2.5;
      }
      return 1.0;
    }

    updateMining(dt) {
      const hit = this.getTargetBlock(false);
      if (!hit) {
        this.miningBlockKey = null;
        this.miningProgress = 0;
        return;
      }
      const def = MC.BLOCK_DEF[hit.blockId];
      if (!def || def.unbreakable) {
        this.miningBlockKey = null;
        this.miningProgress = 0;
        return;
      }

      const key = hit.block.join(",");
      if (key !== this.miningBlockKey) {
        this.miningBlockKey = key;
        this.miningProgress = 0;
      }

      const hardness = Math.max(0.1, def.hardness || 0.5);
      const speed = this.getMiningSpeedFor(def);
      this.miningProgress += (dt * speed) / hardness;

      if (this.miningProgress >= 1.0) {
        this.breakBlockAt(hit.block[0], hit.block[1], hit.block[2], hit.blockId);
        this.miningBlockKey = null;
        this.miningProgress = 0;
      }
    }

    breakBlockAt(x, y, z, blockId) {
      const def = MC.BLOCK_DEF[blockId];
      if (!def || def.unbreakable) return false;

      // Return chest contents when breaking a chest
      if (blockId === MC.BLOCK.CHEST) {
        const loot = this.world.removeChest(x, y, z);
        loot.forEach((it) => this.inventory.addItem(it.id, it.count));
      }

      const ok = this.world.setBlock(x, y, z, MC.BLOCK.AIR, true, 0);
      if (ok && this.gameMode === "survival") {
        this.exhaustion += 0.15;
        if (blockId === MC.BLOCK.OAK_LEAVES) {
          if (Math.random() < 0.25) this.inventory.addItem(MC.ITEM.APPLE, 1);
          else this.inventory.addItem(MC.BLOCK.OAK_LEAVES, 1);
        } else {
          const dropId = def.dropId !== undefined ? def.dropId : blockId;
          if (MC.ITEM_DEF[dropId]) {
            this.inventory.addItem(dropId, 1);
          }
        }
      }
      return ok;
    }

    handleLeftClickDown(entityManager) {
      if (this.isDead) return null;
      const eye = this.getEyePosition();
      const look = this.getLookDirection();
      const blockHit = this.getTargetBlock(false);
      const entHit = entityManager ? entityManager.raycastEntity(eye, look, 4.2) : null;

      // Attack NPC if aiming at one closer than the block
      if (entHit && (!blockHit || entHit.distance <= blockHit.distance)) {
        const held = this.inventory.getSelectedItem();
        const itemDef = held ? MC.ITEM_DEF[held.id] : null;
        const dmg = itemDef && itemDef.damage ? itemDef.damage : 2;
        const e = entHit.entity;
        const dx = e.x - this.x;
        const dz = e.z - this.z;
        const len = Math.hypot(dx, dz) || 1;
        e.takeDamage(dmg, dx / len, dz / len);

        if (e.dead && this.gameMode === "survival") {
          if (e.type === "zombie") {
            this.inventory.addItem(Math.random() < 0.5 ? MC.ITEM.EMERALD : MC.ITEM.IRON_INGOT, 1);
            this.toast("Defeated Zombie!");
          } else if (e.type === "sheep") {
            this.inventory.addItem(MC.ITEM.APPLE, 2);
            this.toast("Gathered food from Sheep");
          }
        }
        return { inventoryChanged: true };
      }

      if (this.gameMode === "creative" || (this.mods && this.mods.state.instantMine)) {
        if (blockHit) {
          this.breakBlockAt(blockHit.block[0], blockHit.block[1], blockHit.block[2], blockHit.blockId);
          return { inventoryChanged: true };
        }
      } else {
        this.mining = true;
      }
      return null;
    }

    handleLeftClickUp() {
      this.cancelMining();
    }

    handleRightClick(entityManager) {
      if (this.isDead) return null;
      const eye = this.getEyePosition();
      const look = this.getLookDirection();
      const held = this.inventory.getSelectedItem();
      const heldDef = held ? MC.ITEM_DEF[held.id] : null;

      // 1. Right-click Villager -> Open Trade UI
      const entHit = entityManager ? entityManager.raycastEntity(eye, look, 4.5) : null;
      if (entHit && entHit.entity.type === "villager") {
        return { openVillager: entHit.entity };
      }

      // 1b. Mod Gadget: Teleport Pearl (Ender Pearl)
      if (heldDef && heldDef.toolType === "ender_pearl") {
        if (this.mods && !this.mods.state.magicGadgets) {
          this.toast("Enable Magic & Gadgets in Mods to use Teleport Pearl!");
          return null;
        }
        const farHit = this.world.raycast(eye, look, 28, false);
        if (farHit) {
          const [tx, ty, tz] = farHit.adjacent;
          if (!this.collidesAt(tx + 0.5, ty + 0.05, tz + 0.5)) {
            this.x = tx + 0.5;
            this.y = ty + 0.05;
            this.z = tz + 0.5;
            this.vy = 0;
            this.fallStartY = null;
            if (this.gameMode === "survival") this.inventory.consumeSelected(1);
            this.toast("Teleported!");
            return { inventoryChanged: true };
          }
        }
        return null;
      }

      // 1c. Mod Gadget: Lightning Wand
      if (heldDef && heldDef.toolType === "lightning_wand") {
        if (this.mods && !this.mods.state.magicGadgets) {
          this.toast("Enable Magic & Gadgets in Mods to use Lightning Wand!");
          return null;
        }
        const farHit = this.world.raycast(eye, look, 36, true);
        if (farHit && this.mods) {
          this.mods.spawnLightning(farHit.block[0] + 0.5, farHit.block[1] + 1, farHit.block[2] + 0.5, entityManager, this);
          this.toast("Lightning Strike!");
        }
        return null;
      }

      // 1d. Mod Item: Spawn Eggs!
      if (heldDef && heldDef.spawnMob) {
        if (this.mods && !this.mods.state.spawnEggs) {
          this.toast("Enable Spawn Eggs in Mods to use spawn eggs!");
          return null;
        }
        const eggHit = this.getTargetBlock(false);
        if (eggHit && entityManager) {
          const [sx, sy, sz] = eggHit.adjacent;
          const mob = entityManager.spawnEntityAt(heldDef.spawnMob, sx + 0.5, sy + 0.05, sz + 0.5);
          if (this.gameMode === "survival") this.inventory.consumeSelected(1);
          this.toast(`Spawned ${mob.name}!`);
          return { inventoryChanged: true };
        }
        return null;
      }

      // 2. Empty Bucket scooping water
      if (heldDef && heldDef.toolType === "bucket") {
        const waterHit = this.getTargetBlock(true);
        if (waterHit && waterHit.blockId === MC.BLOCK.WATER) {
          const [wx, wy, wz] = waterHit.block;
          this.world.setBlock(wx, wy, wz, MC.BLOCK.AIR, true, 0);
          if (this.gameMode === "survival") {
            this.inventory.setSlot(this.inventory.selectedSlot, { id: MC.ITEM.WATER_BUCKET, count: 1 });
          }
          this.toast("Scooped Water into Bucket");
          return { inventoryChanged: true };
        }
      }

      // 3. Interact with Chest, Crafting Table, or Ignite TNT
      const hit = this.getTargetBlock(false);
      if (hit) {
        const targetDef = MC.BLOCK_DEF[hit.blockId];
        if (targetDef && targetDef.interactive === "chest") {
          return { openChest: hit.block };
        }
        if (targetDef && targetDef.interactive === "craft") {
          return { openInventory: true };
        }
        if (targetDef && targetDef.interactive === "tnt") {
          if (this.mods && this.mods.igniteTnt(this.world, hit.block[0], hit.block[1], hit.block[2])) {
            this.toast("TNT Ignited! Stand back!");
            return null;
          }
          this.toast("Enable TNT & Explosives in Mods to ignite TNT!");
          return null;
        }
      }

      // 4. Eat Food (Apple / Bread) in Survival
      if (heldDef && heldDef.food) {
        if (this.gameMode === "creative" || this.hunger < this.maxHunger || this.health < this.maxHealth) {
          this.hunger = Math.min(this.maxHunger, this.hunger + heldDef.food.hunger);
          this.health = Math.min(this.maxHealth, this.health + heldDef.food.health);
          if (this.gameMode === "survival") this.inventory.consumeSelected(1);
          this.toast(`Ate ${heldDef.name} (+${heldDef.food.hunger} hunger)`);
          return { inventoryChanged: true };
        }
      }

      // 5. Place Flowing Water Source from Water Bucket
      if (heldDef && heldDef.toolType === "water_bucket" && hit) {
        const [ax, ay, az] = hit.adjacent;
        if (this.world.inBounds(ax, ay, az)) {
          this.world.setBlock(ax, ay, az, MC.BLOCK.WATER, true, 0);
          if (this.gameMode === "survival") {
            this.inventory.setSlot(this.inventory.selectedSlot, { id: MC.ITEM.BUCKET, count: 1 });
          }
          this.toast("Placed Flowing Water!");
          return { inventoryChanged: true };
        }
      }

      // 6. Place Selected Block
      if (heldDef && heldDef.isBlock && hit) {
        const [ax, ay, az] = hit.adjacent;
        if (!this.world.inBounds(ax, ay, az)) return null;
        const placeDef = MC.BLOCK_DEF[heldDef.blockId];
        if (placeDef && placeDef.solid && this.blockIntersectsPlayer(ax, ay, az)) return null;
        const existing = this.world.getBlock(ax, ay, az);
        if (existing !== MC.BLOCK.AIR && existing !== MC.BLOCK.WATER) return null;

        this.world.setBlock(ax, ay, az, heldDef.blockId, true, 0);
        if (heldDef.blockId === MC.BLOCK.CHEST) {
          this.world.getChest(ax, ay, az); // initialize empty 27-slot chest
        }
        if (this.gameMode === "survival") {
          this.inventory.consumeSelected(1);
        }
        return { inventoryChanged: true };
      }

      return null;
    }

    pickTargetBlock() {
      const hit = this.getTargetBlock(false);
      if (!hit) return false;
      const itemId = hit.blockId;
      if (!MC.ITEM_DEF[itemId]) return false;

      // Look for existing slot in hotbar
      for (let i = 0; i < 9; i++) {
        const s = this.inventory.getSlot(i);
        if (s && s.id === itemId) {
          this.inventory.selectSlot(i);
          return true;
        }
      }
      // In Creative, put directly into active hotbar slot
      if (this.gameMode === "creative") {
        this.inventory.setSlot(this.inventory.selectedSlot, { id: itemId, count: 64 });
        return true;
      }
      return false;
    }
  }

  MC.Player = Player;
})(window);
