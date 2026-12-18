import {
  shoreRadius,
  groves,
  lakes,
  grovePoint,
  forestTrail,
  bearing,
  offset,
  distance,
  nearest,
} from "./planet.js";
import { vehicleTypes } from "./equipment.js";
import { woodland, planetPoint, shoreline, smooth } from "./landscape.js";
const waters = ["星落", "月牙", "鹤影", "琥珀", "赤霞", "沐风", "镜光", "银沙"];
const shore = ["湖", "湾", "潭", "海"];
const names = [
  "Starfall",
  "Crescent",
  "Heron",
  "Amber",
  "Sunset",
  "Zephyr",
  "Mirror",
  "Silver",
];
const basins = [" Lake", " Bay", " Pool", " Sea"];
export const waterNames = lakes.map((_, i) => ({
  name: waters[i % 8] + shore[i >> 3],
  en: names[i % 8] + basins[i >> 3],
}));
export const waystones = groves.flatMap((w) =>
  [-0.67, 0, 0.67].map((fraction, n) => {
    const z = w.r * fraction;
    return {
      ...grovePoint(w, z, forestTrail(w, z)),
      kind: "waystone",
      rot: w.axis,
      id: w.id * 3 + n,
      wood: w.id,
    };
  }),
);
export const flowers = lakes.flatMap((lake) =>
  [-1, 1].map((side, n) => {
    const a = bearing(lake, { x: 0, z: 0 }) + (side < 0 ? Math.PI : 0);
    return {
      ...offset(lake, shoreRadius(lake, a) * 0.65, a),
      kind: "tideLotus",
      id: lake.id * 2 + n,
    };
  }),
);
export const completed = (game, i) => game.paths[i] === 7;
export const progress = (game, i) => [0, 1, 1, 2, 1, 2, 2, 3][game.paths[i]];
export function routeLabel(game, area) {
  const p = game.player;
  if (p.lake != null) return waterNames[p.lake];
  return groves[p.wood] || area;
}
export function surface(game, emit) {
  const p = game.player;
  const xyz = planetPoint(p.x, p.z),
    shore = shoreline(...xyz);
  const depth = smooth((0.05 - shore) / 0.94),
    grove = woodland(...xyz);
  if (!p.water && depth) emit("splash", p);
  p.deep = smooth((-shore - 1.4) / 3.4);
  p.water = depth;
  p.lake =
    shore < 2.2
      ? nearest(p, lakes, 55, (l) => distance(p, l) < l.r + 2.7)?.id
      : null;
  p.wood = grove?.wood.id;
  p.trail = grove ? 1 + grove.edge * (grove.path * 0.4 - 0.24) : 1;
  if (grove) {
    const w = grove.wood;
    for (let i = 0; i < 3; i++) {
      if (game.paths[w.id] & (1 << i)) continue;
      const site = waystones[w.id * 3 + i];
      if (distance(p, site) > 2.15) continue;
      game.paths[w.id] |= 1 << i;
      p.charges = 2;
      p.recharge = 0;
      p.windUntil = game.time + 3.5;
      const done = completed(game, w.id);
      game.coins += done ? 30 : 5;
      game.xp += done ? 15 : 5;
      if (done) game.cores += 2;
      emit("trail", site, w);
    }
  }
  if (p.lake != null && depth) {
    for (let i = 0; i < 2; i++) {
      const bloom = flowers[p.lake * 2 + i];
      if (game.tides[bloom.id] > game.time || distance(p, bloom) > 1.73)
        continue;
      game.tides[bloom.id] = game.time + 28;
      p.tideUntil = game.time + 4.7;
      p.charges = 2;
      p.recharge = 0;
      emit("bloom", bloom);
    }
  }
  return depth;
}
export function travelFactor(game) {
  const p = game.player,
    deep = p.deep || 0;
  const water = game.driving
    ? 1 -
      vehicleTypes[game.vehicle.kind].penalty * (0.56 * p.water + 0.44 * deep)
    : 1 - 0.109 * p.water - deep * (0.392 - 0.057 * (game.mods.tide || 0));
  return (
    (p.trail || 1) *
    (game.time < p.windUntil ? 1.24 : 1) *
    water *
    (game.time < p.tideUntil ? 1 + p.water * 0.66 : 1)
  );
}
