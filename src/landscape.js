// All masks are sampled in planet space, so they join at the meridian and poles.
import {
  shoreRadius,
  groves,
  forestTrail,
  clamp,
  lakes,
  zones,
  bearing,
  planetRadius,
  rng,
  worldScale,
} from "./planet.js";

export function smooth(t) {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
}

export function planetPoint(x, z) {
  const lat = z / planetRadius,
    lon = x / planetRadius;
  const ring = planetRadius * Math.cos(lat);
  return [
    ring * Math.sin(lon),
    ring * Math.cos(lon),
    planetRadius * Math.sin(lat),
  ];
}

const seed = rng(8031);
const lattice = Float32Array.from({ length: 64 ** 3 }, () => seed() * 2 - 1);
function value(x, y, z) {
  return lattice[(x & 63) | ((y & 63) << 6) | ((z & 63) << 12)];
}
function mix(a, b, t) {
  return a + (b - a) * t;
}
function noise(x, y, z) {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = Math.floor(z);
  const u = smooth(x - i),
    v = smooth(y - j),
    w = smooth(z - k);
  return mix(
    mix(
      mix(value(i, j, k), value(i + 1, j, k), u),
      mix(value(i, j + 1, k), value(i + 1, j + 1, k), u),
      v,
    ),
    mix(
      mix(value(i, j, k + 1), value(i + 1, j, k + 1), u),
      mix(value(i, j + 1, k + 1), value(i + 1, j + 1, k + 1), u),
      v,
    ),
    w,
  );
}

const shores = lakes.map((w) => {
  const [x, y, z] = planetPoint(w.x, w.z),
    lon = w.x / planetRadius,
    lat = w.z / planetRadius;
  const sx = Math.sin(lon),
    cx = Math.cos(lon),
    sz = Math.sin(lat),
    cz = Math.cos(lat);
  return { w, x, y, z, sx, cx, sz, cz };
});
// The tree generator, elevation, trail, and traversal bonuses use this same
// local frame. Roads stay in the gaps between trees, even off the equator.
const woods = groves.map((w) => {
  const [x, y, z] = planetPoint(w.x, w.z),
    lon = w.x / planetRadius,
    lat = w.z / planetRadius;
  const east = [Math.cos(lon), -Math.sin(lon), 0];
  const south = [
    -Math.sin(lon) * Math.sin(lat),
    -Math.cos(lon) * Math.sin(lat),
    Math.cos(lat),
  ];
  const c = Math.cos(w.axis),
    s = Math.sin(w.axis);
  return {
    w,
    x,
    y,
    z,
    forward: east.map((u, i) => u * s + south[i] * c),
    side: east.map((u, i) => u * c - south[i] * s),
  };
});
export function woodland(x, y, z) {
  for (const frame of woods) {
    const { w, side, forward } = frame,
      dz = z - frame.z;
    if (Math.abs(dz) > w.r + 4) continue;
    const dx = x - frame.x,
      dy = y - frame.y,
      r = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (r > w.r + 4) continue;
    const along = forward[0] * dx + forward[1] * dy + forward[2] * dz;
    const across = side[0] * dx + side[1] * dy + side[2] * dz;
    const gap = Math.abs(across - forestTrail(w, along));
    return {
      wood: w,
      r,
      along,
      gap,
      edge: smooth((w.r + 4 - r) / 8),
      path: smooth((2.56 - gap) / 1.16),
    };
  }
  return null;
}
export function shoreline(x, y, z) {
  let d = 10;
  for (let i = 0; i < shores.length; i++) {
    const l = shores[i],
      dz = z - l.z;
    if (Math.abs(dz) > l.w.r + 10) continue;
    const dx = x - l.x,
      dy = y - l.y,
      r = Math.hypot(dx, dy, dz);
    if (r > l.w.r + 10) continue;
    const angle = Math.atan2(
      dx * l.cx - dy * l.sx,
      dz * l.cz - (dx * l.sx + dy * l.cx) * l.sz,
    );
    const edge = shoreRadius(l.w, angle);
    d = Math.min(
      d,
      2 * planetRadius * Math.asin(r / (2 * planetRadius)) - edge,
    );
  }
  if (d > 2 || d < -2) return d;
  const inlet =
    noise(0.76 * x + 0.43 * z, y * 0.75, 0.76 * z - 0.43 * x) * 0.31 +
    noise(1.95 * x, 1.95 * y, 1.95 * z) * 0.087;
  return d + inlet * smooth(2 - Math.abs(d));
}

// Worn trails curve away from the landing site. Fade the ends instead of
// clipping a rectangular section of the globe to the road texture.
const spokes = zones.slice(1, 4).map((target) => {
  const a = bearing({ x: 0, z: 0 }, target);
  return [Math.sin(a), Math.cos(a)];
});
export function trail(x, y, z) {
  const wood = woodland(x, y, z);
  if (wood) return wood.path * smooth((wood.wood.r + 4 - wood.r) / 4);
  if (y < 8 * worldScale) return 0;
  const cross =
    x + 0.73 * Math.sin(z * 0.52) + 0.36 * Math.sin(z * 0.93 + x * 0.33);
  const along =
    z + 0.64 * Math.sin(x * 0.54) + 0.31 * Math.cos(x * 0.91 - z * 0.41);
  let weight = 0;
  for (const axis of spokes) {
    const forward = axis[0] * cross + axis[1] * along;
    if (forward < -1.7 || forward > 36 * worldScale) continue;
    const width =
      0.96 + 0.21 * Math.cos(forward * 0.75) + 0.13 * Math.sin(forward * 1.32);
    const gap = Math.abs(axis[0] * along - axis[1] * cross);
    const path =
      smooth((width + 0.41 - gap) / 0.89) *
      smooth((36 * worldScale - forward) / 6) *
      smooth((forward + 1.7) / 2);
    weight = Math.max(weight, path);
  }
  const scar = Math.abs(z + 9.1 + 0.69 * (x + 8));
  const wreck = smooth(1 - scar / 2.45) * smooth(1 - Math.abs(x + 8) / 5.2);
  return (
    Math.max(weight, wreck) * smooth((y - 8 * worldScale) / (12 * worldScale))
  );
}

