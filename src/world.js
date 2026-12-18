import {
  planetRadius,
  circumference,
  distance,
  offset,
  rng,
  zones,
  nearest,
  lakes,
} from "./planet.js";

// The same footprints drive both terrain grading and the obstacle exclusion zones.
export const clearings = [
  [1, 0, 10.8, 0.24],
  [18, -7, 6, 3.7],
  [-22, -19, 7, 4.75],
  [-6, 19, 6, 0.65],
  [-26, -4, 7.8, 1.3],
  [29, 7, 7, 1.05],
  [61.5, -20, 7.2, 4.45],
  [-64, -12, 7.5, 1.5],
  [91, 17, 7.5, 1.85],
  [108, -4, 6.5, 1.35],
  [-37, 34, 7.4, 1.7],
  [-5, -30, 8, 4.55],
].map(([x, z, r, height]) => ({ x, z, r, height }));

export const heaps = [
  {
    model: "salvagePod",
    contents: ["cell", "tin", "scrap", "cell", "scrap"],
    tint: 0x42e8ec,
  },
  {
    model: "tyreYard",
    contents: ["rim", "scrap", "rim", "sack", "tin"],
    tint: 0xffac43,
  },
  {
    model: "compost",
    contents: ["peel", "sack", "peel", "tin", "sack"],
    tint: 0xace348,
  },
  {
    model: "hull",
    contents: ["scrap", "rim", "tin", "scrap", "sack"],
    tint: 0xff7744,
  },
  {
    model: "heap",
    contents: ["sack", "scrap", "peel", "tin", "rim"],
    tint: 0xaacd54,
  },
];

export function pileData(id, type, size) {
  const count = [6, 10, 15, 21][size],
    scale = [0.68, 0.9, 1.12, 1.4][size];
  return {
    id,
    type,
    kind: "heap",
    s: scale,
    r: 1.48 * scale,
    count,
    remaining: count,
  };
}

