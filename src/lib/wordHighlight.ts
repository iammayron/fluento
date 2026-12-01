/**
 * Hovered, picked (word card) and playing (karaoke) words, painted with the CSS Custom Highlight API so they
 * look exactly like a native text selection: same height, same color, spaces between words included.
 * One highlight holds every slot, so overlapping ranges paint once instead of stacking darker.
 */
type Slot = "hover" | "picked" | "active";
const slots = new Map<Slot, Range>();

export function markWords(slot: Slot, target: Node | Range | null) {
  if (typeof CSS === "undefined" || !CSS.highlights) return;
  if (!target) slots.delete(slot);
  else if (target instanceof Range) slots.set(slot, target);
  else {
    const r = document.createRange();
    r.selectNodeContents(target);
    slots.set(slot, r);
  }
  CSS.highlights.set("word", new Highlight(...slots.values()));
}
