(function (global) {
  "use strict";

  const MC = (global.MC = global.MC || {});

  class UI {
    constructor(atlasCanvas) {
      this.atlasCanvas = atlasCanvas;
      this.iconCache = Object.create(null);

      // Elements
      this.menuOverlay = document.getElementById("menu-overlay");
      this.playBtn = document.getElementById("play-btn");
      this.modsBtn = document.getElementById("mods-btn");
      this.newWorldBtn = document.getElementById("new-world-btn");
      this.survivalModeBtn = document.getElementById("mode-survival-btn");
      this.creativeModeBtn = document.getElementById("mode-creative-btn");

      this.modeBadge = document.getElementById("mode-badge");
      this.villageBadge = document.getElementById("village-badge");
      this.debugPanel = document.getElementById("debug-panel");
      this.underwaterTint = document.getElementById("underwater-tint");
      this.hurtTint = document.getElementById("hurt-tint");
      this.toastEl = document.getElementById("toast");

      this.miningWrap = document.getElementById("mining-bar-wrap");
      this.miningFill = document.getElementById("mining-bar-fill");
      this.promptEl = document.getElementById("interact-prompt");

      this.survivalBars = document.getElementById("survival-bars");
      this.heartsRow = document.getElementById("hearts-row");
      this.hungerRow = document.getElementById("hunger-row");
      this.airRow = document.getElementById("air-row");

      this.hotbarEl = document.getElementById("hotbar");
      this.selectedLabel = document.getElementById("selected-label");

      // Modals
      this.modalOverlay = document.getElementById("modal-overlay");
      this.modalTitle = document.getElementById("modal-title");
      this.modalBody = document.getElementById("modal-body");
      this.modalCloseBtn = document.getElementById("modal-close-btn");
      this.cursorItemEl = document.getElementById("cursor-item");

      this.deathOverlay = document.getElementById("death-overlay");
      this.deathReasonEl = document.getElementById("death-reason");
      this.respawnBtn = document.getElementById("respawn-btn");

      this.activeModal = null; // null | "inventory" | "chest" | "villager" | "mods"
      this.modsReturnToMenu = false;
      this.activeChestPos = null;
      this.activeVillager = null;
      this.heldStack = null; // { id, count } carried on cursor while modal is open
      this.toastTimer = null;
      this.lastStatSig = "";

      this.player = null;
      this.world = null;
      this.mods = null;
      this.onResumeRequest = null;

      this.modalCloseBtn.addEventListener("click", () => this.closeModal(true));
      window.addEventListener("mousemove", (e) => {
        if (this.heldStack) {
          this.cursorItemEl.style.left = `${e.clientX + 12}px`;
          this.cursorItemEl.style.top = `${e.clientY + 12}px`;
        }
      });
    }

    bind(world, player, mods, onResumeRequest) {
      this.world = world;
      this.player = player;
      this.mods = mods;
      this.onResumeRequest = onResumeRequest;
      this.player.onToast = (msg) => this.showToast(msg);
      this.lastStatSig = "";
      this.renderHotbar();
      this.updateModeButtons();
      this.updateModsButton();
      this.updateSurvivalBars();
    }

    updateModsButton() {
      if (!this.modsBtn || !this.mods) return;
      const count = this.mods.getActiveCount();
      this.modsBtn.textContent = count > 0 ? `Mods (${count} Active)` : "Mods";
    }

    getIconURL(itemId) {
      if (this.iconCache[itemId]) return this.iconCache[itemId];
      const def = MC.ITEM_DEF[itemId];
      if (!def) return "";
      const url = MC.createTileDataURL(this.atlasCanvas, def.iconTile);
      this.iconCache[itemId] = url;
      return url;
    }

    showToast(msg) {
      this.toastEl.textContent = msg;
      this.toastEl.classList.add("visible");
      if (this.toastTimer) clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => {
        this.toastEl.classList.remove("visible");
      }, 2200);
    }

    updateModeButtons() {
      const isSurv = this.player.gameMode === "survival";
      this.survivalModeBtn.classList.toggle("active", isSurv);
      this.creativeModeBtn.classList.toggle("active", !isSurv);

      const flyLabel = this.player.flying ? " • Fly" : "";
      this.modeBadge.textContent = (isSurv ? "Survival" : "Creative") + flyLabel;
      this.modeBadge.classList.toggle("flying", this.player.flying);
      this.modeBadge.classList.toggle("survival", isSurv);
      this.survivalBars.classList.toggle("hidden", !isSurv);
    }

    renderHotbar() {
      const inv = this.player.inventory;
      this.hotbarEl.innerHTML = "";

      for (let i = 0; i < 9; i++) {
        const slotItem = inv.getSlot(i);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "hotbar-slot" + (i === inv.selectedSlot ? " active" : "");

        const num = document.createElement("span");
        num.className = "slot-num";
        num.textContent = String(i + 1);
        btn.appendChild(num);

        if (slotItem) {
          const def = MC.ITEM_DEF[slotItem.id];
          btn.title = def ? def.name : "";
          const img = document.createElement("img");
          img.src = this.getIconURL(slotItem.id);
          img.alt = def ? def.name : "";
          btn.appendChild(img);

          if (slotItem.count > 1) {
            const cnt = document.createElement("span");
            cnt.className = "slot-count";
            cnt.textContent = String(slotItem.count);
            btn.appendChild(cnt);
          }
        }

        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          inv.selectSlot(i);
          this.renderHotbar();
        });
        this.hotbarEl.appendChild(btn);
      }

      const sel = inv.getSelectedItem();
      const def = sel ? MC.ITEM_DEF[sel.id] : null;
      this.selectedLabel.textContent = def ? def.name : "Empty Hand";
    }

    updateSurvivalBars() {
      if (this.player.gameMode !== "survival") return;
      const airInt = Math.ceil(this.player.air);
      const sig = `${this.player.health}|${this.player.hunger}|${airInt}`;
      if (sig === this.lastStatSig) return;
      this.lastStatSig = sig;

      // Hearts (10 icons = 20 HP)
      let heartsHTML = "";
      for (let i = 0; i < 10; i++) {
        const hp = this.player.health - i * 2;
        const cls = hp >= 2 ? "full" : hp === 1 ? "half" : "empty";
        heartsHTML += `<span class="stat-icon heart ${cls}"></span>`;
      }
      this.heartsRow.innerHTML = heartsHTML;

      // Hunger (10 icons = 20 Hunger)
      let hungerHTML = "";
      for (let i = 0; i < 10; i++) {
        const h = this.player.hunger - i * 2;
        const cls = h >= 2 ? "full" : h === 1 ? "half" : "empty";
        hungerHTML += `<span class="stat-icon hunger ${cls}"></span>`;
      }
      this.hungerRow.innerHTML = hungerHTML;

      // Air bubbles (visible when < 20)
      if (airInt < 20) {
        this.airRow.classList.remove("hidden");
        let airHTML = "";
        for (let i = 0; i < 10; i++) {
          const a = airInt - i * 2;
          const cls = a >= 1 ? "full" : "empty";
          airHTML += `<span class="stat-icon bubble ${cls}"></span>`;
        }
        this.airRow.innerHTML = airHTML;
      } else {
        this.airRow.classList.add("hidden");
      }
    }

    updateFrameHUD(targetHit, entityHit, underwater) {
      this.underwaterTint.classList.toggle("active", underwater);
      this.hurtTint.classList.toggle("active", this.player.hurtFlashTimer > 0);

      // Mining progress bar
      if (this.player.mining && this.player.miningProgress > 0.01) {
        this.miningWrap.classList.remove("hidden");
        this.miningFill.style.width = `${Math.min(100, this.player.miningProgress * 100)}%`;
      } else {
        this.miningWrap.classList.add("hidden");
      }

      // Contextual interact prompt (Villager / Chest / Crafting Table)
      let prompt = "";
      if (entityHit && entityHit.entity.type === "villager") {
        prompt = `Right-Click to Trade with ${entityHit.entity.name}`;
      } else if (entityHit && entityHit.entity.type === "zombie") {
        prompt = `Zombie (${Math.ceil(entityHit.entity.health)}/${entityHit.entity.maxHealth} HP)`;
      } else if (entityHit && entityHit.entity.type === "golem") {
        prompt = `Iron Golem (${Math.ceil(entityHit.entity.health)}/${entityHit.entity.maxHealth} HP)`;
      } else if (targetHit) {
        const def = MC.BLOCK_DEF[targetHit.blockId];
        if (def && def.interactive === "chest") prompt = "Right-Click to Open Chest";
        else if (def && def.interactive === "craft") prompt = "Right-Click to Open Crafting";
        else if (def && def.interactive === "tnt") prompt = "Right-Click to Ignite TNT";
      }
      if (prompt && this.player.pointerLocked && !this.activeModal) {
        this.promptEl.textContent = prompt;
        this.promptEl.classList.remove("hidden");
      } else {
        this.promptEl.classList.add("hidden");
      }

      // Nearest village compass badge
      if (this.world.villages.length > 0) {
        const v = this.world.villages[0];
        const dx = v.x - this.player.x;
        const dz = v.z - this.player.z;
        const dist = Math.round(Math.hypot(dx, dz));
        if (dist <= 15) {
          this.villageBadge.textContent = `In ${v.name}`;
        } else {
          const dirNS = dz < -5 ? "N" : dz > 5 ? "S" : "";
          const dirEW = dx > 5 ? "E" : dx < -5 ? "W" : "";
          this.villageBadge.textContent = `Village: ${dist}m ${dirNS}${dirEW}`;
        }
      }

      // Death overlay
      if (this.player.isDead) {
        if (this.activeModal) this.closeModal(false);
        if (document.pointerLockElement) document.exitPointerLock();
        this.deathReasonEl.textContent = `Defeated by ${this.player.deathReason}`;
        this.deathOverlay.classList.remove("hidden");
      } else {
        this.deathOverlay.classList.add("hidden");
      }

      this.updateSurvivalBars();
    }

    updateCursorItem() {
      if (!this.heldStack) {
        this.cursorItemEl.classList.add("hidden");
        return;
      }
      this.cursorItemEl.classList.remove("hidden");
      this.cursorItemEl.innerHTML = `<img src="${this.getIconURL(this.heldStack.id)}" alt="" />${
        this.heldStack.count > 1 ? `<span class="slot-count">${this.heldStack.count}</span>` : ""
      }`;
    }

    returnHeldStack() {
      if (!this.heldStack) return;
      this.player.inventory.addItem(this.heldStack.id, this.heldStack.count);
      this.heldStack = null;
      this.updateCursorItem();
    }

    openInventory() {
      this.activeModal = "inventory";
      this.activeChestPos = null;
      this.activeVillager = null;
      if (document.pointerLockElement) document.exitPointerLock();
      this.menuOverlay.classList.add("hidden");
      this.modalOverlay.classList.remove("hidden");
      this.modalTitle.textContent = "Inventory & Crafting";
      this.renderActiveModal();
    }

    openChest(pos) {
      this.activeModal = "chest";
      this.activeChestPos = pos;
      this.activeVillager = null;
      if (document.pointerLockElement) document.exitPointerLock();
      this.menuOverlay.classList.add("hidden");
      this.modalOverlay.classList.remove("hidden");
      this.modalTitle.textContent = `Chest (${pos.join(", ")})`;
      this.renderActiveModal();
    }

    openVillager(villager) {
      this.activeModal = "villager";
      this.activeVillager = villager;
      this.activeChestPos = null;
      if (document.pointerLockElement) document.exitPointerLock();
      this.menuOverlay.classList.add("hidden");
      this.modalOverlay.classList.remove("hidden");
      this.modalTitle.textContent = `Trade — ${villager.name}`;
      this.renderActiveModal();
    }

    openMods(fromMenu) {
      this.activeModal = "mods";
      this.modsReturnToMenu = !!fromMenu;
      this.activeChestPos = null;
      this.activeVillager = null;
      if (document.pointerLockElement) document.exitPointerLock();
      this.menuOverlay.classList.add("hidden");
      this.modalOverlay.classList.remove("hidden");
      this.modalTitle.textContent = "Mods & Add-ons";
      this.modalCloseBtn.textContent = fromMenu ? "Back to Title" : "Close (Esc)";
      this.renderActiveModal();
    }

    closeModal(resumePlay) {
      this.returnHeldStack();
      const returnToMenu = this.activeModal === "mods" && this.modsReturnToMenu;
      this.activeModal = null;
      this.modsReturnToMenu = false;
      this.activeChestPos = null;
      this.activeVillager = null;
      this.modalCloseBtn.textContent = "Close (E)";
      this.modalOverlay.classList.add("hidden");
      this.renderHotbar();
      this.updateModsButton();
      if (returnToMenu) {
        this.menuOverlay.classList.remove("hidden");
      } else if (resumePlay && this.onResumeRequest && !this.player.isDead) {
        this.onResumeRequest();
      }
    }

    createSlotElement(slotsArray, index, shiftTargetArray) {
      const item = slotsArray[index];
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = "inv-slot";
      if (item) {
        const def = MC.ITEM_DEF[item.id];
        cell.title = def ? `${def.name} (${item.count})` : "";
        const img = document.createElement("img");
        img.src = this.getIconURL(item.id);
        img.alt = def ? def.name : "";
        cell.appendChild(img);
        if (item.count > 1) {
          const cnt = document.createElement("span");
          cnt.className = "slot-count";
          cnt.textContent = String(item.count);
          cell.appendChild(cnt);
        }
      }

      cell.addEventListener("mousedown", (e) => {
        e.preventDefault();
        // Shift-click quick move
        if (e.shiftKey && shiftTargetArray && slotsArray[index]) {
          MC.transferSlot(slotsArray, index, shiftTargetArray);
          this.renderActiveModal();
          this.renderHotbar();
          return;
        }

        const slot = slotsArray[index];
        const rightClick = e.button === 2;

        if (!this.heldStack) {
          if (!slot) return;
          if (rightClick && slot.count > 1) {
            const half = Math.ceil(slot.count / 2);
            this.heldStack = { id: slot.id, count: half };
            slot.count -= half;
          } else {
            this.heldStack = { id: slot.id, count: slot.count };
            slotsArray[index] = null;
          }
        } else {
          const maxStack = this.player.inventory.getMaxStack(this.heldStack.id);
          if (!slot) {
            const dropCount = rightClick ? 1 : this.heldStack.count;
            slotsArray[index] = { id: this.heldStack.id, count: dropCount };
            this.heldStack.count -= dropCount;
            if (this.heldStack.count <= 0) this.heldStack = null;
          } else if (slot.id === this.heldStack.id && slot.count < maxStack) {
            const dropCount = rightClick ? 1 : this.heldStack.count;
            const take = Math.min(dropCount, maxStack - slot.count);
            slot.count += take;
            this.heldStack.count -= take;
            if (this.heldStack.count <= 0) this.heldStack = null;
          } else if (!rightClick) {
            const tmp = { id: slot.id, count: slot.count };
            slotsArray[index] = { id: this.heldStack.id, count: this.heldStack.count };
            this.heldStack = tmp;
          }
        }

        this.updateCursorItem();
        this.renderActiveModal();
        this.renderHotbar();
      });

      cell.addEventListener("contextmenu", (e) => e.preventDefault());
      return cell;
    }

    buildPlayerInventorySection(shiftTargetArray) {
      const inv = this.player.inventory;
      const wrap = document.createElement("div");
      wrap.className = "inv-section";

      const lbl1 = document.createElement("div");
      lbl1.className = "section-label";
      lbl1.textContent = "Backpack (Click to move, Right-Click to split, Shift-Click to transfer)";
      wrap.appendChild(lbl1);

      const grid = document.createElement("div");
      grid.className = "slot-grid";
      for (let i = 9; i < 36; i++) {
        grid.appendChild(this.createSlotElement(inv.slots, i, shiftTargetArray));
      }
      wrap.appendChild(grid);

      const lbl2 = document.createElement("div");
      lbl2.className = "section-label";
      lbl2.textContent = "Hotbar (Keys 1–9)";
      wrap.appendChild(lbl2);

      const hotGrid = document.createElement("div");
      hotGrid.className = "slot-grid";
      for (let i = 0; i < 9; i++) {
        hotGrid.appendChild(this.createSlotElement(inv.slots, i, shiftTargetArray));
      }
      wrap.appendChild(hotGrid);
      return wrap;
    }

    renderActiveModal() {
      this.modalBody.innerHTML = "";
      const inv = this.player.inventory;

      if (this.activeModal === "inventory") {
        const layout = document.createElement("div");
        layout.className = "inventory-layout";

        const left = document.createElement("div");
        left.appendChild(this.buildPlayerInventorySection(null));

        if (this.player.gameMode === "creative") {
          const cLbl = document.createElement("div");
          cLbl.className = "section-label";
          cLbl.textContent = "Creative Palette (Click to grab stack)";
          left.appendChild(cLbl);

          const cGrid = document.createElement("div");
          cGrid.className = "slot-grid creative-grid";
          MC.getCreativeCatalog(this.mods).forEach((id) => {
            const def = MC.ITEM_DEF[id];
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "inv-slot";
            btn.title = `Take ${def.name}`;
            btn.innerHTML = `<img src="${this.getIconURL(id)}" alt="${def.name}" />`;
            btn.addEventListener("click", () => {
              inv.addItem(id, inv.getMaxStack(id));
              this.renderActiveModal();
              this.renderHotbar();
            });
            cGrid.appendChild(btn);
          });
          left.appendChild(cGrid);
        }

        const right = document.createElement("div");
        right.className = "craft-panel";
        const craftTitle = document.createElement("div");
        craftTitle.className = "section-label";
        craftTitle.textContent = "Crafting Recipes";
        right.appendChild(craftTitle);

        const list = document.createElement("div");
        list.className = "recipe-list";
        MC.RECIPES.forEach((rec) => {
          if (rec.modKey && this.mods && !this.mods.state[rec.modKey]) return;
          const can = inv.canCraft(rec);
          const outDef = MC.ITEM_DEF[rec.output.id];
          const row = document.createElement("button");
          row.type = "button";
          row.className = "recipe-row" + (can ? " craftable" : " locked");
          row.disabled = !can;

          const ingText = rec.ingredients
            .map((ing) => `${ing.count}× ${MC.ITEM_DEF[ing.id].name}`)
            .join(" + ");

          row.innerHTML = `
            <img src="${this.getIconURL(rec.output.id)}" alt="${outDef.name}" />
            <div class="recipe-info">
              <div class="recipe-name">${rec.output.count}× ${outDef.name}</div>
              <div class="recipe-cost">${ingText}</div>
            </div>
          `;
          row.addEventListener("click", () => {
            if (inv.craft(rec)) {
              this.showToast(`Crafted ${rec.output.count}× ${outDef.name}`);
              this.renderActiveModal();
              this.renderHotbar();
            }
          });
          list.appendChild(row);
        });
        right.appendChild(list);

        layout.appendChild(left);
        layout.appendChild(right);
        this.modalBody.appendChild(layout);
      } else if (this.activeModal === "chest" && this.activeChestPos) {
        const [cx, cy, cz] = this.activeChestPos;
        const chestSlots = this.world.getChest(cx, cy, cz);

        const topBar = document.createElement("div");
        topBar.className = "chest-header-row";
        const lbl = document.createElement("div");
        lbl.className = "section-label";
        lbl.textContent = "Chest Storage (27 Slots)";
        const takeAllBtn = document.createElement("button");
        takeAllBtn.type = "button";
        takeAllBtn.className = "mc-btn small primary";
        takeAllBtn.textContent = "Take All";
        takeAllBtn.addEventListener("click", () => {
          for (let i = 0; i < chestSlots.length; i++) {
            if (chestSlots[i]) MC.transferSlot(chestSlots, i, inv.slots);
          }
          this.renderActiveModal();
          this.renderHotbar();
        });
        topBar.appendChild(lbl);
        topBar.appendChild(takeAllBtn);
        this.modalBody.appendChild(topBar);

        const chestGrid = document.createElement("div");
        chestGrid.className = "slot-grid";
        for (let i = 0; i < 27; i++) {
          chestGrid.appendChild(this.createSlotElement(chestSlots, i, inv.slots));
        }
        this.modalBody.appendChild(chestGrid);
        this.modalBody.appendChild(this.buildPlayerInventorySection(chestSlots));
      } else if (this.activeModal === "villager" && this.activeVillager) {
        const prof = this.activeVillager.profession;
        const intro = document.createElement("p");
        intro.className = "trade-intro";
        intro.textContent = `"Welcome to Oakbrook Village! Trade your goods or emeralds below."`;
        this.modalBody.appendChild(intro);

        const list = document.createElement("div");
        list.className = "trade-list";
        (prof ? prof.trades : []).forEach((tr) => {
          const costDef = MC.ITEM_DEF[tr.costId];
          const rewardDef = MC.ITEM_DEF[tr.rewardId];
          const hasEnough = inv.countItem(tr.costId) >= tr.costCount;

          const row = document.createElement("div");
          row.className = "trade-row";
          row.innerHTML = `
            <div class="trade-side">
              <img src="${this.getIconURL(tr.costId)}" alt="" />
              <span>${tr.costCount}× ${costDef.name}</span>
            </div>
            <span class="trade-arrow">→</span>
            <div class="trade-side">
              <img src="${this.getIconURL(tr.rewardId)}" alt="" />
              <span>${tr.rewardCount}× ${rewardDef.name}</span>
            </div>
          `;

          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "mc-btn small" + (hasEnough ? " primary" : "");
          btn.disabled = !hasEnough;
          btn.textContent = hasEnough ? "Trade" : "Need Items";
          btn.addEventListener("click", () => {
            if (inv.countItem(tr.costId) >= tr.costCount) {
              inv.removeItem(tr.costId, tr.costCount);
              inv.addItem(tr.rewardId, tr.rewardCount);
              this.showToast(`Traded for ${tr.rewardCount}× ${rewardDef.name}!`);
              this.renderActiveModal();
              this.renderHotbar();
            }
          });
          row.appendChild(btn);
          list.appendChild(row);
        });
        this.modalBody.appendChild(list);
      } else if (this.activeModal === "mods" && this.mods) {
        const intro = document.createElement("p");
        intro.className = "mods-intro";
        intro.textContent =
          "Toggle mods on or off anytime. Click Give Kit to add Spawn Eggs, TNT, or Magic Gadgets straight into your inventory!";
        this.modalBody.appendChild(intro);

        const modEntries = [
          {
            key: "spawnEggs",
            title: "Spawn Eggs Pack",
            desc: "Right-click blocks to spawn Villagers, Sheep, Zombies, or a protective Iron Golem!",
            icons: [MC.ITEM.EGG_VILLAGER, MC.ITEM.EGG_SHEEP, MC.ITEM.EGG_ZOMBIE, MC.ITEM.EGG_GOLEM],
            kitLabel: "Give Spawn Eggs",
          },
          {
            key: "tntMod",
            title: "TNT & Explosives",
            desc: "Place TNT blocks and right-click to ignite chain-reacting craters (craftable with Sand + Coal).",
            icons: [MC.BLOCK.TNT],
            kitLabel: "Give 16× TNT",
          },
          {
            key: "magicGadgets",
            title: "Magic & Gadgets",
            desc: "Teleport Pearls (warp 28m), Lightning Wand (sky strike), and bouncy Slime Blocks!",
            icons: [MC.ITEM.ENDER_PEARL, MC.ITEM.LIGHTNING_WAND, MC.BLOCK.SLIME],
            kitLabel: "Give Magic Kit",
          },
          {
            key: "lowGravity",
            title: "Moon Gravity",
            desc: "Low 0.38× gravity for floaty moon jumps and zero fall damage.",
          },
          {
            key: "superSpeed",
            title: "Super Speed",
            desc: "1.85× faster walking and sprinting across the world.",
          },
          {
            key: "superJump",
            title: "Super Jump",
            desc: "Leap over houses and trees in a single jump.",
          },
          {
            key: "instantMine",
            title: "Instant Mine",
            desc: "Break any block in one click even in Survival Mode.",
          },
          {
            key: "godMode",
            title: "God Mode",
            desc: "Invincible health, infinite hunger, and unlimited underwater air in Survival.",
          },
        ];

        const grid = document.createElement("div");
        grid.className = "mods-grid";

        modEntries.forEach((m) => {
          const isOn = !!this.mods.state[m.key];
          const card = document.createElement("div");
          card.className = "mod-card" + (isOn ? " enabled" : "");

          const head = document.createElement("div");
          head.className = "mod-card-head";
          const title = document.createElement("div");
          title.className = "mod-card-title";
          title.textContent = m.title;

          const pill = document.createElement("button");
          pill.type = "button";
          pill.className = "mod-toggle-pill" + (isOn ? " on" : "");
          pill.textContent = isOn ? "ON" : "OFF";
          pill.addEventListener("click", () => {
            this.mods.toggle(m.key);
            this.updateModsButton();
            this.renderActiveModal();
          });

          head.appendChild(title);
          head.appendChild(pill);
          card.appendChild(head);

          const desc = document.createElement("div");
          desc.className = "mod-card-desc";
          desc.textContent = m.desc;
          card.appendChild(desc);

          if (m.icons && m.icons.length > 0) {
            const iconRow = document.createElement("div");
            iconRow.className = "mod-card-icons";
            m.icons.forEach((id) => {
              const img = document.createElement("img");
              img.src = this.getIconURL(id);
              img.alt = MC.ITEM_DEF[id].name;
              img.title = MC.ITEM_DEF[id].name;
              iconRow.appendChild(img);
            });
            card.appendChild(iconRow);
          }

          if (m.kitLabel) {
            const actions = document.createElement("div");
            actions.className = "mod-card-actions";
            const kitBtn = document.createElement("button");
            kitBtn.type = "button";
            kitBtn.className = "mc-btn small primary";
            kitBtn.textContent = m.kitLabel;
            kitBtn.addEventListener("click", () => {
              if (!this.mods.state[m.key]) this.mods.toggle(m.key);
              const msg = this.mods.giveKit(inv, m.key);
              this.showToast(msg);
              this.renderHotbar();
              this.updateModsButton();
              this.renderActiveModal();
            });
            actions.appendChild(kitBtn);
            card.appendChild(actions);
          }

          grid.appendChild(card);
        });
        this.modalBody.appendChild(grid);

        // Sky Atmosphere Selector
        const skyLbl = document.createElement("div");
        skyLbl.className = "section-label";
        skyLbl.textContent = "Sky Atmosphere Mod";
        this.modalBody.appendChild(skyLbl);

        const skyRow = document.createElement("div");
        skyRow.className = "sky-theme-row";
        Object.keys(MC.SKY_THEMES).forEach((themeKey) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "mc-btn small" + (this.mods.state.skyTheme === themeKey ? " active" : "");
          btn.textContent = MC.SKY_THEMES[themeKey].name;
          btn.addEventListener("click", () => {
            this.mods.setSkyTheme(themeKey);
            this.updateModsButton();
            this.renderActiveModal();
          });
          skyRow.appendChild(btn);
        });
        this.modalBody.appendChild(skyRow);

        // Bottom quick actions
        const footer = document.createElement("div");
        footer.className = "mods-footer";

        const allKitBtn = document.createElement("button");
        allKitBtn.type = "button";
        allKitBtn.className = "mc-btn small mod-btn";
        allKitBtn.textContent = "Give All Mod Items (Eggs + TNT + Magic)";
        allKitBtn.addEventListener("click", () => {
          ["spawnEggs", "tntMod", "magicGadgets"].forEach((k) => {
            if (!this.mods.state[k]) this.mods.toggle(k);
            this.mods.giveKit(inv, k);
          });
          this.showToast("Added Spawn Eggs, TNT & Magic Gadgets to Inventory!");
          this.renderHotbar();
          this.updateModsButton();
          this.renderActiveModal();
        });

        const playNowBtn = document.createElement("button");
        playNowBtn.type = "button";
        playNowBtn.className = "mc-btn small primary";
        playNowBtn.textContent = "Play World";
        playNowBtn.addEventListener("click", () => {
          this.modsReturnToMenu = false;
          this.closeModal(true);
        });

        footer.appendChild(allKitBtn);
        footer.appendChild(playNowBtn);
        this.modalBody.appendChild(footer);
      }
    }
  }

  MC.UI = UI;
})(window);
