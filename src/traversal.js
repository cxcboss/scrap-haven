import { spatial } from "./locality.js";
import {
  bearing,
  clamp,
  distance,
  nearest,
  offset,
  transport,
} from "./planet.js";
import { surface, travelFactor } from "./routes.js";
import { heightAt } from "./terrain.js";
import { vehicleTypes } from "./equipment.js";
import { findPath } from "./path.js";

// Scenery keeps its full build footprint. Only the trunks and large bodies
// collide with the traveller. Never use the build exclusion radius for a path.
function body(item) {
  if (
    [
      "coral",
      "sprout",
      "thorn",
      "worm",
      "crystal",
      "shroom",
      "palm",
      "flag",
      "rock",
    ].includes(item.kind)
  )
    return 0;
  return (
    item.r *
    (["tree", "fir", "orchid", "pine", "amberTree"].includes(item.kind)
      ? 0.59
      : 0.79)
  );
}
export function traversal(game, emit, hit) {
  const p = game.player;
  const shapes = game.solid
    .map((o) => ({ ...o, r: body(o) }))
    .filter((o) => o.r);
  const nearbyBodies = spatial(shapes);
  let steering = null;
  function obstacles() {
    const items = nearbyBodies(
      p,
      !game.dest || game.dest.path
        ? 8
        : Math.min(60, distance(p, game.dest) + 12),
    ).concat(game.buildings.filter((o) => o.kind !== "wall"));
    if (!game.driving && game.vehicle)
      items.push({ ...game.vehicle, r: game.vehicle.r * 0.86 });
    return items;
  }
  function dash(x = 0, z = 0) {
    if (game.inside || p.boost > 0 || p.charges < 1 || game.ending)
      return false;
    p.charges--;
    p.dashDir =
      Math.hypot(x, z) > 0.08
        ? Math.atan2(x, z) + p.heading
        : Math.hypot(p.vx, p.vz) > 0.6
          ? Math.atan2(p.vx, p.vz) + p.heading
          : p.rot;
    p.boost = 0.205;
    p.inv = Math.max(0.285, p.inv);
    p.dodgeId++;
    p.parried = false;
    game.dest = null;
    game.moved = true;
    emit("dash", p, p.dashDir);
    return true;
  }
  function move(dt, x, z) {
    const size = game.driving ? game.vehicle.r * 0.78 : 0.308;
    const nearby = obstacles();
    if (x || z) {
      game.dest = null;
      game.moved = true;
    } else if (game.dest) {
      const goal = game.dest;
      if (!goal.path) {
        let end = { x: goal.x, z: goal.z };
        for (const o of nearby)
          if (
            Math.abs(end.z - o.z) < o.r + size + 0.15 &&
            distance(o, end) < o.r + size + 0.12
          )
            end = offset(o, o.r + size + 0.16, bearing(o, p));
        goal.path = findPath(p, end, nearby, size + 0.045);
      }
      const path = goal.path;
      while (path.length && distance(p, path[0]) < (game.driving ? 0.57 : 0.28))
        path.shift();
      if (!path.length || goal.stuck > 0.48) game.dest = null;
      else {
        const a = bearing(p, path[0]) - p.heading;
        x = Math.sin(a);
        z = Math.cos(a);
        game.moved = true;
      }
    }
    const w = game.waypoint;
    if (w?.boss) {
      const boss = game.enemies.find((o) => o.boss && o.zone === w.boss);
      if (!boss || distance(p, boss) < 7) game.waypoint = null;
      else Object.assign(w, { x: boss.x, z: boss.z });
    }
    if (w && distance(p, w) < 1.72) game.waypoint = null;
    const input = Math.hypot(x, z);
    if (input > 0.05) p.rot = Math.atan2(x, z) + p.heading;
    const old = { x: p.x, z: p.z },
      high = heightAt(p.x, p.z);
    const ahead = offset(p, 0.78, p.rot);
    const grade = clamp((high - heightAt(ahead.x, ahead.z)) / 0.78, -1, 1);
    const downhill = 1 + Math.max(0, grade) * 0.26 + Math.min(0, grade) * 0.1;
    const speed =
      ((game.driving
        ? vehicleTypes[game.vehicle.kind].speed
        : 6.48 + game.level * 0.119) *
        (game.cleared.includes(1) ? 1.18 : 1) *
        travelFactor(game) *
        downhill) /
      Math.max(1, input);
    const steer = 1 - Math.exp(-dt * (input ? 33 : 41));
    p.vx += (x * speed - p.vx) * steer;
    p.vz += (z * speed - p.vz) * steer;
    const boosting = p.boost > 0;
    let course = boosting ? p.dashDir : Math.atan2(p.vx, p.vz) + p.heading;
    const stride = boosting
      ? Math.min(dt, p.boost) *
        (game.driving ? 31 : 22.8) *
        Math.min(1, travelFactor(game) * 1.12)
      : dt * Math.hypot(p.vx, p.vz);
    if (boosting) p.rot = p.dashDir;
    let next = offset(p, stride, course);
    // At a head-on contact choose and remember one tangent until past the
    // centre. A simple radial push otherwise cancels all forward motion.
    const close = nearby.filter(
      (o) =>
        Math.abs(o.z - p.z) < size + o.r + 1 && distance(o, p) < size + o.r + 1,
    );
    for (const o of close) {
      const limit = o.r + size;
      if (distance(o, next) >= limit) continue;
      const normal = bearing(o, p);
      let d = Math.sin(course - bearing(p, o));
      if (steering?.obj === o && Math.abs(d) < 0.35) d = steering.sign;
      const sign = d < 0 ? -1 : 1;
      steering = { obj: o, sign };
      const along = stride * (0.82 + 0.18 * Math.abs(d));
      next = offset(o, limit + 0.004, normal - (sign * along) / limit);
    }
    for (const o of close)
      if (distance(o, next) < o.r + size)
        next = offset(o, o.r + size, bearing(o, next));
    Object.assign(p, next);
    const turn = transport(old, p);
    p.rot += turn;
    p.heading += turn;
    if (boosting) {
      p.dashDir += turn;
      p.boost = Math.max(0, p.boost - dt);
      for (const enemy of game.enemies) {
        if (
          enemy.hp <= 0 ||
          enemy.dodgeId === p.dodgeId ||
          distance(enemy, p) > (enemy.boss ? 2.1 : 1.38)
        )
          continue;
        enemy.dodgeId = p.dodgeId;
        hit(
          enemy,
          14 + game.level * 2 + (game.mods.afterburn || 0) * 7,
          p,
          0.49,
          true,
        );
        if (!enemy.boss) enemy.stun = Math.max(enemy.stun || 0, 0.38);
      }
    }
    p.altitude = heightAt(p.x, p.z);
    const depth = surface(game, emit);
    if (p.charges < 2) {
      p.recharge +=
        (dt * (1 + depth * 0.96 + (game.mods.afterburn || 0) * 0.14)) / 2.38;
      if (p.recharge >= 1) {
        p.charges++;
        p.recharge = p.charges === 2 ? 0 : p.recharge - 1;
      }
    }
    const travel = distance(p, old);
    if (game.driving)
      Object.assign(game.vehicle, next, {
        rot: p.rot,
        travel: (game.vehicle.travel || 0) + travel,
      });
    if (game.dest)
      game.dest.stuck = travel < dt * 0.43 ? (game.dest.stuck || 0) + dt : 0;
    game.foot = (game.foot || 0) + travel;
    if (game.foot > (boosting ? 0.63 : 1.32)) {
      emit(
        boosting ? "wake" : depth ? "splash" : game.driving ? "drive" : "step",
        p,
      );
      game.foot = 0;
    }
    if (depth && p.wait <= 0)
      p.hp = Math.min(game.maxHP(), p.hp + dt * depth * 5);
    const cache = nearest(p, game.caches, 1.78, (o) => !o.taken);
    if (cache) {
      cache.taken = true;
      game.shards++;
      game.metal += 12;
      game.cores += 2;
      game.coins += 15;
      game.xp += 10;
      p.charges = 2;
      p.recharge = 0;
      p.hp = Math.min(game.maxHP(), p.hp + 25);
      emit("cache", cache);
    }
  }
  return { move, dash };
}