export function generateWorld() {
  const random = rng(42875),
    pick = (list) => list[Math.floor(random() * list.length)];
  const decor = [],
    solid = [],
    piles = [];
  function add(kind, x, z, s = 1, rot = 0, r = 0, lean = 0) {
    const item = { kind, x, z, s, rot, r, lean };
    decor.push(item);
    if (r) solid.push(item);
  }
  function heap(x, z, type, size) {
    piles.push({
      ...pileData(piles.length, type, size),
      x,
      z,
      rot: random() * Math.PI * 2,
    });
  }
  // Starter deposits sit along the paths, leaving the central building site clear.
  heap(4.15, -3.95, 0, 1);
  heap(-5.68, 4.12, 1, 2);
  heap(8.55, 3.45, 2, 0);
  heap(-1.8, -12.9, 3, 3);
  heap(-9.4, -2.85, 4, 1);
  add("wreck", -8.55, -9.7, 1.21, 0.65, 2.23, -0.98);
  add("flag", -6.5, -8.4, 0.91, -0.34, 0.19);
  add("shroom", 9.9, -9.8, 0.95, -0.53, 0.8);
  add("sprout", 8.6, -9, 1.15);
  add("tree", 12.8, -2, 1.03, -0.6, 0.59);
  add("tree", -13.7, -3.8, 1.02, 2.53, 0.67);
  add("tree", 3.82, -13.18, 1.02, 0.81, 0.63);
  add("tree", -8.4, 12.48, 0.96, 0.45, 0.55);
  add("shroom", 7.3, 10.63, 1.08, -0.29, 0.55);
  add("coral", -10.62, 1.3, 0.76, 0.36, 0.45);
  add("rock", -11.12, -0.26, 1.27, 0.45, 0.82);
  add("rock", 12.85, 2, 1.32, 0.45, 0.92);
  for (let i = 0; i < 14; i++) {
    const x = -13 + 2 * i;
    if (Math.abs(x) < 4 || i % 3 === 1) continue;
    add(
      i % 4 === 0 ? "fir" : "crag",
      x,
      -15.68 + 1.34 * Math.cos(x * 0.43),
      0.55 + random() * 0.58,
      random() * 4,
      1.12,
    );
  }
  for (const { kind, x, z, id } of zones.slice(1))
    add(
      kind,
      x,
      z,
      [0, 2.04, 2.25, 2.61, 1.87, 1.586, 2.25][id],
      -0.44,
      [0, 2.28, 1.34, 1, 2.05, 4, 1.13][id],
    );
  const point = () => ({
    x: (random() - 0.5) * circumference,
    z: planetRadius * Math.asin(random() * 2 - 1),
  });
  const overlaps = (p, group, r) =>
    group.some(
      (item) =>
        Math.abs(item.z - p.z) < r + item.r && distance(p, item) < item.r + r,
    );
  const open = (p, r) =>
    !(Math.abs(p.x) < 14 && Math.abs(p.z) < 16) &&
    ![clearings, solid, lakes, piles].some((group) => overlaps(p, group, r));
  for (let i = 0; i < 350; i++) {
    const p = point(),
      size = pick([0, 1, 1, 2, 2, 3]);
    if (!open(p, 1.7 + size * 0.4)) continue;
    const localType = [4, 1, 2, 2, 0, 3, 0][nearest(p, zones).id];
    heap(p.x, p.z, random() < 0.53 ? localType : pick([0, 1, 2, 3, 4]), size);
  }
  const radius = {
    tree: 0.55,
    orchid: 0.55,
    thorn: 0.83,
    fir: 0.58,
    spire: 1.63,
    crag: 1.31,
    rock: 0.71,
    coral: 0.49,
    palm: 0.29,
    shroom: 0.5,
    car: 1.15,
    ship: 2.27,
    crystal: 0.55,
    worm: 0.33,
    dish: 0.53,
  };
  // Cluster the tall silhouettes into groves, leaving broad gaps between them.
  for (let i = 0; i < 188; i++) {
    const centre = point(),
      region = nearest(centre, zones).id;
    const cold = region === 4 || region === 5 || Math.abs(centre.z) > 45;
    const local = ["tree", "car", "shroom", "worm", "dish", "ship", "crystal"][
      region
    ];
    for (let j = 0; j < 3; j++) {
      const p = j
        ? offset(centre, 1.6 + random() * 3, random() * 6.28)
        : centre;
      let kind = pick([
        "rock",
        "tree",
        "tree",
        "sprout",
        "palm",
        "coral",
        "rock",
        "shroom",
        local,
        local,
      ]);
      if (cold && ["tree", "palm"].includes(kind)) kind = "fir";
      if (region === 6 && kind === "palm") kind = "thorn";
      if (region === 2 && kind === "tree") kind = "orchid";
      if (kind === "rock" && i % 3 === 0) kind = cold ? "spire" : "crag";
      if ((kind === "ship" || kind === "car" || kind === "mill") && j > 0)
        kind = "rock";
      const scale = (kind === "palm" ? 1.15 : 0.71) + random() * 0.55;
      const footprint = (radius[kind] || 0) * scale;
      if (open(p, Math.max(footprint + 0.26, 1.12)))
        add(kind, p.x, p.z, scale, random() * 4.4 - 2.2, footprint);
    }
  }
  return { decor, solid, piles };
}

export function scatterLoot(pile, seed, firstId) {
  const random = rng(seed),
    contents = heaps[pile.type].contents;
  return Array.from({ length: pile.count }, (_, i) => {
    const angle = random() * 6.28,
      radial = Math.sqrt(i / pile.count);
    return {
      ...offset(pile, pile.r * 0.91 * radial, angle),
      id: firstId + i,
      pile: pile.id,
      kind: i === 5 ? "cell" : contents[i % contents.length],
      rot: random() * 6.28,
      lean: random() - 0.5,
      s: 0.69 + random() * 0.42,
      y: Math.max(0, 0.66 - 0.7 * radial) * pile.s + random() * 0.148,
    };
  });
}
