(function (global) {
  "use strict";

  const MC = (global.MC = global.MC || {});

  class Inventory {
    constructor(size) {
      this.size = size || 36; // 0..8 hotbar, 9..35 main backpack
      this.slots = new Array(this.size).fill(null);
      this.selectedSlot = 0;
    }

    getSlot(idx) {
      return this.slots[idx] || null;
    }

    setSlot(idx, item) {
      if (idx < 0 || idx >= this.size) return;
      this.slots[idx] = item && item.count > 0 ? { id: item.id, count: item.count } : null;
    }

    getSelectedItem() {
      return this.slots[this.selectedSlot] || null;
    }

    selectSlot(index) {
      this.selectedSlot = ((index % 9) + 9) % 9;
    }

    getMaxStack(itemId) {
      const def = MC.ITEM_DEF[itemId];
      return def && def.maxStack ? def.maxStack : 64;
    }

    addItem(itemId, count) {
      if (!MC.ITEM_DEF[itemId] || count <= 0) return 0;
      let remaining = count;
      const maxStack = this.getMaxStack(itemId);

      // 1. Fill existing stacks
      for (let i = 0; i < this.size && remaining > 0; i++) {
        const s = this.slots[i];
        if (s && s.id === itemId && s.count < maxStack) {
          const take = Math.min(remaining, maxStack - s.count);
          s.count += take;
          remaining -= take;
        }
      }

      // 2. Fill empty slots
      for (let i = 0; i < this.size && remaining > 0; i++) {
        if (!this.slots[i]) {
          const take = Math.min(remaining, maxStack);
          this.slots[i] = { id: itemId, count: take };
          remaining -= take;
        }
      }

      return count - remaining;
    }

    countItem(itemId) {
      let total = 0;
      for (let i = 0; i < this.size; i++) {
        const s = this.slots[i];
        if (s && s.id === itemId) total += s.count;
      }
      return total;
    }

    removeItem(itemId, count) {
      let remaining = count;
      for (let i = this.size - 1; i >= 0 && remaining > 0; i--) {
        const s = this.slots[i];
        if (s && s.id === itemId) {
          const take = Math.min(remaining, s.count);
          s.count -= take;
          remaining -= take;
          if (s.count <= 0) this.slots[i] = null;
        }
      }
      return remaining === 0;
    }

    consumeSelected(count) {
      const s = this.slots[this.selectedSlot];
      if (!s) return false;
      const amt = count || 1;
      if (s.count < amt) return false;
      s.count -= amt;
      if (s.count <= 0) this.slots[this.selectedSlot] = null;
      return true;
    }

    canCraft(recipe) {
      for (let i = 0; i < recipe.ingredients.length; i++) {
        const ing = recipe.ingredients[i];
        if (this.countItem(ing.id) < ing.count) return false;
      }
      return true;
    }

    craft(recipe) {
      if (!this.canCraft(recipe)) return false;
      for (let i = 0; i < recipe.ingredients.length; i++) {
        const ing = recipe.ingredients[i];
        this.removeItem(ing.id, ing.count);
      }
      this.addItem(recipe.output.id, recipe.output.count);
      return true;
    }

    loadSurvivalStarter() {
      this.slots.fill(null);
      this.addItem(MC.ITEM.WOOD_PICKAXE, 1);
      this.addItem(MC.ITEM.WOOD_SWORD, 1);
      this.addItem(MC.ITEM.WATER_BUCKET, 1);
      this.addItem(MC.BLOCK.OAK_PLANKS, 16);
      this.addItem(MC.BLOCK.COBBLESTONE, 12);
      this.addItem(MC.BLOCK.TORCH, 8);
      this.addItem(MC.BLOCK.CHEST, 1);
      this.addItem(MC.ITEM.APPLE, 6);
      this.addItem(MC.ITEM.EMERALD, 3);
      this.selectedSlot = 0;
    }

    loadCreativeStarter() {
      this.slots.fill(null);
      const hotbar = [
        MC.BLOCK.GRASS,
        MC.BLOCK.COBBLESTONE,
        MC.BLOCK.OAK_PLANKS,
        MC.BLOCK.OAK_LOG,
        MC.BLOCK.BRICK,
        MC.BLOCK.GLASS,
        MC.BLOCK.CHEST,
        MC.BLOCK.TORCH,
        MC.ITEM.WATER_BUCKET,
      ];
      hotbar.forEach((id, i) => {
        this.slots[i] = { id, count: this.getMaxStack(id) };
      });
      this.selectedSlot = 0;
    }
  }

  // Helper for moving items between two slot arrays (inventory <-> chest)
  function transferSlot(fromSlots, fromIdx, toSlots) {
    const item = fromSlots[fromIdx];
    if (!item) return false;
    const originalCount = item.count;
    const def = MC.ITEM_DEF[item.id];
    const maxStack = def && def.maxStack ? def.maxStack : 64;
    let remaining = originalCount;

    for (let i = 0; i < toSlots.length && remaining > 0; i++) {
      const dst = toSlots[i];
      if (dst && dst.id === item.id && dst.count < maxStack) {
        const take = Math.min(remaining, maxStack - dst.count);
        dst.count += take;
        remaining -= take;
      }
    }
    for (let i = 0; i < toSlots.length && remaining > 0; i++) {
      if (!toSlots[i]) {
        const take = Math.min(remaining, maxStack);
        toSlots[i] = { id: item.id, count: take };
        remaining -= take;
      }
    }

    if (remaining === 0) {
      fromSlots[fromIdx] = null;
    } else {
      item.count = remaining;
    }
    return remaining < originalCount;
  }

  MC.Inventory = Inventory;
  MC.transferSlot = transferSlot;
})(window);
