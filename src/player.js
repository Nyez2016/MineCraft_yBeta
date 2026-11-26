(function (global) {
  "use strict";

  const MC = (global.MC = global.MC || {});

  const PLAYER_HALF_WIDTH = 0.3;
  const PLAYER_HEIGHT = 1.8;
  const EYE_HEIGHT = 1.62;
  const REACH_DISTANCE = 6.0;

  class Player {
    constructor(world) {
      this.world = world;
      this.x = 0;
      this.y = 0;
      this.z = 0;
      this.vx = 0;
      this.vy = 0;
      this.vz = 0;

      this.yaw = Math.PI * 0.25;
      this.pitch = -0.18;

      this.onGround = false;
      this.flying = false;
      this.selectedSlot = 0;
      this.keys = Object.create(null);
      this.lastSpaceTime = 0;
      this.pointerLocked = false;

      this.spawn();
    }

    spawn() {
      const cx = Math.floor(this.world.sizeX * 0.5);
      const cz = Math.floor(this.world.sizeZ * 0.5);
      let bestX = cx;
      let bestZ = cz;
      let foundDry = false;

      // Search in expanding spiral around center for dry land above sea level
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

    getSelectedBlockId() {
      return MC.HOTBAR_BLOCKS[this.selectedSlot] || MC.BLOCK.GRASS;
    }

    selectSlot(index) {
      const len = MC.HOTBAR_BLOCKS.length;
      this.selectedSlot = ((index % len) + len) % len;
    }

    onMouseMove(dx, dy) {
      if (!this.pointerLocked) return;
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

      if (code === "Space" && !wasDown) {
        const now = performance.now();
        if (now - this.lastSpaceTime < 280) {
          this.flying = !this.flying;
          this.vy = 0;
          this.lastSpaceTime = 0;
        } else {
          this.lastSpaceTime = now;
        }
      } else if (code === "KeyF" && !wasDown) {
        this.flying = !this.flying;
        this.vy = 0;
      } else if (code.startsWith("Digit") && !wasDown) {
        const num = parseInt(code.slice(5), 10);
        if (num >= 1 && num <= MC.HOTBAR_BLOCKS.length) {
          this.selectSlot(num - 1);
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
            if (this.world.isSolidAt(bx, by, bz)) {
              return true;
            }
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

    update(dt) {
      const clampedDt = Math.min(dt, 0.05);
      const inWater = this.isInWater();

      // Horizontal input vector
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

      const sprinting = !!(this.keys.ControlLeft || this.keys.ControlRight || this.keys.KeyR);
      const sneaking = !!(this.keys.ShiftLeft || this.keys.ShiftRight);

      let speed = this.flying ? 11.5 : 4.8;
      if (sprinting) speed *= 1.5;
      else if (sneaking && !this.flying) speed *= 0.55;
      if (inWater && !this.flying) speed *= 0.68;

      const accel = this.flying ? 14 : this.onGround ? 18 : 6;
      const blend = Math.min(1, accel * clampedDt);
      this.vx += (wishX * speed - this.vx) * blend;
      this.vz += (wishZ * speed - this.vz) * blend;

      // Vertical physics
      if (this.flying) {
        let wishY = 0;
        if (this.keys.Space) wishY += 1;
        if (sneaking) wishY -= 1;
        const flyVertSpeed = sprinting ? 11 : 7.5;
        this.vy += (wishY * flyVertSpeed - this.vy) * Math.min(1, 14 * clampedDt);
        this.onGround = false;
      } else if (inWater) {
        if (this.keys.Space) {
          this.vy = Math.min(this.vy + 14 * clampedDt, 4.2);
        } else {
          this.vy -= 7.0 * clampedDt;
          if (this.vy < -2.4) this.vy = -2.4;
        }
      } else {
        this.vy -= 26.0 * clampedDt;
        if (this.vy < -38) this.vy = -38;
        if (this.keys.Space && this.onGround) {
          this.vy = 8.4;
          this.onGround = false;
        }
      }

      // Axis-separated collision resolution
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
          this.y = Math.floor(nextY) + 1.0001;
          while (this.collidesAt(this.x, this.y, this.z)) {
            this.y += 1;
          }
          this.onGround = true;
        }
        this.vy = 0;
      }

      // Safety net if player somehow falls out of world
      if (this.y < -8) {
        this.spawn();
      }
    }

    getTargetBlock() {
      return this.world.raycast(this.getEyePosition(), this.getLookDirection(), REACH_DISTANCE);
    }

    breakTargetBlock() {
      const hit = this.getTargetBlock();
      if (!hit) return false;
      const def = MC.BLOCK_DEF[hit.blockId];
      if (def && def.unbreakable) return false;
      return this.world.setBlock(hit.block[0], hit.block[1], hit.block[2], MC.BLOCK.AIR, true);
    }

    placeBlockAtTarget() {
      const hit = this.getTargetBlock();
      if (!hit) return false;
      const [ax, ay, az] = hit.adjacent;
      if (!this.world.inBounds(ax, ay, az)) return false;
      if (this.blockIntersectsPlayer(ax, ay, az)) return false;
      const existing = this.world.getBlock(ax, ay, az);
      if (existing !== MC.BLOCK.AIR && existing !== MC.BLOCK.WATER) return false;
      return this.world.setBlock(ax, ay, az, this.getSelectedBlockId(), true);
    }

    pickTargetBlock() {
      const hit = this.getTargetBlock();
      if (!hit) return false;
      const idx = MC.HOTBAR_BLOCKS.indexOf(hit.blockId);
      if (idx !== -1) {
        this.selectSlot(idx);
        return true;
      }
      return false;
    }
  }

  MC.Player = Player;
})(window);
