/**
 * Sets (Brandon, Dec 17: "all the Halloween under a pumpkin label that you tap to expand"): what
 * goes together is kept in a drawer at her mirror, a picture on a tab (she can't read) that opens to
 * show what's in it. A drawer shows only if she owns something in it. The same for any kind of
 * thing she sorts this way (her shirts now, her umbrellas later): `wardrobe.sets.<kind>` is the
 * table, and each thing names the one set it's in.
 */

/** One set of a kind: its id, the mark its tab shows and the tab's colour (palette keys). */
export interface SetInfo {
  id: string;
  picture: string;
  colour: string;
}

/** A drawer: a set, and what she owns in it (in the order she got them). */
export interface Drawer {
  set: SetInfo;
  items: string[];
}

/**
 * Her drawers: each set (in the table's order) holding something she owns, with those things in the
 * order she got them. `setOf` says which set a thing is in.
 */
export function drawersOf(
  sets: readonly SetInfo[],
  owned: readonly string[],
  setOf: (item: string) => string,
): Drawer[] {
  return sets
    .map((set) => ({ set, items: owned.filter((item) => setOf(item) === set.id) }))
    .filter((drawer) => drawer.items.length > 0);
}

/**
 * Which drawer's open: the one she tapped, if she still has it; otherwise the one holding what she
 * wears now; otherwise the first. Null with no drawers.
 */
export function openDrawer(
  drawers: readonly Drawer[],
  chosen: string | null,
  wearing: string,
): Drawer | null {
  return (
    drawers.find((drawer) => drawer.set.id === chosen) ??
    drawers.find((drawer) => drawer.items.includes(wearing)) ??
    drawers[0] ??
    null
  );
}

/**
 * The drawers with something she hasn't seen: those (other than the open one) holding a thing not
 * in `seen` (what she's looked at so far, drawer by drawer). Pure; the picker remembers `seen`.
 */
export function freshDrawers(
  drawers: readonly Drawer[],
  seen: ReadonlyMap<string, ReadonlySet<string>>,
  open: string | null,
): Set<string> {
  const fresh = new Set<string>();
  for (const { set, items } of drawers) {
    if (set.id === open) continue;
    const known = seen.get(set.id);
    if (items.some((item) => !known?.has(item))) fresh.add(set.id);
  }
  return fresh;
}
