const pole = 60,
  planetRadius = (2 * pole) / Math.PI,
  circumference = pole * 4,
  clamp = (e, t, s) => Math.min(s, Math.max(t, e)),
  longitude = (e) => {
    const t = e % circumference;
    return t < -circumference / 2
      ? t + circumference
      : t >= circumference / 2
        ? t - circumference
        : t;
  };
function distance(e, t) {
  const s = Math.sin((e.z - t.z) / (2 * planetRadius)),
    n = Math.sin((e.x - t.x) / (2 * planetRadius));
  return (
    2 *
    planetRadius *
    Math.asin(
      Math.sqrt(
        clamp(
          s * s +
            Math.cos(e.z / planetRadius) * Math.cos(t.z / planetRadius) * n * n,
          0,
          1,
        ),
      ),
    )
  );
}
function bearing(e, t) {
  const s = (t.x - e.x) / planetRadius,
    n = e.z / planetRadius,
    r = t.z / planetRadius;
  return Math.atan2(
    Math.sin(s) * Math.cos(r),
    Math.cos(n) * Math.sin(r) - Math.sin(n) * Math.cos(r) * Math.cos(s),
  );
}
function offset(e, t, s) {
  const n = e.z / planetRadius,
    r = t / planetRadius,
    o = Math.cos(n),
    a = Math.sin(n),
    i = Math.sin(r),
    c = Math.cos(r),
    d = Math.cos(s),
    u = a * c + o * i * d;
  return {
    x: longitude(
      e.x + planetRadius * Math.atan2(i * Math.sin(s), o * c - a * i * d),
    ),
    z:
      planetRadius *
      Math.atan2(u, Math.hypot(o * c - a * i * d, i * Math.sin(s))),
  };
}
const step = (e, t, s, n = 0) =>
  offset(e, Math.hypot(t, s), n + Math.atan2(t, s));
function transport(e, t) {
  if (distance(e, t) < 1e-7) return 0;
  const s = bearing(t, e) + Math.PI - bearing(e, t);
  return Math.atan2(Math.sin(s), Math.cos(s));
}
function rng(e) {
  return () => (
    (e = (Math.imul(e, 1664525) + 1013904223) >>> 0),
    e / 4294967296
  );
}
const zones = [
  ["坠落谷", "Drop Valley", 0, 0, 7057e3, "wreck"],
  ["车壳滩", "Rust Dunes", -8, 33, 14392674, "car"],
  ["眼菇林", "Eyecap Grove", -39, -9, 9861564, "shroom"],
  ["活肉沼泽", "Meat Bog", 41, 14, 11368547, "worm"],
  ["失控工厂", "Rogue Works", 73, -24, 6913696, "mill"],
  ["战舰墓地", "Hull Graveyard", -83, -22, 6784659, "ship"],
  ["零号禁区", "Sector Zero", 111, 19, 8409980, "crystal"],
].map(([e, t, s, n, r, o], a) => ({
  name: e,
  en: t,
  x: s,
  z: n,
  color: r,
  kind: o,
  id: a,
}));
function nearest(e, t, s = 1 / 0, n = () => true) {
  let r = null;
  for (const o of t) {
    if (Math.abs(o.z - e.z) > s) continue;
    let a = distance(e, o);
    a < s && n(o) && ((r = o), (s = a));
  }
  return r;
}
const lakes = [
    [-9, 4, 4.84],
    [9, 18, 4.6],
    [15, -26, 6],
    [-27, 21, 5],
    [-42, -22, 6],
    [36, 28, 5],
    [53, 6, 7],
    [-15, -46, 7],
    [-17, 48, 6],
    [36, -39, 5],
    [47, -24, 4],
    [-54, 2, 5],
    [107, -22, 9],
    [-83, 10, 8],
    [-63, 37, 5],
    [80, 34, 8],
    [-117, -5, 5],
    [18, 47, 4],
    [66, -7, 5],
    [-70, -36, 7],
  ].map(([e, t, s]) => ({
    x: e,
    z: t,
    r: s,
  })),
  scrapTypes = ["sack", "scrap", "peel", "tin", "rim", "cell"];
export {
  pole,
  planetRadius,
  circumference,
  clamp,
  longitude,
  distance,
  bearing,
  offset,
  step,
  transport,
  rng,
  zones,
  nearest,
  lakes,
  scrapTypes,
};
