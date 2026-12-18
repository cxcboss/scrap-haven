import {
  distance,
  offset,
  bearing,
  nearest,
  transport,
  zones,
} from "./planet.js";
import { moveToward, onFence } from "./buildings.js";

// The front rank screens the archers. A banner makes nearby units run faster;
// herbalists heal one damaged ally. Every dangerous attack has a fixed tell.
export const troops = {
  crab: {
    name: "赤角斧手",
    en: "Axeman",
    hp: 20,
    speed: 3.36,
    attack: 13,
    tint: "#ff7546",
    size: 0.86,
  },
  bot: {
    name: "苔衣弓手",
    en: "Archer",
    hp: 29,
    speed: 2.51,
    attack: 12,
    tint: "#b2e275",
    size: 1,
  },
  lancer: {
    name: "金翎矛手",
    en: "Pikeman",
    hp: 32,
    speed: 3.78,
    attack: 21,
    tint: "#ffc133",
    size: 1,
  },
  bulwark: {
    name: "蓝木盾卫",
    en: "Shieldbearer",
    hp: 62,
    speed: 1.95,
    attack: 21,
    tint: "#64b8ff",
    size: 1.02,
  },
  mortar: {
    name: "投石车",
    en: "Catapult",
    hp: 35,
    speed: 1.97,
    attack: 24,
    tint: "#dc89ff",
    size: 0.97,
  },
  welder: {
    name: "鹿角药师",
    en: "Herbalist",
    hp: 22,
    speed: 3.2,
    attack: 9,
    tint: "#55f9dd",
    size: 0.95,
  },
  captain: {
    name: "战鼓旗手",
    en: "Drummer",
    hp: 72,
    speed: 2.52,
    attack: 14,
    tint: "#fd6796",
    size: 1.06,
  },
  boss: {
    name: "部族酋长",
    en: "Chieftain",
    hp: 210,
    speed: 1.68,
    attack: 17,
    tint: "#ff414a",
    size: 1.59,
  },
};
export const captains = [
  ["部族酋长", "Chieftain"],
  ["长风王", "Windrider"],
  ["孢子女王", "Spore Queen"],
  ["沼泽巫首", "Swampcaller"],
  ["燧石大王", "Flintlord"],
  ["断崖领主", "Cliffkeeper"],
  ["紫晶巫王", "Crystal Seer"],
];
export function linkedGuards(game, boss) {
  return boss.shieldUntil > game.time
    ? game.enemies.filter(
        (u) => u.hp > 0 && u.link === boss.id && distance(u, boss) < 10,
      )
    : [];
}
const columns = [
  [
    "bulwark",
    "crab",
    "crab",
    "bot",
    "lancer",
    "bot",
    "welder",
    "crab",
    "mortar",
    "captain",
    "crab",
  ],
  [
    "lancer",
    "crab",
    "lancer",
    "crab",
    "bot",
    "crab",
    "mortar",
    "bot",
    "captain",
    "crab",
    "welder",
  ],
  [
    "bulwark",
    "crab",
    "crab",
    "mortar",
    "bot",
    "welder",
    "lancer",
    "crab",
    "captain",
    "bot",
    "mortar",
  ],
];
const tutorial = ["crab", "crab", "lancer", "bot", "crab", "mortar"];
export function army(game, { emit, blocked, home, spawn, hurt, fire }) {
  const p = game.player;
  function row(centre, angle, roster, rank, wave = 0) {
    const width = Math.min(5, Math.ceil(Math.sqrt(roster.length * 1.5)));
    for (let i = 0; i < roster.length; i++) {
      const column = i % width,
        rankIndex = Math.floor(i / width);
      const breadth = Math.min(width, roster.length - rankIndex * width);
      const lateral = (column - (breadth - 1) / 2) * 1.58;
      const front = offset(
        centre,
        (wave ? 11.9 : 9.55) + rankIndex * 1.45,
        angle,
      );
      let spot = offset(
        front,
        Math.abs(lateral),
        angle + (Math.sign(lateral) * Math.PI) / 2,
      );
      for (let j = 0; j < 10; j++) {
        const unsafe = game.buildings.some(
          (b) =>
            b.kind === "wall" && b.armor > 0 && distance(spot, b) < b.r + 1,
        );
        if (!unsafe && !blocked(spot, 0.36)) break;
        spot = offset(
          centre,
          11.8 + rankIndex * 1.35 + j * 0.37,
          angle + lateral * 0.11 + (j % 2 ? 1 : -1) * j * 0.082,
        );
      }
      const kind = roster[i];
      const unit = spawn(spot, 0, wave, kind === "boss", kind, rank);
      unit.roaming = !wave;
      unit.rot = bearing(unit, centre);
      unit.cool = 0.37 + rankIndex * 0.21 + (i % 3) * 0.167;
      unit.flank = lateral;
      unit.deployed = game.time;
      unit.delay = rankIndex * 0.095;
    }
  }
  function encounter() {
    if (game.raid || game.inside || game.ending) return false;
    const alive = game.enemies.filter((e) => e.roaming).length;
    const capacity = 18 - alive;
    if (capacity < 1) return false;
    const rank = Math.min(
      6,
      Math.floor((game.level - 1) * 0.51) +
        Math.min(3, game.won) +
        Math.floor(game.sorties / 4) +
        Math.min(2, Math.floor(game.jobs[1] / 3)),
    );
    const first =
      !game.sorties && !game.won && game.jobs[1] === 0 && game.level === 1;
    const type = game.sorties % 3;
    const size = Math.min(
      capacity,
      first
        ? 6
        : 9 +
            Math.min(5, game.jobs[1]) +
            Math.min(3, rank) +
            Math.floor(Math.random() * 2),
    );
    const direction = p.heading + Math.PI + (Math.random() - 0.5) * 2.19;
    const units = Array.from(
      { length: size },
      (_, i) => (first ? tutorial : columns[type])[i % 11],
    );
    const fork = size > 9 ? Math.ceil(size * 0.63) : size;
    row(p, direction, units.slice(0, fork), rank);
    if (size > fork)
      row(p, direction + (type === 1 ? 2.36 : -1.86), units.slice(fork), rank);
    game.sorties++;
    game.moved = true;
    game.nextEncounter = game.time + 38 + Math.random() * 15;
    emit("ambush", p, size);
    return true;
  }
  function plan(first, final) {
    const rank = game.won;
    let groups = first
      ? [
          columns[1].slice(0, 6),
          columns[0].slice(0, 8),
          [
            "bulwark",
            "crab",
            "lancer",
            "captain",
            "welder",
            "crab",
            "bot",
            "mortar",
            "crab",
          ],
        ]
      : [columns[rank % 3], columns[(rank + 1) % 3], columns[(rank + 2) % 3]];
    if (final) groups.push([...columns[2], "bulwark", "lancer", "lancer"]);
    groups = groups.map((g) => g.slice());
    if (!first) {
      for (const group of groups)
        for (let i = 0; i < Math.min(4, rank); i++)
          group.push(i % 2 ? "crab" : "lancer");
      groups.at(-1).push("boss");
    }
    return groups;
  }
  function deploy(l, dt) {
    if (!l.left) return;
    l.next -= dt;
    if (l.next > 0) return;
    const troops = l.groups[l.stage++];
    const tier = l.first ? 0 : Math.min(6, l.wave - 1 + (l.final ? 1 : 0));
    row(home(), l.bearing, troops, tier, l.wave);
    l.left -= troops.length;
    l.bearing += 2.22;
    l.next = l.left ? (l.first ? 10.6 : 9.1) : 0;
    emit("formation", home(), troops.length);
    if (troops.includes("boss")) emit("siege", home());
  }
  function baseHit(power) {
    if (!game.raid) return;
    game.raid.shield = Math.max(0, game.raid.shield - power);
    emit("block", home());
  }
  function fenceBetween(unit, target) {
    return game.buildings.find(
      (b) =>
        b.kind === "wall" &&
        b.armor > 0 &&
        onFence(unit, b, 0.75) &&
        (distance(unit, b) - b.r) * (distance(target, b) - b.r) <= 0,
    );
  }
  function brain(u, dt, allies) {
    const type = u.kind,
      spec = troops[type],
      boss = u.boss;
    const speed =
      spec.speed * (1 + Math.min(u.rank, 5) * 0.034) * (u.rallied ? 1.21 : 1);
    const power = spec.attack + Math.max(0, u.rank) * 2;
    const d = distance(u, p);
    const target =
      u.wave && (d > 5.75 || type === "bulwark" || type === "mortar")
        ? home()
        : p;
    const dist = distance(u, target),
      angle = bearing(u, target);
    const pad = target === p ? 0 : 2.19;
    if (u.barTime > 0) u.barTime -= dt;
    u.hit = Math.max(0, (u.hit || 0) - dt);
    u.cool -= dt;
    u.release = Math.max(0, (u.release || 0) - dt);
    if (u.delay > 0) {
      u.delay -= dt;
      return;
    }
    if (u.stun > 0) {
      u.stun -= dt;
      u.charge = 0;
      u.rush = 0;
      return;
    }
    const wall = fenceBetween(u, target);
    if (wall) {
      const side = distance(wall, u) > wall.r ? 1 : -1;
      Object.assign(u, offset(wall, wall.r + side * 0.64, bearing(wall, u)));
      u.charge = 0;
      u.rot = angle;
      if (u.cool <= 0 || u.rush > 0) {
        wall.armor = Math.max(
          0,
          wall.armor -
            (u.rush > 0 ? 21 : type === "bulwark" ? 17 : 9) /
              Math.sqrt(wall.level),
        );
        emit("block", u);
        u.cool = 1.17;
      }
      u.rush = 0;
      return;
    }
    if (u.rush > 0) {
      const old = { x: u.x, z: u.z },
        travel = Math.min(u.rush, dt * 15.4);
      Object.assign(u, offset(u, travel, u.rot));
      u.rot += transport(old, u);
      u.rush -= travel;
      if (!u.connected && distance(u, p) < 1.19) {
        hurt(power);
        u.connected = true;
      }
      if (u.wave && distance(u, home()) < 2.89) {
        baseHit(14);
        u.rush = 0;
      }
      if (!u.rush) u.stun = 0.58;
      return;
    }
    if (u.charge > 0) {
      u.charge -= dt;
      if (u.charge > 0) return;
      u.release = 0.26;
      if (type === "lancer") {
        u.rush = u.lane;
        u.connected = false;
        u.cool = 2.84;
      } else if (type === "crab" || type === "bulwark") {
        if (distance(u, p) < u.radius) hurt(power);
        if (u.wave && distance(u, home()) < u.radius + 2.34)
          baseHit(type === "bulwark" ? 15 : 8);
        u.cool = type === "bulwark" ? 1.76 : 1.18;
        if (type === "bulwark") emit("slam", u);
      } else {
        const count = boss ? 2 : type === "captain" ? 1 : 0;
        for (let i = -count; i <= count; i++)
          fire(u, u.lock, power, true, i * 0.237);
        u.cool = boss ? 1.41 : type === "welder" ? 2.5 : 1.65;
      }
      return;
    }
    u.rot = angle;
    if (type === "welder") {
      const wounded = nearest(
        u,
        allies,
        9,
        (v) => v !== u && v.hp > 0 && v.hp < v.max * 0.87,
      );
      if (wounded) {
        u.rot = bearing(u, wounded);
        if (distance(u, wounded) > 4) moveToward(u, wounded, dt * speed);
        else if (u.cool <= 0) {
          wounded.hp = Math.min(wounded.max, wounded.hp + 11 + u.rank);
          emit("mend", u, wounded);
          u.cool = 2.52;
        }
        return;
      }
    }
    if (type === "mortar" && u.cool <= 0 && dist < 13) {
      const time = 1.36;
      game.hazards.push({
        x: target.x,
        z: target.z,
        r: 2.21,
        time,
        lifetime: time,
        damage: power,
        artillery: true,
        wave: u.wave,
        origin: { x: u.x, z: u.z },
      });
      emit("mortar", u);
      u.cool = 3.91;
    }
    const melee = type === "crab" || type === "bulwark";
    const reach = melee
      ? type === "bulwark"
        ? 1.79
        : 1.31
      : type === "lancer"
        ? 7.57
        : type === "mortar"
          ? 9.86
          : boss
            ? 6.2
            : 6.87;
    if (dist > reach + pad) {
      const formation = u.flank && game.time - u.deployed < 2.3 && dist > 6;
      const goal = formation
        ? offset(
            target,
            Math.abs(u.flank) * 0.66,
            angle - (Math.sign(u.flank) * Math.PI) / 2,
          )
        : target;
      moveToward(u, goal, dt * speed);
    } else if (type !== "mortar" && u.cool <= 0) {
      u.charge = u.windup = melee
        ? type === "crab"
          ? 0.32
          : 0.7
        : type === "lancer"
          ? 0.83
          : boss
            ? 0.86
            : 0.62;
      u.radius = type === "bulwark" ? 2.72 : 1.8;
      u.lane = Math.min(10, dist + 2.28);
      u.lock =
        type === "lancer"
          ? offset(u, u.lane, angle)
          : { x: target.x, z: target.z };
      if (type === "lancer") emit("wind", u);
    } else if (!melee && dist < reach * 0.48 && target === p) {
      Object.assign(u, offset(u, speed * 0.48 * dt, angle + Math.PI));
    }
  }
  function pursue(dt) {
    const active = game.enemies.filter(
      (u) => u.hp > 0 && (u.wave || u.roaming || distance(u, p) < 15),
    );
    game.combat = !!game.raid || active.length > 0;
    const flags = active.filter((u) => u.kind === "captain");
    for (const u of active) {
      u.rallied = flags.some((f) => u !== f && distance(u, f) < 6);
      const x = u.x,
        z = u.z;
      brain(u, dt, active);
      u.walking = x !== u.x || z !== u.z;
      if (!u.wave && !u.roaming && distance(u, zones[u.zone]) > 18)
        moveToward(u, zones[u.zone], dt * 4.55);
    }
    for (let i = 0; i < active.length; i++) {
      const u = active[i];
      if (u.rush > 0 || u.charge > 0) continue;
      for (const v of active) {
        if (u === v || Math.abs(u.z - v.z) > 2.7) continue;
        const reach = u.boss || v.boss ? 2.34 : 1.33;
        const d = distance(u, v);
        if (d < reach)
          Object.assign(
            u,
            offset(u, Math.min(dt * 2.32, (reach - d) * 0.48), bearing(v, u)),
          );
      }
    }
  }
  return { encounter, plan, deploy, pursue };
}
