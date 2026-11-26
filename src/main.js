(function (global) {
  "use strict";

  const MC = global.MC;

  const canvas = document.getElementById("game-canvas");
  const atlasCanvas = MC.createTextureAtlas();

  let world = null;
  let renderer = null;
  let inventory = null;
  let player = null;
  let entityManager = null;
  let showDebug = false;
  let preferredMode = "survival";

  function requestPlay() {
    if (player && player.isDead) return;
    if (ui.isModalOpen()) ui.closeModal(false);
    if (canvas.requestPointerLock) {
      canvas.requestPointerLock();
    }
  }

  const ui = new MC.UIManager(atlasCanvas, {
    onResume: requestPlay,
  });

  function initWorld(seed, mode) {
    preferredMode = mode || preferredMode;
    world = new MC.World({ chunksX: 8, chunksZ: 8, seed });
    if (!renderer) {
      renderer = new MC.Renderer(canvas, world, atlasCanvas);
    } else {
      renderer.resetWorld(world);
    }
    renderer.flushDirtyChunks(world.chunks.size);

    inventory = new MC.Inventory(36);
    if (preferredMode === "survival") inventory.loadSurvivalStarter();
    else inventory.loadCreativeStarter();

    player = new MC.Player(world, inventory, preferredMode);
    player.onToast = (msg) => ui.showToast(msg);

    entityManager = new MC.EntityManager(world);

    ui.setModeButtons(preferredMode);
    ui.renderHotbar(inventory);
    ui.closeModal(false);
    ui.els.playBtn.textContent = "Play World";
  }

  function switchGameMode(newMode) {
    preferredMode = newMode;
    if (!player) return;
    player.setGameMode(newMode);
    ui.setModeButtons(newMode);
    ui.showToast(`Switched to ${newMode === "survival" ? "Survival" : "Creative"} Mode`);
  }

  function getFacingLabel(yaw) {
    const deg = (((yaw * 180) / Math.PI) % 360 + 360) % 360;
    if (deg >= 315 || deg < 45) return "North (-Z)";
    if (deg >= 45 && deg < 135) return "East (+X)";
    if (deg >= 135 && deg < 225) return "South (+Z)";
    return "West (-X)";
  }

  // --- Menu & Mode Listeners ---
  ui.els.playBtn.addEventListener("click", requestPlay);

  ui.els.newWorldBtn.addEventListener("click", () => {
    const seed = Math.floor(Math.random() * 1000000);
    initWorld(seed, preferredMode);
    requestPlay();
  });

  ui.els.modeSurvivalBtn.addEventListener("click", () => switchGameMode("survival"));
  ui.els.modeCreativeBtn.addEventListener("click", () => switchGameMode("creative"));

  ui.els.respawnBtn.addEventListener("click", () => {
    player.respawn();
    ui.showToast("Respawned!");
    requestPlay();
  });

  canvas.addEventListener("click", () => {
    if (!player.pointerLocked && !ui.isModalOpen() && !player.isDead) {
      requestPlay();
    }
  });

  document.addEventListener("pointerlockchange", () => {
    const locked = document.pointerLockElement === canvas;
    player.pointerLocked = locked;
    if (locked) {
      ui.els.menuOverlay.classList.add("hidden");
    } else {
      player.clearKeys();
      if (!ui.isModalOpen() && !player.isDead) {
        ui.els.playBtn.textContent = "Resume World";
        ui.els.menuOverlay.classList.remove("hidden");
      }
    }
  });

  document.addEventListener("mousemove", (e) => {
    if (player.pointerLocked) {
      player.onMouseMove(e.movementX, e.movementY);
    }
  });

  window.addEventListener("mousedown", (e) => {
    if (!player.pointerLocked || ui.isModalOpen() || player.isDead) return;
    if (e.button === 0) {
      const res = player.handleLeftClickDown(entityManager);
      if (res && res.inventoryChanged) ui.renderHotbar(inventory);
    } else if (e.button === 2) {
      const res = player.handleRightClick(entityManager);
      if (res) {
        if (res.openChest) ui.openChest(player, world, res.openChest);
        else if (res.openVillager) ui.openVillagerTrade(player, res.openVillager);
        else if (res.openInventory) ui.openInventory(player);
        else if (res.inventoryChanged) ui.renderHotbar(inventory);
      }
    } else if (e.button === 1) {
      e.preventDefault();
      if (player.pickTargetBlock()) ui.renderHotbar(inventory);
    }
  });

  window.addEventListener("mouseup", (e) => {
    if (e.button === 0 && player) {
      player.handleLeftClickUp();
      ui.renderHotbar(inventory);
    }
  });

  window.addEventListener("contextmenu", (e) => {
    e.preventDefault();
  });

  window.addEventListener(
    "wheel",
    (e) => {
      if (!player.pointerLocked || ui.isModalOpen()) return;
      const dir = e.deltaY > 0 ? 1 : -1;
      inventory.selectSlot(inventory.selectedSlot + dir);
      ui.renderHotbar(inventory);
    },
    { passive: true }
  );

  window.addEventListener("keydown", (e) => {
    if (e.code === "F3") {
      e.preventDefault();
      showDebug = !showDebug;
      ui.els.debugPanel.classList.toggle("hidden", !showDebug);
      return;
    }

    // Open / close Inventory & Crafting with E or I
    if ((e.code === "KeyE" || e.code === "KeyI") && !player.isDead) {
      e.preventDefault();
      if (ui.isModalOpen()) {
        ui.closeModal(true);
      } else if (player.pointerLocked) {
        ui.openInventory(player);
      }
      return;
    }

    if (e.code === "Escape" && ui.isModalOpen()) {
      e.preventDefault();
      ui.closeModal(true);
      return;
    }

    if (!player.pointerLocked || ui.isModalOpen() || player.isDead) return;

    if (e.code === "Space" || e.code.startsWith("Arrow")) {
      e.preventDefault();
    }

    if (e.code === "KeyG") {
      switchGameMode(player.gameMode === "survival" ? "creative" : "survival");
      return;
    }

    if (e.code === "KeyQ") {
      if (player.pickTargetBlock()) ui.renderHotbar(inventory);
      return;
    }

    const res = player.onKeyDown(e.code);
    if (res && res.slotChanged) {
      ui.renderHotbar(inventory);
    }
  });

  window.addEventListener("keyup", (e) => {
    if (player) player.onKeyUp(e.code);
  });

  window.addEventListener("resize", () => {
    if (renderer) renderer.resize();
  });

  // --- Boot & Main Loop ---
  initWorld(1337, "survival");

  let lastTime = performance.now();
  let fpsFrames = 0;
  let fpsTimer = 0;
  let currentFps = 60;
  let lastInvSnapshot = "";

  function getHotbarSignature() {
    let s = String(inventory.selectedSlot);
    for (let i = 0; i < 9; i++) {
      const it = inventory.slots[i];
      s += it ? `|${it.id}:${it.count}` : "|_";
    }
    return s;
  }

  function frame(now) {
    const dt = (now - lastTime) / 1000;
    lastTime = now;

    fpsFrames++;
    fpsTimer += dt;
    if (fpsTimer >= 0.4) {
      currentFps = Math.round(fpsFrames / fpsTimer);
      fpsFrames = 0;
      fpsTimer = 0;
    }

    // Always tick flowing water & NPCs when unpaused
    if (!ui.isModalOpen() && ui.els.menuOverlay.classList.contains("hidden")) {
      world.updateWater(dt);
      entityManager.update(dt, player);
    }

    if (player.pointerLocked && !ui.isModalOpen() && !player.isDead) {
      player.update(dt);
      if (player.isDead && document.pointerLockElement) {
        document.exitPointerLock();
      }
    }

    const sig = getHotbarSignature();
    if (sig !== lastInvSnapshot) {
      lastInvSnapshot = sig;
      ui.renderHotbar(inventory);
    }

    const targetBlock = player.getTargetBlock(false);
    const targetEntity = entityManager.raycastEntity(
      player.getEyePosition(),
      player.getLookDirection(),
      4.5
    );

    const underwater = renderer.render(player, targetBlock, entityManager.entities, now / 1000);
    ui.updateHUD(player, world, targetBlock, targetEntity, underwater);

    if (showDebug) {
      const targetText = targetBlock
        ? `${MC.BLOCK_DEF[targetBlock.blockId].name} (${targetBlock.block.join(", ")})`
        : "None";
      const v = world.villages[0];
      const vText = v ? `${v.name} (${v.x}, ${v.y}, ${v.z})` : "None";
      ui.els.debugPanel.textContent =
        `FPS: ${currentFps}\n` +
        `XYZ: ${player.x.toFixed(1)} / ${player.y.toFixed(1)} / ${player.z.toFixed(1)}\n` +
        `Facing: ${getFacingLabel(player.yaw)}\n` +
        `Mode: ${player.gameMode}${player.flying ? " (Fly)" : ""}\n` +
        `HP: ${player.health}/${player.maxHealth}  Food: ${player.hunger}/${player.maxHunger}\n` +
        `NPCs: ${entityManager.entities.length}  WaterQueue: ${world.waterQueue.length}\n` +
        `Village: ${vText}\n` +
        `Target: ${targetText}\n` +
        `Seed: ${world.seed}`;
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
})(window);
