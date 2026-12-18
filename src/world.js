import {
  shoreRadius,
  groves,
  grovePoint,
  forestTrail,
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
  [-20, -20, 7, 4.75],
  [-7, 19.4, 6, 0.65],
  [-32, -32, 6.5, 1.3],
  [35, -4, 8.8, 2.4],
  [64, -23, 10.3, 4.45],
  [-86, -26, 8.7, 1.5],
  [86, -4, 11.5, 2.6],
  [139, 4, 10.5, 1.35],
  [-44, 38, 11.4, 1.7],
  [-5, -30, 8, 4.55],
  [-111, 41, 12, 3.6],
  [28, 98, 10, 3.3],
  [-64, 120, 12, 4.8],
  [-147, -9, 10, 2.3],
  [152, 37, 10, 1.8],
  [247, -96, 11, 4.2],
  [-295, -85, 10, 3.9],
  [405, 123, 12, 5.1],
  [102, -134, 12, 6.1],
  [-103, -112, 12, 2.2],
  [-7, 157, 11, 3.7],
  [232, 88, 11, 5.4],
].map(([x, z, r, height], i) => ({
  x: i < 6 ? x : x * 1.25,
  z: i < 6 ? z : z * 1.25,
  r,
  height,
}));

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

let template;
export function generateWorld() {
  // Immutable scenery can be reused by a second run. Only deposits deplete.
  if (template)
    return {
      decor: template.decor,
      solid: template.solid,
      piles: template.piles.map((p) => ({ ...p })),
    };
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
  // A wide, winding track separates the dense stands. Trees lean away
  // from the track, and gaps at each checkpoint make room to fight.
  for (const wood of groves) {
    const species = [
      ["fir", "tree", "fir", "pine"],
      ["palm", "amberTree", "tree", "amberTree"],
      ["orchid", "tree", "sprout", "orchid"],
      ["shroom", "shroom", "thorn", "tree"],
    ][wood.style];
    for (let i = 0; i < wood.r * 6; i++) {
      const along = (random() * 2 - 1) * wood.r,
        across = (random() * 2 - 1) * wood.r;
      if (
        Math.hypot(along, across) > wood.r ||
        Math.abs(across - forestTrail(wood, along)) < 3.55
      )
        continue;
      const q = grovePoint(wood, along, across);
      if (!open(q, 1.29)) continue;
      const size = 0.76 + random() * 0.73;
      add(
        pick(species),
        q.x,
        q.z,
        size,
        random() * 6.28,
        size * 0.48,
        across * 0.003,
      );
    }
    for (let i = -3; i <= 3; i++) {
      const along = wood.r * i * 0.28,
        across = forestTrail(wood, along);
      const q = grovePoint(wood, along, across + (i % 2 ? 4.4 : -4.4));
      if (open(q, 1.58)) heap(q.x, q.z, pick([0, 1, 3, 4]), 1);
    }
  }
  const onTrail = (p) => groves.some((w) => distance(p, w) < w.r);
  for (let i = 0; i < 1270; i++) {
    const p = point(),
      size = pick([0, 1, 1, 2, 2, 3]);
    if (onTrail(p) || !open(p, 1.7 + size * 0.4)) continue;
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
    lodge: 1.15,
    arch: 2.27,
    crystal: 0.55,
    worm: 0.33,
    idol: 0.63,
  };
  // Cluster the tall silhouettes into groves, leaving broad gaps between them.
  for (let i = 0; i < 1640; i++) {
    const centre = point(),
      region = nearest(centre, zones).id;
    const cold = region === 4 || region === 5 || Math.abs(centre.z) > 180;
    const local = [
      "tree",
      "lodge",
      "shroom",
      "worm",
      "idol",
      "arch",
      "crystal",
    ][region];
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
      if ((kind === "arch" || kind === "lodge" || kind === "idol") && j > 0)
        kind = "rock";
      const scale = (kind === "palm" ? 1.15 : 0.71) + random() * 0.55;
      const footprint = (radius[kind] || 0) * scale;
      if (!onTrail(p) && open(p, Math.max(footprint + 0.26, 1.12)))
        add(kind, p.x, p.z, scale, random() * 4.4 - 2.2, footprint);
    }
  }
  // A landmark on each approach makes the trail recognisable from both ends.
  const markers = [
    "mossArch",
    "lodge",
    "pearlFan",
    "stack2",
    "cap1",
    "arch",
    "idol",
    "crystal",
  ];
  for (const w of groves) {
    for (const end of [-1, 1]) {
      for (const side of [-1, 1]) {
        const a = end * w.r * 0.83,
          q = grovePoint(w, a, forestTrail(w, a) + side * 5.3);
        if (!open(q, 1.87)) continue;
        add(
          markers[w.id],
          q.x,
          q.z,
          end > 0 ? 1.23 : 1.77,
          w.axis + (end < 0 ? Math.PI : 0),
          1.1,
        );
        break;
      }
    }
  }
  for (const l of lakes) {
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094 + 2.4 * l.id + 0.45;
      const q = offset(l, shoreRadius(l, a) + 0.61, a);
      if (
        overlaps(q, solid, 1.4) ||
        overlaps(q, clearings, 1.4) ||
        overlaps(q, piles, 1.4)
      )
        continue;
      const kind = [
        "dugout",
        "ribCage",
        "pearlFan",
        "mossArch",
        "stack1",
        "crystal",
        "idol",
      ][(l.id * 3 + i) % 7];
      add(kind, q.x, q.z, random() * 0.55 + 0.84, a + Math.PI / 2);
    }
  }
  // Keep collision radii stable while choosing regional shapes independently.
  const variants = [
    [0, 0, 1, 2, 3],
    [2, 4, 2, 4],
    [1, 5, 1, 3],
    [3, 3, 5, 0],
    [4, 4, 2],
    [5, 2, 1],
    [5, 5, 3],
  ];
  for (const item of decor) {
    const area = nearest(item, zones).id,
      wood = nearest(item, groves);
    const inWood = distance(wood, item) < wood.r;
    const base = item.kind;
    if (
      [
        "tree",
        "orchid",
        "palm",
        "shroom",
        "sprout",
        "rock",
        "fir",
        "crag",
      ].includes(base)
    ) {
      const t = random(),
        slot = Math.floor(random() * 4);
      item.stretch = 0.84 + random() * 0.365;
      item.lean += (random() - 0.5) * 0.143;
      if (
        (base === "tree" && t < 0.84) ||
        (base === "orchid" && t < 0.86) ||
        (base === "palm" && t < 0.21)
      )
        item.shape =
          "canopy" +
          pick(
            inWood
              ? [
                  [0, 3],
                  [4, 2],
                  [1, 5],
                  [5, 3],
                ][wood.style]
              : variants[area],
          );
      if (base === "fir" && t < 0.56) item.shape = "pine";
      if (base === "shroom" && t < 0.8) item.shape = "cap" + slot;
      if ((base === "rock" && t < 0.59) || (base === "crag" && t < 0.38))
        item.shape = "stack" + (area === 4 || area === 5 ? 2 : slot);
    }
  }
  // A per-expedition seed picks between local variants. Landmarks never
  // move and the choice is independent of the order tiles are visited.
  const style = rng(34582);
  for (const item of decor) {
    if (Math.abs(item.x) + Math.abs(item.z) < 33 || !item.stretch) continue;
    const base = item.kind;
    item.roll = Math.floor(style() * 4294967296);
    if (base === "tree" || base === "orchid") {
      const w = nearest(item, groves),
        area = nearest(item, zones).id;
      const choices =
        distance(w, item) < w.r
          ? [
              [0, 3],
              [2, 4],
              [1, 5],
              [5, 3],
            ][w.style]
          : variants[area];
      item.alternate = "canopy" + choices[Math.floor(choices.length * style())];
    } else if (base === "shroom")
      item.alternate = "cap" + Math.floor(style() * 4);
    else if (base === "fir")
      item.alternate = item.shape === "pine" ? "fir" : "pine";
    else if (base === "rock")
      item.alternate = "stack" + Math.floor(style() * 4);
    else if (base === "sprout")
      item.alternate = style() < 0.5 ? "coral" : "sprout";
  }
  // Distinct silhouettes at the four exits of the build clearing.
  const exits = decor.filter((d) => d.kind === "tree").slice(0, 4);
  ["canopy2", "canopy1", "tree", "canopy3"].forEach(
    (id, i) => (exits[i].shape = id),
  );
  for (const p of piles)
    if (p.id >= 5 && random() < 0.68)
      p.shape = "flotsam" + p.type + (random() < 0.5 ? 0 : 1);
  template = { decor, solid, piles: piles.map((p) => ({ ...p })) };
  return { decor, solid, piles };
}

export function sceneryShape(item, seed) {
  if (!item.alternate) return item.shape || item.kind;
  let h = (item.roll ^ seed) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return h >>> 0 < 0x58000000 ? item.alternate : item.shape || item.kind;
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
