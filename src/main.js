(function (global) {
  "use strict";

  const MC = global.MC;

  const canvas = document.getElementById("game-canvas");
  const menuOverlay = document.getElementById("menu-overlay");
  const playBtn = document.getElementById("play-btn");
  const newWorldBtn = document.getElementById("new-world-btn");
  const hotbarEl = document.getElementById("hotbar");
  const selectedLabelEl = document.getElementById("selected-label");
  const modeBadgeEl = document.getElementById("mode-badge");
  const debugPanelEl = document.getElementById("debug-panel");
  const underwaterTintEl = document.getElementById("underwater-tint");

  const atlasCanvas = MC.createTextureAtlas();

  let world = null;
  let renderer = null;
  let player = null;
  let showDebug = false;

  function initWorld(seed) {
    world = new MC.World({ chunksX: 8, chunksZ: 8, seed });
    if (!renderer) {
      renderer = new MC.Renderer(canvas, world, atlasCanvas);
    } else {
      renderer.resetWorld(world);
    }
    renderer.flushDirtyChunks(world.chunks.size);
    player = new MC.Player(world);
    updateHotbarUI();
    updateModeUI();
  }

  function buildHotbar() {
    hotbarEl.innerHTML = "";
    MC.HOTBAR_BLOCKS.forEach((blockId, index) => {
      const def = MC.BLOCK_DEF[blockId];
      const slot = document.createElement("button");
      slot.type = "button";
      slot.className = "hotbar-slot";
      slot.title = def.name;
      slot.dataset.index = String(index);

      const num = document.createElement("span");
      num.className = "slot-num";
      num.textContent = String(index + 1);

      const img = document.createElement("img");
      img.alt = def.name;
      img.src = MC.createTileDataURL(atlasCanvas, def.iconTile);

      slot.appendChild(num);
      slot.appendChild(img);
      slot.addEventListener("click", (e) => {
        e.stopPropagation();
        player.selectSlot(index);
        updateHotbarUI();
      });

      hotbarEl.appendChild(slot);
    });
  }

  function updateHotbarUI() {
    const slots = hotbarEl.querySelectorAll(".hotbar-slot");
    slots.forEach((slot, idx) => {
      slot.classList.toggle("active", idx === player.selectedSlot);
    });
    const def = MC.BLOCK_DEF[player.getSelectedBlockId()];
    selectedLabelEl.textContent = def ? def.name : "";
  }

  function updateModeUI() {
    modeBadgeEl.textContent = player.flying ? "Fly" : "Walk";
    modeBadgeEl.classList.toggle("flying", player.flying);
  }

  function requestPlay() {
    if (canvas.requestPointerLock) {
      canvas.requestPointerLock();
    }
  }

  function getFacingLabel(yaw) {
    const deg = (((yaw * 180) / Math.PI) % 360 + 360) % 360;
    if (deg >= 315 || deg < 45) return "North (-Z)";
    if (deg >= 45 && deg < 135) return "East (+X)";
    if (deg >= 135 && deg < 225) return "South (+Z)";
    return "West (-X)";
  }

  // --- Event Listeners ---
  playBtn.addEventListener("click", requestPlay);

  newWorldBtn.addEventListener("click", () => {
    const seed = Math.floor(Math.random() * 1000000);
    initWorld(seed);
    requestPlay();
  });

  canvas.addEventListener("click", () => {
    if (!player.pointerLocked) {
      requestPlay();
    }
  });

  document.addEventListener("pointerlockchange", () => {
    const locked = document.pointerLockElement === canvas;
    player.pointerLocked = locked;
    menuOverlay.classList.toggle("hidden", locked);
    if (!locked) {
      player.clearKeys();
      playBtn.textContent = "Resume World";
    }
  });

  document.addEventListener("mousemove", (e) => {
    if (player.pointerLocked) {
      player.onMouseMove(e.movementX, e.movementY);
    }
  });

  window.addEventListener("mousedown", (e) => {
    if (!player.pointerLocked) return;
    if (e.button === 0) {
      player.breakTargetBlock();
    } else if (e.button === 2) {
      player.placeBlockAtTarget();
    } else if (e.button === 1) {
      e.preventDefault();
      if (player.pickTargetBlock()) {
        updateHotbarUI();
      }
    }
  });

  window.addEventListener("contextmenu", (e) => {
    e.preventDefault();
  });

  window.addEventListener(
    "wheel",
    (e) => {
      if (!player.pointerLocked) return;
      const dir = e.deltaY > 0 ? 1 : -1;
      player.selectSlot(player.selectedSlot + dir);
      updateHotbarUI();
    },
    { passive: true }
  );

  window.addEventListener("keydown", (e) => {
    if (e.code === "F3") {
      e.preventDefault();
      showDebug = !showDebug;
      debugPanelEl.classList.toggle("hidden", !showDebug);
      return;
    }

    if (!player.pointerLocked) return;

    if (e.code === "Space" || e.code.startsWith("Arrow")) {
      e.preventDefault();
    }

    if (e.code === "KeyQ") {
      if (player.pickTargetBlock()) {
        updateHotbarUI();
      }
      return;
    }

    const res = player.onKeyDown(e.code);
    if (res && res.slotChanged) {
      updateHotbarUI();
    }
    updateModeUI();
  });

  window.addEventListener("keyup", (e) => {
    player.onKeyUp(e.code);
  });

  window.addEventListener("resize", () => {
    if (renderer) renderer.resize();
  });

  // --- Boot & Main Loop ---
  buildHotbar();
  initWorld(1337);

  let lastTime = performance.now();
  let fpsFrames = 0;
  let fpsTimer = 0;
  let currentFps = 60;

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

    if (player.pointerLocked) {
      player.update(dt);
    }

    const targetHit = player.getTargetBlock();
    const underwater = renderer.render(player, targetHit, now / 1000);
    underwaterTintEl.classList.toggle("active", underwater);

    if (showDebug) {
      const targetText = targetHit
        ? `${MC.BLOCK_DEF[targetHit.blockId].name} (${targetHit.block.join(", ")})`
        : "None";
      debugPanelEl.textContent =
        `FPS: ${currentFps}\n` +
        `XYZ: ${player.x.toFixed(1)} / ${player.y.toFixed(1)} / ${player.z.toFixed(1)}\n` +
        `Facing: ${getFacingLabel(player.yaw)}\n` +
        `Mode: ${player.flying ? "Creative Fly" : player.isInWater() ? "Swimming" : "Walk"}\n` +
        `Target: ${targetText}\n` +
        `Seed: ${world.seed}`;
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
})(window);
