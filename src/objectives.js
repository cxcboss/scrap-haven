import { packValue, capacity } from "./equipment.js";
import { clamp, distance, zones, nearest } from "./planet.js";
function climate(e) {
  const t = e.time * 3 + 480,
    s = t / 1440,
    n = t / 60,
    r = ((n - 6) * Math.PI) / 12,
    o = ((n - 8) * Math.PI) / 9.5,
    a = clamp(
      Math.max(Math.sin(r), 0.76 * Math.sin(o)) * 1.55 + 0.18,
      0.025,
      1,
    ),
    i = nearest(e.player, zones),
    c = Math.floor(e.time / 47 + i.id * 1.47) % 6,
    d =
      Math.abs(e.player.z) > 44 || [4, 5].includes(i.id)
        ? "snow"
        : [2, 3].includes(i.id)
          ? "rain"
          : i.id === 6
            ? "ash"
            : c === 3
              ? "rain"
              : "clear",
    u =
      String(Math.floor(n) % 24).padStart(2, "0") +
      ":" +
      String(Math.floor(t) % 60).padStart(2, "0");
  return {
    a: r,
    b: o,
    weather: d,
    light: a,
    night: a < 0.19,
    day: 1 + Math.floor(s),
    time: u,
    area: i,
  };
}
function objective(e) {
  const t = (s) => e.buildings.some((n) => n.kind === s);
  const need = !t("hut") || !t("tower") ? 12 : 3;
  if (
    !e.raid &&
    !e.inside &&
    !e.waypoint &&
    (e.bag.length >= capacity(e) ||
      (!e.fridge &&
        !t("wall") &&
        e.metal < need &&
        e.metal + packValue(e.bag) >= need))
  )
    return "recycle";
  return e.raid
    ? "defend"
    : e.waypoint
      ? "pin"
      : t("hut")
        ? e.fridge
          ? "crew"
          : e.won
            ? e.gear.radio
              ? e.cleared.length < 2
                ? "boss"
                : t("shuttle")
                  ? e.returned
                    ? "free"
                    : "launch"
                  : "shuttle"
              : "radio"
            : t("tower")
              ? t("wall")
                ? "start"
                : e.metal < 3
                  ? "collect"
                  : "wall"
              : e.metal < 12
                ? "collect"
                : "tower"
        : e.metal < 12
          ? "collect"
          : "hut";
}
function waterDepth(e, t) {
  let s = 0;
  for (let n of t)
    Math.abs(e.z - n.z) < n.r && (s = Math.max(s, n.r - distance(n, e)));
  return clamp(s - 0.12, 0, 1);
}
export { climate, objective, waterDepth };
