import {
  planetRadius,
  circumference,
  distance,
  offset,
  rng,
  zones,
  nearest,
  lakes,
  scrapTypes,
} from "./planet.js";
function generateWorld() {
  const e = rng(42875),
    t = (u) => u[Math.floor(e() * u.length)],
    s = [],
    n = [],
    r = [];
  function o(u, v, k, b = 1, g = 0, y = 0, S = 0) {
    const $ = {
      kind: u,
      x: v,
      z: k,
      s: b,
      rot: g,
      r: y,
      lean: S,
    };
    s.push($);
    y && n.push($);
  }
  const a = (u, v) =>
      !nearest(u, n, v + 5, (k) => distance(u, k) < v + k.r) &&
      !nearest(u, lakes, v + 10, (k) => distance(u, k) < v + k.r),
    i = (u, v) =>
      r.push({
        x: u,
        z: v,
        id: r.length,
        r: 1.49,
        kind: "heap",
        rot: e() * 6.28,
      });
  i(2.78, -3.56);
  i(-2.9, 5.67);
  i(6.5, 4.7);
  i(-3, -14);
  o("wreck", -5.42, -7.8, 1.26, 0.64, 2.23, -0.98);
  o("flag", -2.3, -6.54, 0.92, -0.34, 0.2);
  o("shroom", 7, -9.86, 1.69, -0.53, 0.84);
  o("sprout", 5.8, -8, 1.2, -0.32);
  o("coral", -6.58, -1.73, 0.72, -0.2, 0.48);
  o("rock", -7.57, -1.18, 1.532, 0.45, 1.09);
  o("tree", 6.99, -0.68, 1.02, -0.6, 0.58);
  o("tree", -8.53, -4.31, 1.22, 2.53, 0.74);
  o("tree", 1.34, -14.11, 1.18, 1.02, 0.66);
  o("tree", -7.86, 10.48, 0.95, 0.4, 0.58);
  o("shroom", 5.62, 10.146, 1.52, -0.29, 0.71);
  o("rock", 4.9, -12.61, 1.4, 0.11, 0.92);
  o("crag", -9.97, -12.32, 1.67, 1.15, 1.99);
  o("crag", -7.76, -14.71, 1.37, 0.11, 1.55);
  o("crag", 10.93, -14.21, 1.24, -0.43, 1.715);
  o("sprout", -4.84, -4.858, 1.28);
  o("sprout", 6.68, 1.05, 0.914);
  o("rock", -4.27, 1.46, 0.76, 0.41, 0.51);
  o("coral", -5.42, 8, 0.666);
  for (const u of zones.slice(1)) {
    const { kind: v, x: k, z: b, id: g } = u;
    o(
      v,
      k,
      b,
      [0, 2.04, 2.25, 2.61, 1.87, 1.586, 2.25][g],
      -0.44,
      [0, 2.28, 1.34, 1, 2.05, 4, 1.13][g],
    );
  }
  const c = () => ({
      x: (e() - 0.5) * circumference,
      z: planetRadius * Math.asin(e() * 2 - 1),
    }),
    d = (u, v) =>
      !(Math.abs(u.x) < 10 && Math.abs(u.z) < 15) &&
      a(u, v) &&
      !nearest(u, r, v + 1.97);
  for (let u = 0; u < 210; u++) {
    const v = c();
    d(v, 2.7) && i(v.x, v.z);
  }
  for (let u = 0; u < 1130; u++) {
    let v = c();
    if (!d(v, 1.25)) continue;
    let k = nearest(v, zones).id,
      b = t([
        "rock",
        "tree",
        "tree",
        "sprout",
        "palm",
        "coral",
        "rock",
        "shroom",
        ["tree", "car", "shroom", "worm", "dish", "crystal", "crystal"][k],
        ["tree", "rock", "shroom", "worm", "crystal", "ship", "crystal"][k],
      ]);
    const g = k === 4 || k === 5 || Math.abs(v.z) > 45;
    g && ["tree", "palm"].includes(b) && (b = "fir");
    k === 6 && b === "palm" && (b = "thorn");
    k === 2 && b === "tree" && (b = "orchid");
    b === "rock" && u % 3 === 0 && (b = g ? "spire" : "crag");
    const y = ["tree", "orchid"].includes(b)
        ? 0.76 + e() * 0.534
        : b === "palm"
          ? 1.33 + e() * 0.639
          : 0.83 + e() * 0.849,
      S =
        ({
          tree: 0.548,
          orchid: 0.548,
          thorn: 0.83,
          fir: 0.58,
          spire: 1.63,
          crag: 1.312,
          rock: 0.71,
          coral: 0.487,
          palm: 0.29,
          shroom: 0.496,
          car: 1.15,
          ship: 2.269,
          crystal: 0.553,
          worm: 0.327,
          dish: 0.53,
        }[b] || 0) * y;
    a(v, S) && o(b, v.x, v.z, y, e() * 4.4 - 2.2, S);
  }
  return {
    decor: s,
    solid: n,
    piles: r,
  };
}
function scatterLoot(e, t, s) {
  const n = rng(t),
    r = [];
  for (let o = 0; o < 11; o++) {
    const a = n() * Math.PI * 2,
      i = 1.32 * Math.sqrt(o / 11),
      c = offset(e, i, a);
    r.push({
      ...c,
      id: s + o,
      pile: e.id,
      kind: o === 5 ? "cell" : scrapTypes[o % 5],
      rot: n() * 6.28,
      lean: n() - 0.5,
      s: 0.76 + n() * 0.35,
      y: Math.max(0, 0.64 - 0.52 * i) + n() * 0.148,
    });
  }
  return r;
}
export { generateWorld, scatterLoot };
