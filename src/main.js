(function (global) {
  "use strict";

  const MC = global.MC;

  const canvas = document.getElementById("game-canvas");
  const atlasCanvas = MC.createTextureAtlas();
  const mods = new MC.ModManager();
  const ui = new MC.UI(atlasCanvas);

  let world = null;
  let renderer = null;
  let inventory = null;
  let player = null;
  let entityManager = null;
  let showDebug = false;
  let currentGameMode = "survival";

  function requestPlay() {
    if (player && player.isDead) return;
    if (ui.activeModal) ui.closeModal(false);
    if (canvas.requestPointerLock) {
      canvas.requestPointerLock();
    }
  }

  function initWorld(seed, mode) {
    currentGameMode = mode || currentGameMode;
    world = new MC.World({ chunksX: 8, chunksZ: 8, seed });
    if (!renderer) {
      renderer = new MC.Renderer(canvas, world, atlasCanvas);
    } else {
      renderer.resetWorld(world);
    }
    renderer.flushDirtyChunks(world.chunks.size);

    inventory = new MC.Inventory(36);
    if (currentGameMode === "survival") {
      inventory.loadSurvivalStarter();
    } else {
      inventory.loadCreativeStarter();
    }

    mods.resetEffects();
    player = new MC.Player(world, inventory, currentGameMode, mods);
    entityManager = new MC.EntityManager(world);
    ui.bind(world, player, mods, requestPlay);
  }

  function switchGameMode(mode) {
    currentGameMode = mode;
    if (player) {
      player.setGameMode(mode);
      ui.updateModeButtons();
      ui.showToast(`Switched to ${mode === "survival" ? "Survival" : "Creative"} Mode`);
    }
  }

  function getFacingLabel(yaw) {
    const deg = (((yaw * 180) / Math.PI) % 360 + 360) % 360;
    if (deg >= 315 || deg < 45) return "North (-Z)";
    if (deg >= 45 && deg < 135) return "East (+X)";
    if (deg >= 135 && deg < 225) return "South (+Z)";
    return "West (-X)";
  }

  // --- Menu & Modal Buttons ---
  ui.playBtn.addEventListener("click", requestPlay);

  ui.modsBtn.addEventListener("click", () => {
    ui.openMods(true);
  });

  ui.newWorldBtn.addEventListener("click", () => {
    const seed = Math.floor(Math.random() * 1000000);
    initWorld(seed, currentGameMode);
    requestPlay();
  });

  ui.survivalModeBtn.addEventListener("click", () => switchGameMode("survival"));
  ui.creativeModeBtn.addEventListener("click", () => switchGameMode("creative"));

  ui.respawnBtn.addEventListener("click", () => {
    player.respawn();
    ui.updateSurvivalBars();
    requestPlay();
  });

  canvas.addEventListener("click", () => {
    if (!player.pointerLocked && !ui.activeModal && !player.isDead) {
      requestPlay();
    }
  });

  document.addEventListener("pointerlockchange", () => {
    const locked = document.pointerLockElement === canvas;
    player.pointerLocked = locked;
    if (locked) {
      ui.menuOverlay.classList.add("hidden");
    } else {
      player.clearKeys();
      if (!ui.activeModal && !player.isDead) {
        ui.playBtn.textContent = "Resume World";
        ui.menuOverlay.classList.remove("hidden");
      }
    }
  });

  document.addEventListener("mousemove", (e) => {
    if (player.pointerLocked) {
      player.onMouseMove(e.movementX, e.movementY);
    }
  });

  window.addEventListener("mousedown", (e) => {
    if (!player.pointerLocked || ui.activeModal || player.isDead) return;
    if (e.button === 0) {
      const res = player.handleLeftClickDown(entityManager);
      if (res && res.inventoryChanged) ui.renderHotbar();
    } else if (e.button === 2) {
      const res = player.handleRightClick(entityManager);
      if (res) {
        if (res.openChest) ui.openChest(res.openChest);
        else if (res.openVillager) ui.openVillager(res.openVillager);
        else if (res.openInventory) ui.openInventory();
        if (res.inventoryChanged) ui.renderHotbar();
      }
    } else if (e.button === 1) {
      e.preventDefault();
      if (player.pickTargetBlock()) ui.renderHotbar();
    }
  });

  window.addEventListener("mouseup", (e) => {
    if (e.button === 0 && player) {
      player.handleLeftClickUp();
      ui.renderHotbar();
    }
  });

  window.addEventListener("contextmenu", (e) => {
    e.preventDefault();
  });

  window.addEventListener(
    "wheel",
    (e) => {
      if (!player.pointerLocked || ui.activeModal) return;
      const dir = e.deltaY > 0 ? 1 : -1;
      player.inventory.selectSlot(player.inventory.selectedSlot + dir);
      ui.renderHotbar();
    },
    { passive: true }
  );

  window.addEventListener("keydown", (e) => {
    if (e.code === "F3") {
      e.preventDefault();
      showDebug = !showDebug;
      ui.debugPanel.classList.toggle("hidden", !showDebug);
      return;
    }

    if (e.code === "KeyE" || e.code === "KeyI") {
      e.preventDefault();
      if (player.isDead) return;
      if (ui.activeModal) {
        ui.closeModal(true);
      } else if (player.pointerLocked) {
        ui.openInventory();
      }
      return;
    }

    if (e.code === "KeyM") {
      e.preventDefault();
      if (player.isDead) return;
      if (ui.activeModal === "mods") {
        ui.closeModal(true);
      } else if (player.pointerLocked) {
        ui.openMods(false);
      }
      return;
    }

    if (e.code === "Escape" && ui.activeModal) {
      e.preventDefault();
      ui.closeModal(true);
      return;
    }

    if (!player.pointerLocked || ui.activeModal || player.isDead) return;

    if (e.code === "Space" || e.code.startsWith("Arrow")) {
      e.preventDefault();
    }

    if (e.code === "KeyG") {
      switchGameMode(player.gameMode === "survival" ? "creative" : "survival");
      return;
    }

    if (e.code === "KeyQ") {
      if (player.pickTargetBlock()) ui.renderHotbar();
      return;
    }

    const res = player.onKeyDown(e.code);
    if (res && res.slotChanged) ui.renderHotbar();
    ui.updateModeButtons();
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
  let lastInvSignature = "";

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

    // Always tick flowing water, mod effects & NPCs while playing
    const activePlay = player.pointerLocked && !ui.activeModal && !player.isDead;
    if (activePlay) {
      world.updateWater(dt);
      mods.update(dt, world, entityManager, player);
      player.update(dt);
      entityManager.update(dt, player);
    }

    // Refresh hotbar if mining added items during hold-to-mine
    let sig = "";
    for (let i = 0; i < 9; i++) {
      const s = inventory.slots[i];
      sig += s ? `${s.id}:${s.count},` : "-,";
    }
    if (sig !== lastInvSignature) {
      lastInvSignature = sig;
      ui.renderHotbar();
    }

    const targetHit = player.getTargetBlock(false);
    const entityHit = entityManager.raycastEntity(player.getEyePosition(), player.getLookDirection(), 4.5);
    const underwater = renderer.render(player, targetHit, entityManager.entities, now / 1000, mods);
    ui.updateFrameHUD(targetHit, entityHit, underwater);

    if (showDebug) {
      const targetText = targetHit
        ? `${MC.BLOCK_DEF[targetHit.blockId].name} (${targetHit.block.join(", ")})`
        : "None";
      const v = world.villages[0];
      const vText = v ? `${v.name} (${v.x}, ${v.y}, ${v.z})` : "None";
      ui.debugPanel.textContent =
        `FPS: ${currentFps} | NPCs: ${entityManager.entities.length}\n` +
        `XYZ: ${player.x.toFixed(1)} / ${player.y.toFixed(1)} / ${player.z.toFixed(1)}\n` +
        `Facing: ${getFacingLabel(player.yaw)}\n` +
        `Mode: ${player.gameMode.toUpperCase()}${player.flying ? " (Fly)" : ""}\n` +
        `HP: ${player.health}/20 | Hunger: ${player.hunger}/20\n` +
        `Target: ${targetText}\n` +
        `Village: ${vText} | Seed: ${world.seed}`;
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
})(window);