export function ridge(x, z) {
  return -z + Math.sin(x * 0.48) * 1.02 + Math.cos(x * 0.85) * 0.36;
}
export function ridgeWeight(x, y) {
  return smooth((y - 12) / 12) * smooth(Math.abs(x + 1.35) / 6);
}

const meadows = [
  [95, 175, 111],
  [225, 152, 75],
  [133, 110, 181],
  [170, 103, 84],
  [140, 178, 196],
  [130, 156, 179],
  [128, 84, 148],
];
const centers = zones.map((zone) => [
  ...planetPoint(zone.x, zone.z),
  ...meadows[zone.id],
]);

// Write both the illustrated atlas and a second map of continuous distances.
// The renderer uses those distances for fine waterlines and dirt/grass edges.
export function paintSample(x, y, z, latitude, color, mask, index) {
  const island = noise(x * 0.17 + z * 0.09, y * 0.19, z * 0.17 - x * 0.09);
  const clumps = noise(
    x * 0.48 + y * 0.31,
    y * 0.48 - x * 0.31,
    z * 0.58 + island * 0.68,
  );
  const mottling = noise(x * 1.72, z * 1.72, y * 1.72);
  const grain = noise(x * 4.4 - z * 1.9, y * 4.1, z * 4.4 + x * 1.9);
  const warp = clumps * 0.36 + mottling * 0.23 + grain * 0.146;
  const path = trail(x + warp, y, z + warp * 0.73);
  const shore = shoreline(x, y, z);
  const snow = smooth(
    Math.max(
      (Math.abs(latitude) / worldScale - 40) / 9,
      (-y / (16 * worldScale)) * smooth(-z / (17 * worldScale)),
    ) +
      0.13 * clumps,
  );
  let red = 0,
    green = 0,
    blue = 0,
    sum = 0;
  for (const c of centers) {
    const d =
      (x - c[0]) ** 2 +
      (y - c[1]) ** 2 +
      (z - c[2]) ** 2 +
      82 * worldScale * worldScale;
    const w = 1 / (d * d);
    red += c[3] * w;
    green += c[4] * w;
    blue += c[5] * w;
    sum += w;
  }
  const lush = smooth(green / sum / 45 - red / sum / 45 + 0.025);
  const variation = island * 0.82 + clumps * 0.46 + mottling * 0.21;
  const warmth = smooth(0.54 + variation * 0.84);
  const light = variation * 10 + grain * 4.6;
  let r = red / sum + light + lush * mix(-22, 32, warmth);
  let g = green / sum + light + lush * mix(-13, 12, warmth);
  let b = blue / sum + light + lush * mix(17, -16, warmth);
  const grove = woodland(x, y, z);
  if (grove) {
    const swatch = [
      [44, 117, 98],
      [186, 106, 50],
      [48, 150, 132],
      [96, 73, 148],
    ][grove.wood.style];
    const forest = grove.edge * 0.81;
    r = mix(r, swatch[0] + light, forest);
    g = mix(g, swatch[1] + light, forest);
    b = mix(b, swatch[2] + light, forest);
  }
  const rim = ridge(x, z);
  const rock =
    ridgeWeight(x, y / worldScale) *
    smooth(
      (1.55 -
        Math.min(Math.abs(rim - 10.8), Math.abs(rim - 14.65)) +
        0.39 * warp) /
        0.96,
    );
  const band = Math.sin(rim * 9 + clumps) * 5 + light + 9 * clumps;
  r = mix(r, 170 + band, rock);
  g = mix(g, 120 + band, rock);
  b = mix(b, 83 + band, rock);
  const dust = clumps * 9 + mottling * 9 + island * 4 + grain * 6;
  const wear = path * (0.9 + 0.077 * mottling);
  r = mix(r, 221 + dust, wear);
  g = mix(g, 172 + dust, wear);
  b = mix(b, 115 + dust, wear);
  r = mix(r, 222 + light * 0.67, snow);
  g = mix(g, 234 + light * 0.67, snow);
  b = mix(b, 243 + light * 0.47, snow);
  const beach = smooth((1.28 + warp * 0.65 - shore) / 0.9);
  const foam = smooth((0.18 - shore) / 0.37);
  const depth = smooth(-shore * 0.29);
  r = mix(mix(r, 243 + dust, beach), 68 - 53 * depth, foam);
  g = mix(mix(g, 201 + dust, beach), 219 - 97 * depth, foam);
  b = mix(mix(b, 138 + dust, beach), 201 - 40 * depth, foam);
  color[index] = r;
  color[index + 1] = g;
  color[index + 2] = b;
  color[index + 3] = 255;
  mask[index] = 128 + shore * 32;
  mask[index + 1] = 255 * path;
  mask[index + 2] = 255 * lush * (1 - rock) * (1 - beach) * (1 - snow);
  mask[index + 3] = 255;
}
