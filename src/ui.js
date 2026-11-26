(function (global) {
  "use strict";

  const MC = (global.MC = global.MC || {});

  class UIManager {
    constructor(atlasCanvas, callbacks) {
      this.atlasCanvas = atlasCanvas;
      this.callbacks = callbacks || {};
      this.iconCache = new Map();

      this.activeModal = null; // null | "inventory" | "chest" | "trade"
      this.activeChestCoords = null;
      this.activeVillager = null;
      this.pickedSlot = null; // { container: "inv" | "chest", index: number }

      this.toastTimer = null;

      // Cache DOM elements
      this.els = {
        menuOverlay: document.getElementById("menu-overlay"),
        deathOverlay: document.getElementById("death-overlay"),
        deathReason: document.getElementById("death-reason"),
        respawnBtn: document.getElementById("respawn-btn"),
        playBtn: document.getElementById("play-btn"),
        newWorldBtn: document.getElementById("new-world-btn"),
        modeSurvivalBtn: document.getElementById("mode-survival-btn"),
        modeCreativeBtn: document.getElementById("mode-creative-btn"),

        modeBadge: document.getElementById("mode-badge"),
        villageBadge: document.getElementById("village-badge"),
        debugPanel: document.getElementById("debug-panel"),
        underwaterTint: document.getElementById("underwater-tint"),
        hurtTint: document.getElementById("hurt-tint"),

        interactPrompt: document.getElementById("interact-prompt"),
        miningBarWrap: document.getElementById("mining-bar-wrap"),
        miningBarFill: document.getElementById("mining-bar-fill"),
        toast: document.getElementById("toast"),

        survivalBars: document.getElementById("survival-bars"),
        heartsBar: document.getElementById("hearts-bar"),
        hungerBar: document.getElementById("hunger-bar"),
        airBar: document.getElementById("air-bar"),

        hotbar: document.getElementById("hotbar"),
        selectedLabel: document.getElementById("selected-label"),

        modalBackdrop: document.getElementById("modal-backdrop"),
        modalTitle: document.getElementById("modal-title"),
        modalBody: document.getElementById("modal-body"),
        modalCloseBtn: document.getElementById("modal-close-btn"),
      };

      this.els.modalCloseBtn.addEventListener("click", () => this.closeModal(true));
      this.els.modalBackdrop.addEventListener("click", (e) => {
        if (e.target === this.els.modalBackdrop) this.closeModal(true);
      });
    }

    getIconURL(itemId) {
      if (this.iconCache.has(itemId)) return this.iconCache.get(itemId);
      const def = MC.ITEM_DEF[itemId];
      if (!def) return "";
      const url = MC.createTileDataURL(this.atlasCanvas, def.iconTile);
      this.iconCache.set(itemId, url);
      return url;
    }

    showToast(msg) {
      this.els.toast.textContent = msg;
      this.els.toast.classList.add("visible");
      if (this.toastTimer) clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => {
        this.els.toast.classList.remove("visible");
      }, 2400);
    }

    isModalOpen() {
      return this.activeModal !== null;
    }

    setModeButtons(mode) {
      this.els.modeSurvivalBtn.classList.toggle("active", mode === "survival");
      this.els.modeCreativeBtn.classList.toggle("active", mode === "creative");
    }

    updateHUD(player, world, targetBlock, targetEntity, underwater) {
      // Mode badge
      let modeText = player.gameMode === "survival" ? "Survival" : "Creative";
      if (player.flying) modeText += " · Fly";
      this.els.modeBadge.textContent = modeText;
      this.els.modeBadge.classList.toggle("flying", player.flying);
      this.els.modeBadge.classList.toggle("survival", player.gameMode === "survival");

      // Village compass badge
      if (world.villages.length > 0) {
        const v = world.villages[0];
        const dx = v.x - player.x;
        const dz = v.z - player.z;
        const dist = Math.round(Math.hypot(dx, dz));
        if (dist <= 16) {
          this.els.villageBadge.textContent = `${v.name}`;
        } else {
          const dir =
            (dz < -6 ? "N" : dz > 6 ? "S" : "") + (dx > 6 ? "E" : dx < -6 ? "W" : "");
          this.els.villageBadge.textContent = `Village: ${dist}m ${dir || "N"}`;
        }
      }

      // Overlays
      this.els.underwaterTint.classList.toggle("active", underwater);
      this.els.hurtTint.classList.toggle("active", player.hurtFlashTimer > 0);
      this.els.deathOverlay.classList.toggle("hidden", !player.isDead);
      if (player.isDead) {
        this.els.deathReason.textContent = `Defeated by ${player.deathReason}`;
      }

      // Survival bars
      const isSurvival = player.gameMode === "survival";
      this.els.survivalBars.classList.toggle("hidden", !isSurvival);
      if (isSurvival) {
        this.renderIconsBar(this.els.heartsBar, player.health, player.maxHealth, "heart");
        this.renderIconsBar(this.els.hungerBar, player.hunger, player.maxHunger, "hunger");
        const showAir = player.air < player.maxAir || underwater;
        this.els.airBar.classList.toggle("hidden", !showAir);
        if (showAir) {
          this.renderIconsBar(this.els.airBar, Math.ceil(player.air), player.maxAir, "bubble");
        }
      }

      // Mining progress bar
      const showMining = isSurvival && player.mining && player.miningProgress > 0.01;
      this.els.miningBarWrap.classList.toggle("hidden", !showMining);
      if (showMining) {
        this.els.miningBarFill.style.width = `${Math.min(100, Math.round(player.miningProgress * 100))}%`;
      }

      // Interaction prompt
      let prompt = "";
      if (player.pointerLocked && !player.isDead) {
        if (targetEntity && targetEntity.entity.type === "villager") {
          prompt = `Right-click: Trade with ${targetEntity.entity.name}`;
        } else if (targetBlock) {
          const bDef = MC.BLOCK_DEF[targetBlock.blockId];
          if (bDef && bDef.interactive === "chest") prompt = "Right-click: Open Chest";
          else if (bDef && bDef.interactive === "craft") prompt = "Right-click: Crafting";
        }
      }
      this.els.interactPrompt.textContent = prompt;
      this.els.interactPrompt.classList.toggle("hidden", !prompt);
    }

    renderIconsBar(container, current, max, kind) {
      const totalIcons = Math.floor(max / 2);
      const key = `${kind}:${current}:${totalIcons}`;
      if (container.dataset.lastKey === key) return;
      container.dataset.lastKey = key;

      let html = "";
      for (let i = 0; i < totalIcons; i++) {
        const val = current - i * 2;
        const state = val >= 2 ? "full" : val === 1 ? "half" : "empty";
        html += `<span class="stat-icon ${kind} ${state}"></span>`;
      }
      container.innerHTML = html;
    }

    renderHotbar(inventory) {
      const container = this.els.hotbar;
      container.innerHTML = "";
      for (let i = 0; i < 9; i++) {
        const item = inventory.getSlot(i);
        const slot = document.createElement("button");
        slot.type = "button";
        slot.className = "hotbar-slot" + (i === inventory.selectedSlot ? " active" : "");

        const num = document.createElement("span");
        num.className = "slot-num";
        num.textContent = String(i + 1);
        slot.appendChild(num);

        if (item) {
          const def = MC.ITEM_DEF[item.id];
          slot.title = def ? def.name : "";
          const img = document.createElement("img");
          img.src = this.getIconURL(item.id);
          img.alt = def ? def.name : "";
          slot.appendChild(img);

          if (item.count > 1) {
            const cnt = document.createElement("span");
            cnt.className = "slot-count";
            cnt.textContent = String(item.count);
            slot.appendChild(cnt);
          }
        }

        slot.addEventListener("click", (e) => {
          e.stopPropagation();
          inventory.selectSlot(i);
          this.renderHotbar(inventory);
        });

        container.appendChild(slot);
      }

      const sel = inventory.getSelectedItem();
      const selDef = sel ? MC.ITEM_DEF[sel.id] : null;
      this.els.selectedLabel.textContent = selDef ? selDef.name : "Empty Hand";
    }

    openInventory(player) {
      this.activeModal = "inventory";
      this.activeChestCoords = null;
      this.activeVillager = null;
      this.pickedSlot = null;
      if (document.pointerLockElement) document.exitPointerLock();
      this.els.menuOverlay.classList.add("hidden");
      this.els.modalBackdrop.classList.remove("hidden");
      this.renderInventoryModal(player);
    }

    openChest(player, world, coords) {
      this.activeModal = "chest";
      this.activeChestCoords = coords;
      this.activeVillager = null;
      this.pickedSlot = null;
      if (document.pointerLockElement) document.exitPointerLock();
      this.els.menuOverlay.classList.add("hidden");
      this.els.modalBackdrop.classList.remove("hidden");
      this.renderChestModal(player, world);
    }

    openVillagerTrade(player, villager) {
      this.activeModal = "trade";
      this.activeVillager = villager;
      this.activeChestCoords = null;
      this.pickedSlot = null;
      if (document.pointerLockElement) document.exitPointerLock();
      this.els.menuOverlay.classList.add("hidden");
      this.els.modalBackdrop.classList.remove("hidden");
      this.renderTradeModal(player);
    }

    closeModal(resumePlay) {
      this.activeModal = null;
      this.activeChestCoords = null;
      this.activeVillager = null;
      this.pickedSlot = null;
      this.els.modalBackdrop.classList.add("hidden");
      if (resumePlay && this.callbacks.onResume) {
        this.callbacks.onResume();
      }
    }

    createSlotEl(item, containerName, index, onClick) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "inv-slot";
      if (
        this.pickedSlot &&
        this.pickedSlot.container === containerName &&
        this.pickedSlot.index === index
      ) {
        btn.classList.add("picked");
      }

      if (item) {
        const def = MC.ITEM_DEF[item.id];
        btn.title = def ? `${def.name} (${item.count})` : "";
        const img = document.createElement("img");
        img.src = this.getIconURL(item.id);
        img.alt = def ? def.name : "";
        btn.appendChild(img);
        if (item.count > 1) {
          const cnt = document.createElement("span");
          cnt.className = "slot-count";
          cnt.textContent = String(item.count);
          btn.appendChild(cnt);
        }
      }
      btn.addEventListener("click", (e) => onClick(e, containerName, index));
      return btn;
    }

    handleSlotClick(e, containerName, index, invSlots, chestSlots, rerender) {
      const srcSlots = containerName === "chest" ? chestSlots : invSlots;

      // Shift-click quick move
      if (e.shiftKey) {
        this.pickedSlot = null;
        if (chestSlots) {
          const dstSlots = containerName === "chest" ? invSlots : chestSlots;
          MC.transferSlot(srcSlots, index, dstSlots);
        } else {
          // Move between hotbar (0..8) and backpack (9..35)
          const item = invSlots[index];
          if (item) {
            const start = index < 9 ? 9 : 0;
            const end = index < 9 ? 36 : 9;
            const maxStack = (MC.ITEM_DEF[item.id] && MC.ITEM_DEF[item.id].maxStack) || 64;
            let rem = item.count;
            for (let i = start; i < end && rem > 0; i++) {
              const dst = invSlots[i];
              if (dst && dst.id === item.id && dst.count < maxStack) {
                const take = Math.min(rem, maxStack - dst.count);
                dst.count += take;
                rem -= take;
              }
            }
            for (let i = start; i < end && rem > 0; i++) {
              if (!invSlots[i]) {
                const take = Math.min(rem, maxStack);
                invSlots[i] = { id: item.id, count: take };
                rem -= take;
              }
            }
            if (rem === 0) invSlots[index] = null;
            else item.count = rem;
          }
        }
        rerender();
        return;
      }

      // Click-to-pick, click-to-swap/stack
      if (!this.pickedSlot) {
        if (srcSlots[index]) {
          this.pickedSlot = { container: containerName, index };
          rerender();
        }
        return;
      }

      if (this.pickedSlot.container === containerName && this.pickedSlot.index === index) {
        this.pickedSlot = null;
        rerender();
        return;
      }

      const fromArr = this.pickedSlot.container === "chest" ? chestSlots : invSlots;
      const fromItem = fromArr[this.pickedSlot.index];
      const toItem = srcSlots[index];

      if (fromItem && toItem && fromItem.id === toItem.id) {
        const maxStack = (MC.ITEM_DEF[toItem.id] && MC.ITEM_DEF[toItem.id].maxStack) || 64;
        const space = maxStack - toItem.count;
        if (space > 0) {
          const move = Math.min(space, fromItem.count);
          toItem.count += move;
          fromItem.count -= move;
          if (fromItem.count <= 0) fromArr[this.pickedSlot.index] = null;
          this.pickedSlot = null;
          rerender();
          return;
        }
      }

      fromArr[this.pickedSlot.index] = toItem;
      srcSlots[index] = fromItem;
      this.pickedSlot = null;
      rerender();
    }

    renderInventoryModal(player) {
      const inv = player.inventory;
      this.els.modalTitle.textContent =
        player.gameMode === "creative" ? "Inventory & Creative Catalog" : "Inventory & Crafting";

      const body = this.els.modalBody;
      body.innerHTML = "";

      const layout = document.createElement("div");
      layout.className = "modal-split";

      // Left: Backpack + Hotbar
      const left = document.createElement("div");
      left.className = "modal-pane";

      const bpTitle = document.createElement("div");
      bpTitle.className = "section-label";
      bpTitle.textContent = "Backpack (Click to swap, Shift+Click to quick-move)";
      left.appendChild(bpTitle);

      const bpGrid = document.createElement("div");
      bpGrid.className = "slot-grid";
      const rerender = () => {
        this.renderInventoryModal(player);
        this.renderHotbar(inv);
      };

      for (let i = 9; i < 36; i++) {
        bpGrid.appendChild(
          this.createSlotEl(inv.slots[i], "inv", i, (e, c, idx) =>
            this.handleSlotClick(e, c, idx, inv.slots, null, rerender)
          )
        );
      }
      left.appendChild(bpGrid);

      const hbTitle = document.createElement("div");
      hbTitle.className = "section-label";
      hbTitle.textContent = "Hotbar (1–9)";
      left.appendChild(hbTitle);

      const hbGrid = document.createElement("div");
      hbGrid.className = "slot-grid";
      for (let i = 0; i < 9; i++) {
        hbGrid.appendChild(
          this.createSlotEl(inv.slots[i], "inv", i, (e, c, idx) =>
            this.handleSlotClick(e, c, idx, inv.slots, null, rerender)
          )
        );
      }
      left.appendChild(hbGrid);
      layout.appendChild(left);

      // Right: Crafting Recipes (+ Creative catalog if Creative)
      const right = document.createElement("div");
      right.className = "modal-pane side-pane";

      if (player.gameMode === "creative") {
        const catTitle = document.createElement("div");
        catTitle.className = "section-label";
        catTitle.textContent = "Creative Items (Click to add)";
        right.appendChild(catTitle);

        const catGrid = document.createElement("div");
        catGrid.className = "catalog-grid";
        MC.CREATIVE_CATALOG.forEach((itemId) => {
          const def = MC.ITEM_DEF[itemId];
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "inv-slot";
          btn.title = def.name;
          const img = document.createElement("img");
          img.src = this.getIconURL(itemId);
          img.alt = def.name;
          btn.appendChild(img);
          btn.addEventListener("click", () => {
            inv.addItem(itemId, inv.getMaxStack(itemId));
            this.showToast(`Added ${def.name}`);
            rerender();
          });
          catGrid.appendChild(btn);
        });
        right.appendChild(catGrid);
      }

      const craftTitle = document.createElement("div");
      craftTitle.className = "section-label";
      craftTitle.textContent = "Quick Crafting";
      right.appendChild(craftTitle);

      const recipeList = document.createElement("div");
      recipeList.className = "recipe-list";
      MC.RECIPES.forEach((rec) => {
        const can = inv.canCraft(rec);
        const row = document.createElement("button");
        row.type = "button";
        row.className = "recipe-row" + (can ? " craftable" : "");
        row.disabled = !can;

        const outIcon = document.createElement("img");
        outIcon.src = this.getIconURL(rec.output.id);
        outIcon.alt = rec.name;
        row.appendChild(outIcon);

        const info = document.createElement("div");
        info.className = "recipe-info";
        const nameEl = document.createElement("div");
        nameEl.className = "recipe-name";
        nameEl.textContent = `${rec.name} ×${rec.output.count}`;
        const reqEl = document.createElement("div");
        reqEl.className = "recipe-req";
        reqEl.textContent = rec.ingredients
          .map((ing) => `${ing.count} ${MC.ITEM_DEF[ing.id].name}`)
          .join(" + ");
        info.appendChild(nameEl);
        info.appendChild(reqEl);
        row.appendChild(info);

        row.addEventListener("click", () => {
          if (inv.craft(rec)) {
            this.showToast(`Crafted ${rec.name} ×${rec.output.count}`);
            rerender();
          }
        });
        recipeList.appendChild(row);
      });
      right.appendChild(recipeList);

      layout.appendChild(right);
      body.appendChild(layout);
    }

    renderChestModal(player, world) {
      const inv = player.inventory;
      const [cx, cy, cz] = this.activeChestCoords;
      const chestSlots = world.getChest(cx, cy, cz);

      this.els.modalTitle.textContent = `Chest (${cx}, ${cy}, ${cz})`;
      const body = this.els.modalBody;
      body.innerHTML = "";

      const rerender = () => {
        this.renderChestModal(player, world);
        this.renderHotbar(inv);
      };

      const topHeader = document.createElement("div");
      topHeader.className = "chest-header-row";
      const chestLabel = document.createElement("div");
      chestLabel.className = "section-label";
      chestLabel.textContent = "Chest Storage (Click to swap, Shift+Click to transfer)";
      const takeAllBtn = document.createElement("button");
      takeAllBtn.type = "button";
      takeAllBtn.className = "mc-btn small primary";
      takeAllBtn.textContent = "Take All";
      takeAllBtn.addEventListener("click", () => {
        let moved = false;
        for (let i = 0; i < chestSlots.length; i++) {
          if (chestSlots[i] && MC.transferSlot(chestSlots, i, inv.slots)) moved = true;
        }
        if (moved) this.showToast("Looted chest into inventory!");
        rerender();
      });
      topHeader.appendChild(chestLabel);
      topHeader.appendChild(takeAllBtn);
      body.appendChild(topHeader);

      const chestGrid = document.createElement("div");
      chestGrid.className = "slot-grid";
      for (let i = 0; i < 27; i++) {
        chestGrid.appendChild(
          this.createSlotEl(chestSlots[i], "chest", i, (e, c, idx) =>
            this.handleSlotClick(e, c, idx, inv.slots, chestSlots, rerender)
          )
        );
      }
      body.appendChild(chestGrid);

      const invLabel = document.createElement("div");
      invLabel.className = "section-label";
      invLabel.textContent = "Your Inventory & Hotbar";
      body.appendChild(invLabel);

      const invGrid = document.createElement("div");
      invGrid.className = "slot-grid";
      for (let i = 9; i < 36; i++) {
        invGrid.appendChild(
          this.createSlotEl(inv.slots[i], "inv", i, (e, c, idx) =>
            this.handleSlotClick(e, c, idx, inv.slots, chestSlots, rerender)
          )
        );
      }
      body.appendChild(invGrid);

      const hbGrid = document.createElement("div");
      hbGrid.className = "slot-grid hotbar-gap";
      for (let i = 0; i < 9; i++) {
        hbGrid.appendChild(
          this.createSlotEl(inv.slots[i], "inv", i, (e, c, idx) =>
            this.handleSlotClick(e, c, idx, inv.slots, chestSlots, rerender)
          )
        );
      }
      body.appendChild(hbGrid);
    }

    renderTradeModal(player) {
      const v = this.activeVillager;
      const inv = player.inventory;
      this.els.modalTitle.textContent = `Trade with ${v.name}`;
      const body = this.els.modalBody;
      body.innerHTML = "";

      const intro = document.createElement("div");
      intro.className = "trade-intro";
      intro.textContent = `"Welcome to Oakbrook Village! Here are my offers:" — You have ${inv.countItem(
        MC.ITEM.EMERALD
      )} Emerald(s).`;
      body.appendChild(intro);

      const list = document.createElement("div");
      list.className = "trade-list";
      const trades = v.profession ? v.profession.trades : [];

      trades.forEach((tr) => {
        const canAfford = inv.countItem(tr.costId) >= tr.costCount;
        const costDef = MC.ITEM_DEF[tr.costId];
        const rewDef = MC.ITEM_DEF[tr.rewardId];

        const row = document.createElement("button");
        row.type = "button";
        row.className = "trade-row" + (canAfford ? " craftable" : "");
        row.disabled = !canAfford;

        row.innerHTML = `
          <div class="trade-side">
            <img src="${this.getIconURL(tr.costId)}" alt="${costDef.name}" />
            <span>${tr.costCount} × ${costDef.name}</span>
          </div>
          <div class="trade-arrow">→</div>
          <div class="trade-side">
            <img src="${this.getIconURL(tr.rewardId)}" alt="${rewDef.name}" />
            <span>${tr.rewardCount} × ${rewDef.name}</span>
          </div>
        `;

        row.addEventListener("click", () => {
          if (inv.countItem(tr.costId) >= tr.costCount) {
            inv.removeItem(tr.costId, tr.costCount);
            inv.addItem(tr.rewardId, tr.rewardCount);
            this.showToast(`Traded for ${tr.rewardCount} × ${rewDef.name}!`);
            this.renderHotbar(inv);
            this.renderTradeModal(player);
          }
        });
        list.appendChild(row);
      });

      body.appendChild(list);
    }
  }

  MC.UIManager = UIManager;
})(window);
