import { planetPoint } from "./landscape.js";
import { distance } from "./planet.js";
import { scatterLoot } from "./world.js";

// Buckets in Cartesian planet space stay adjacent at the date line and poles.
// A geodesic disk fits inside the cube used for the coarse query.
export function spatial(items, size = 16) {
  const bins = new Map();
  const key = (x, y, z) => x * 65536 + y * 256 + z;
  for (const item of items) {
    const [x, y, z] = planetPoint(item.x, item.z);
    const id = key(
      Math.floor(x / size),
      Math.floor(y / size),
      Math.floor(z / size),
    );
    if (!bins.has(id)) bins.set(id, []);
    bins.get(id).push(item);
  }
  return (point, radius) => {
    const [x, y, z] = planetPoint(point.x, point.z);
    const found = [];
    for (
      let i = Math.floor((x - radius) / size);
      i <= Math.floor((x + radius) / size);
      i++
    )
      for (
        let j = Math.floor((y - radius) / size);
        j <= Math.floor((y + radius) / size);
        j++
      )
        for (
          let k = Math.floor((z - radius) / size);
          k <= Math.floor((z + radius) / size);
          k++
        ) {
          const items = bins.get(key(i, j, k));
          if (!items) continue;
          for (const item of items)
            if (distance(point, item) <= radius) found.push(item);
        }
    return found;
  };
}
// Only visited piles need loose meshes or inventory. A deterministic seed
// plus a bitmask of taken items is sufficient to rebuild a saved pile.
export function deposits(piles) {
  const chunks = spatial(piles);
  const items = new Map();
  function parts(pile) {
    if (pile.empty) return [];
    if (!items.has(pile.id)) {
      const pieces = scatterLoot(
        pile,
        pile.seed ?? 235 + pile.id,
        pile.base ?? 10000 + pile.id * 24,
      ).filter((item, i) => !((pile.removed || 0) & (1 << i)));
      items.set(pile.id, pieces);
    }
    return items.get(pile.id);
  }
  function nearLoot(p, r) {
    return chunks(p, r + 3).flatMap(parts);
  }
  function take(item) {
    const pile = piles[item.pile],
      list = parts(pile);
    const i = list.indexOf(item);
    if (i < 0) return false;
    list.splice(i, 1);
    const index = item.id - (pile.base ?? 10000 + pile.id * 24);
    pile.removed = (pile.removed || 0) | (1 << index);
    return true;
  }
  function restock(pile, seed, base) {
    items.delete(pile.id);
    Object.assign(pile, { seed, base, remaining: pile.count });
    delete pile.empty;
    delete pile.removed;
  }
  return { nearLoot, nearPiles: chunks, parts, take, restock };
}
