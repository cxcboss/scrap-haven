const worldScale = 5,
  pole = 60 * worldScale,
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
  ["赤陶谷", "Clay Valley", -8, 33, 14392674, "lodge"],
  ["眼菇林", "Eyecap Grove", -39, -9, 9861564, "shroom"],
  ["活肉沼泽", "Meat Bog", 41, 14, 11368547, "worm"],
  ["火羽高地", "Firecrest Heights", 73, -24, 6913696, "idol"],
  ["巨门石峡", "Cairn Pass", -83, -22, 6784659, "arch"],
  ["月晶峰", "Moonstone Peaks", 111, 19, 8409980, "crystal"],
].map(([e, t, s, n, r, o], a) => ({
  name: e,
  en: t,
  x: s * worldScale,
  z: n * worldScale,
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
// Leave the first teaching lake visible from the crash site. The other
// basins require a real crossing, even with two dash charges.
const lakes = [
  [-23.5, 8.2, 10.6],
  [31, 67, 21],
  [60, -104, 27],
  [-108, 84, 23],
  [-168, -88, 26],
  [144, 112, 22],
  [212, 24, 30],
  [-60, -184, 26],
  [-68, 192, 22],
  [144, -156, 20],
  [188, -96, 19],
  [-216, 8, 22],
  [428, -88, 35],
  [-332, 40, 32],
  [-252, 148, 20],
  [320, 136, 31],
  [-468, -20, 19],
  [72, 188, 17],
  [264, -28, 21],
  [-280, -144, 26],
  [57, 13, 15],
  [-62, -54, 15],
  [-12, -73, 19],
  [-48, 76, 14],
  [69, 109, 21],
  [-100, 3, 15],
  [5, 33, 10],
  [115, -24, 22],
  [-176, 42, 24],
  [-202, -135, 19],
  [406, 26, 25],
  [276, 61, 17],
].map(([x, z, r], id) => ({
  x: id ? x * 1.25 : x,
  z: id ? z * 1.25 : z,
  r: id ? r * 1.2 : r,
  id,
}));

// Each radius encloses the widest headland. The same polar profile is
// sampled by the terrain, reeds, shore landmarks, water pickups and atlas.
export function shoreRadius(lake, a) {
  const id = lake.id,
    t = a + id * 2.391;
  const lobes = 2 + (id % 4);
  const headland =
    0.5 + 0.5 * Math.cos(t * lobes + 0.62 * Math.sin(t * 3.0 + id));
  const inlet = 0.5 + 0.5 * Math.cos(t * 3.0 - id * 0.67);
  const ripple = 0.5 + 0.5 * Math.cos(t * (7 + (id % 5)) + id);
  const cut =
    (0.19 + 0.056 * (id % 3)) * headland + 0.074 * inlet + 0.023 * ripple;
  return lake.r * (1 - cut * (id === 0 ? 0.42 : 1));
}
const groves = [
  ["风铃松岭", "Pine Ridge", -55, -9, 25, 0, 6.2],
  ["赤金沙谷", "Amber Pass", -13, 100, 23, 1, 5.4],
  ["珊瑚丘", "Coral Hills", 101, 35, 31, 2, 7.3],
  ["云杉雪线", "Snowline", 31, -57, 24, 0, 8.8],
  ["夜光林", "Mooncap Woods", -120, -39, 28, 3, 6.1],
  ["星霜峡谷", "Frost Gorge", 220, -56, 28, 0, 9.2],
  ["落日杉海", "Sunset Forest", -238, -50, 36, 1, 6.8],
  ["紫晶高原", "Quartz Plateau", 375, 82, 34, 3, 8.3],
].map(([name, en, x, z, r, style, height], id) => {
  x *= 1.25;
  z *= 1.25;
  r *= 1.18;
  const point = { x, z },
    axis = bearing(point, { x: 0, z: 0 }) + Math.PI;
  return { name, en, x, z, r, style, height, axis, id };
});
function grovePoint(wood, along, across = 0) {
  return step(wood, across, along, wood.axis);
}
function forestTrail(wood, z) {
  return Math.sin(z * 0.146 + wood.id) * 3.2 + 1.25 * Math.sin(z * 0.29);
}
export {
  worldScale,
  groves,
  grovePoint,
  forestTrail,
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
};
