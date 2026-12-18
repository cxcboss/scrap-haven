import { fortification } from "./fort.js";
import { emptyHands } from "./hands.js";
import { heightAt } from "./terrain.js";
import { traversal } from "./traversal.js";
import { army, troops, linkedGuards } from "./army.js";
import { install } from "./relics.js";
import {
  baseCapacity,
  capacity,
  inventory,
  materials,
  vehicleTypes,
  xpCosts,
} from "./equipment.js";
import { combat } from "./combat.js";
import {
  shoreRadius,
  groves,
  circumference,
  pole,
  clamp,
  distance,
  bearing,
  offset,
  transport,
  rng,
  zones,
  nearest,
  lakes,
} from "./planet.js";
import { spatial, deposits } from "./locality.js";
import { generateWorld } from "./world.js";
import { recipes } from "./recipes.js";
import { objective } from "./objectives.js";

import {
  plans,
  fenceRadius,
  fenceArmor,
  onFence,
  canEnclose,
  crewLimit,
  origin,
  moveToward,
  damage,
  upgradeCost,
} from "./buildings.js";
function createGame(saved, onEvent = () => {}) {
  const { decor: decor, solid: solids, piles: piles } = generateWorld(),
    stock = deposits(piles),
    { nearLoot, nearPiles, parts } = stock,
    nearSolid = spatial(solids),
    nearDecor = spatial(decor),
    player = {
      x: 0,
      z: 0,
      hand: emptyHands(),
      vx: 0,
      vz: 0,
      rot: -0.29,
      hp: 100,
      heading: 0,
      water: 0,
      altitude: 0,
      charges: 2,
      recharge: 0,
      boost: 0,
      dodgeId: 0,
      shieldWait: 0,
      inv: 0,
      cool: 0,
      skillCD: 0,
      recoil: 0,
      wait: 0,
    },
    game = {
      player: player,
      decor: decor,
      solid: solids,
      piles: piles,
      version: 5,
      sandbox: false,
      caches: lakes.map((site, i) => ({
        ...site,
        kind: "blackBox",
        id: i,
        r: 1.07,
        taken: false,
      })),
      mods: {},
      paths: groves.map(() => 0),
      tides: {},
      shards: 0,
      sorties: 0,
      energy: 0,
      combo: 0,
      comboUntil: 0,
      downs: 0,
      record: 0,
      focusId: 0,
      markTime: 0,
      xp: 0,
      weapon: "gun",
      unlocked: ["blade", "gun"],
      teams: ["blade", "gun", "gun"],
      packLevel: 0,
      bag: [],
      nextEncounter: 24,
      gear: {},
      vehicle: null,
      driving: false,
      inside: null,
      returned: false,
      coins: 0,
      collected: 0,
      storySeen: false,
      launchPending: false,
      ending: false,
      pulls: [],
      streak: 0,
      chain: 0,
      nearLoot,
      nearDecor,
      nearPiles,
      parts,
      buildings: [],
      crew: [],
      enemies: [],
      shots: [],
      metal: 0,
      cores: 0,
      food: 0,
      level: 1,
      time: 0,
      moved: false,
      first: false,
      fridge: null,
      won: 0,
      plans: 0,
      fort: { ballista: 0, timber: 0, banner: 0 },
      raid: null,
      kills: 0,
      found: [0],
      cleared: [],
      jobs: [0, 0, 0],
      nextRain: 45,
      marker: null,
      waypoint: null,
      spawnId: 1e5,
      seed: 19,
      styleSeed: saved ? 0 : Math.floor(Math.random() * 4294967296),
      ammo: [],
      hazards: [],
    },
    emit = (f, l = player, m) => onEvent(f, l, m),
    home = () => game.buildings.find((f) => f.kind === "hut"),
    enough = ([metal, cores, coins = 0]) =>
      game.metal >= metal &&
      game.cores >= cores &&
      (game.sandbox || game.coins >= coins);
  function pay(cost) {
    if (!enough(cost)) return false;
    game.metal -= cost[0];
    game.cores -= cost[1];
    if (!game.sandbox) game.coins -= cost[2] || 0;
    return true;
  }
  const fort = fortification(game, fire, emit);
  const front = army(game, { emit, blocked, home, spawn, hurt, fire });
  const { move: movePlayer, dash } = traversal(game, emit, hit);
  const { playerAttack, escort, skill } = combat(game, emit, hit, fire);
  function blocked(point, radius, ignore) {
    return [lakes, nearSolid(point, radius + 6), game.buildings].some((group) =>
      group.some(
        (item) =>
          item !== ignore &&
          item.kind !== "wall" &&
          Math.abs(item.z - point.z) < item.r + radius &&
          distance(point, item) <
            (group === lakes
              ? shoreRadius(item, bearing(item, point))
              : item.r) +
              radius -
              0.015,
      ),
    );
  }
  const landing = { kind: "landing", x: 0, z: 0, rot: 0 };
  function gate() {
    const base = home();
    if (!base) return null;
    if (
      landing.pose === base.rot &&
      landing.x0 === base.x &&
      landing.z0 === base.z &&
      landing.count === game.buildings.length &&
      !blocked(landing, 0.5)
    )
      return landing;
    Object.assign(landing, {
      pose: base.rot,
      x0: base.x,
      z0: base.z,
      count: game.buildings.length,
    });
    for (let i = 0; i < 18; i++) {
      const angle = base.rot + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.349;
      const q = offset(base, 3.66, angle);
      if (!blocked(q, 0.5) && !touchesPile(q, 0.49))
        return Object.assign(landing, q, { rot: angle });
    }
    return Object.assign(landing, offset(base, 3.67, base.rot), {
      rot: base.rot,
    });
  }
  function touchesPile(point, radius) {
    return nearest(
      point,
      nearPiles(point, radius + 2.2),
      radius + 2.2,
      (pile) => !pile.empty && distance(point, pile) < radius + pile.r,
    );
  }
  function steep(site) {
    if (site.kind === "wall") return false;
    const centre = heightAt(site.x, site.z);
    for (let i = 0; i < 8; i++) {
      const edge = offset(site, site.r * 0.86, (i * Math.PI) / 4);
      if (Math.abs(heightAt(edge.x, edge.z) - centre) > 0.57) return true;
    }
    return false;
  }
  function valid(site) {
    if (
      game.raid &&
      (site.moving === home() || site.moving?.id === game.launchPending)
    )
      return false;
    if (site.kind === "wall") return canEnclose(site, game.buildings);
    const radius = site.r;
    return (
      !blocked(site, radius, site.moving) &&
      !steep(site) &&
      !game.buildings.some((b) => onFence(site, b, radius + 0.22)) &&
      distance(site, player) >
        radius + (game.driving ? game.vehicle.r : 0.45) &&
      (!game.fridge || distance(game.fridge, site) > radius + 1) &&
      !touchesPile(site, radius) &&
      (!game.vehicle ||
        distance(site, game.vehicle) > radius + game.vehicle.r ||
        game.driving)
    );
  }
  function free(f, l, m = 1.8) {
    for (let M = 0; M < 230; M++) {
      let A = offset(f, m + M * 0.086, M * 2.4);
      if (
        !blocked(A, l) &&
        distance(A, player) > l + 0.5 &&
        (!game.vehicle || distance(A, game.vehicle) > l + 1.52) &&
        !touchesPile(A, l)
      )
        return A;
    }
    return {
      x: f.x,
      z: f.z,
    };
  }
  function reward(f, l) {
    game.coins += l;
    emit("coin", f, l);
  }
  function enter(f = home()) {
    if (
      game.inside ||
      !f ||
      f.kind !== "hut" ||
      game.raid ||
      distance(player, f) > f.r + 2.45
    )
      return false;
    game.driving && ride();
    for (const l of game.pulls) delete l.pull;
    return (
      (game.pulls.length = 0),
      (game.pull = null),
      (player.hand = emptyHands()),
      (game.aim = null),
      (game.inside = {
        x: 0,
        z: 1.03,
        rot: Math.PI,
        hand: emptyHands(),
        vx: 0,
        vz: 0,
        house: f.id,
      }),
      (player.vx = player.vz = 0),
      (game.dest = null),
      emit("in", f),
      true
    );
  }
  function leave() {
    if (!game.inside) return;
    const f = game.buildings.find((m) => m.id === game.inside.house) || home();
    game.inside = null;
    let l = offset(f, 3.69, f.rot);
    (blocked(l, 0.415) || (game.vehicle && distance(l, game.vehicle) < 2.18)) &&
      (l = free(f, 0.42, 3.62));
    Object.assign(player, l, {
      rot: f.rot,
      inv: 2,
      water: 0,
    });
    emit("out", f);
  }
  // One vehicle is in the field at a time. Others remain in the garage.
  function deploy(kind, fromWorkshop = false) {
    const spec = vehicleTypes[kind];
    if (!spec || game.driving || (game.inside && !fromWorkshop)) return false;
    if (
      kind !== "trike" &&
      game.bag.length + game.pulls.length > baseCapacity(game)
    )
      return false;
    const centre = game.inside
      ? game.buildings.find((b) => b.id === game.inside.house)
      : player;
    const spot = free(centre, spec.r + 0.11, game.inside ? 4.9 : 2.42);
    if (distance(centre, spot) < 1) return false;
    if (!game.gear[spec.key] && !pay([0, 0, spec.price])) return false;
    game.gear[spec.key] = true;
    game.vehicle = { ...spot, kind, rot: centre.rot + 0.65, r: spec.r };
    game.dest = null;
    if (!game.inside) emit("motor", spot);
    return true;
  }
  function craft(key) {
    const recipe = recipes[key];
    if (!game.inside || !recipe || !enough(recipe.cost) || game.gear[key])
      return false;
    game.gear[key] = true;
    if (vehicleTypes[recipe.kind] && !deploy(recipe.kind, true)) {
      delete game.gear[key];
      return false;
    }
    pay(recipe.cost);
    emit("crafted", player, key);
    return true;
  }
  function ride() {
    if (!game.vehicle || game.inside || distance(player, game.vehicle) > 3.81)
      return false;
    if (!game.driving)
      Object.assign(player, {
        x: game.vehicle.x,
        z: game.vehicle.z,
        rot: game.vehicle.rot,
      });
    else {
      const f = offset(player, 1.97, player.rot + Math.PI / 2);
      blocked(f, 0.42)
        ? Object.assign(player, free(player, 0.42, 2.1))
        : Object.assign(player, f);
    }
    return (
      (game.driving = !game.driving),
      (game.dest = null),
      emit("motor", player),
      true
    );
  }
  function launch() {
    const f = nearest(player, game.buildings, 5.7, (l) => l.kind === "shuttle");
    return !f ||
      !game.crew.length ||
      !game.gear.radio ||
      game.raid ||
      game.inside ||
      game.cleared.length < 2
      ? false
      : (game.driving && ride(),
        game.returned
          ? ((game.ending = true), emit("ending", f), true)
          : ((game.launchPending = f.id), call(f, false, true)));
  }
  function moveIndoors(f, l, m) {
    const M = game.inside;
    if ((M.dest && (l || m) && (M.dest = null), M.dest)) {
      const T = Math.hypot(M.dest.x - M.x, M.dest.z - M.z);
      T < 0.21
        ? (M.dest = null)
        : ((l = (M.dest.x - M.x) / T), (m = (M.dest.z - M.z) / T));
    }
    const A = 4.35 / Math.max(1, Math.hypot(l, m)),
      P = 1 - Math.exp(-f * 20);
    M.vx += (l * A - M.vx) * P;
    M.vz += (m * A - M.vz) * P;
    (l || m) && (M.rot = Math.atan2(l, m));
    M.x = clamp(M.x + M.vx * f, -3.97, 3.97);
    M.z = clamp(M.z + M.vz * f, -2.24, 3.32);
    M.x < -2.51 && M.z < 0.76 && (M.x = -2.51);
    M.x > 2.6 && M.z < -0.83 && (M.z = -0.83);
    Math.abs(M.x) > 3.04 &&
      M.z > 1.72 &&
      M.z < 3.27 &&
      (M.x = Math.sign(M.x) * 3.04);
    player.hp = Math.min(maxHP(), player.hp + f * 8);
  }
  function build(f) {
    const { kind: l, x: m, z: M, moving: A, rot: P } = f,
      T = plans[l];
    if (
      game.inside ||
      !T ||
      !Number.isFinite(m + M + P) ||
      Math.abs(M) > pole ||
      Math.abs(m) > circumference / 2 ||
      (A && (!game.buildings.includes(A) || A.kind !== l)) ||
      !valid({
        ...f,
        r: A?.r ?? T.r,
      }) ||
      (!home() && l !== "hut") ||
      (l === "shuttle" && (!game.gear.radio || game.cleared.length < 2)) ||
      (!A && !pay(T.cost))
    )
      return false;
    const ye = A || {
      kind: l,
      r: T.r,
      level: 1,
      cool: 1,
      id: ++game.spawnId,
    };
    if (
      (Object.assign(ye, {
        x: m,
        z: M,
        rot: P,
        age: 0,
        armor: ye.armor ?? 75,
      }),
      A || game.buildings.push(ye),
      !game.first && l === "hut")
    ) {
      game.first = true;
      const Ke = Array.from(
          {
            length: 18,
          },
          (ke, M0) => offset(ye, 4.73, M0 * 0.349),
        ).filter(
          (ke) =>
            !blocked(ke, 0.98) &&
            distance(player, ke) > 2.93 &&
            !nearest(ke, piles, 2.36),
        ),
        ue = (ke) =>
          Math.abs(ke.x - player.x) * 0.4 +
          Math.abs(ke.z - player.z) * 0.76 +
          distance(player, ke) * 0.31 +
          Math.abs(distance(ke, player) - 4) * 0.9,
        pe = Ke.sort((ke, M0) => ue(ke) - ue(M0))[0] || free(ye, 1, 3.83);
      game.fridge = {
        ...pe,
        kind: "fridge",
        rot: -0.35,
        fall: 1.37,
        y: 12,
        r: 0.86,
      };
    }
    return (emit("build", ye), true);
  }
  function upgrade(f) {
    if (f === player) {
      if (game.level >= 6) return false;
      const cost = xpCosts[game.level];
      if (!game.sandbox) {
        if (game.xp < cost) return false;
        game.xp -= cost;
      }
      game.level++;
      player.hp = maxHP();
    } else {
      if (!game.buildings.includes(f) || f.level >= 3) return false;
      if (
        f.kind === "wall" &&
        !canEnclose(
          { ...f, moving: f, r: fenceRadius(f.level + 1) },
          game.buildings,
        )
      )
        return false;
      if (!pay(upgradeCost(f))) return false;
      if (f.kind === "wall") {
        f.r = fenceRadius(f.level + 1);
        f.armor = fenceArmor(f.level + 1);
      }
      f.level++;
      if (f === home() && game.raid) game.raid.shield += 36;
      f.age = 0;
      f.disabled = 0;
    }
    return (emit("build", f), true);
  }
  function remove(f) {
    if (
      !game.buildings.includes(f) ||
      (f.kind === "hut" &&
        game.buildings.filter((m) => m.kind === "hut").length === 1) ||
      (game.raid && (f === home() || f.id === game.launchPending))
    )
      return false;
    const l = [plans[f.kind].cost];
    for (let m = 1; m < f.level; m++)
      l.push(
        upgradeCost({
          ...f,
          level: m,
        }),
      );
    for (let m of l) {
      game.metal += m[0];
      game.cores += m[1];
      if (!game.sandbox) game.coins += m[2] || 0;
    }
    return (
      game.buildings.splice(game.buildings.indexOf(f), 1),
      emit("crash", f),
      true
    );
  }
  function recruit(f, l) {
    for (let m = 0; m < l && game.crew.length < crewLimit; m++) {
      const M = game.crew.length;
      game.crew.push({
        ...offset(f, 0.64, M * 2.4),
        kind: "alien" + (M % 7),
        idx: M,
        cool: 0.2 * M,
        rot: 0,
        job: 0,
        load: false,
      });
      game.jobs[0]++;
    }
    if (game.crew.length === 7) for (let j = 0; j < 3; j++) assign(0, 1);
  }
  // Assign combat positions independently of the original resident IDs.
  function refreshFormation() {
    let slot = 0;
    for (const member of game.crew)
      member.slot = member.job === 1 ? slot++ : null;
  }
  function assign(from, to) {
    if (!game.jobs[from] || game.jobs[to] === undefined || from === to)
      return false;
    const member = game.crew.findLast((m) => m.job === from);
    if (!member) return false;
    game.jobs[from]--;
    game.jobs[to]++;
    member.job = to;
    refreshFormation();
    member.target = null;
    if (member.load) game.metal += member.cargo;
    member.load = false;
    member.cool = 0.08;
    return true;
  }
  const maxHP = () =>
    100 + (game.level - 1) * 18 + (game.cleared.includes(3) ? 40 : 0);
  function spawn(pos, zone = 0, wave = 0, boss = false, kind, rank) {
    rank = rank ?? Math.max(0, zone - 1);
    kind =
      kind ||
      (boss
        ? "boss"
        : ["crab", "bot", "lancer", "bulwark", "mortar", "welder", "captain"][
            (zone + game.enemies.length) % 7
          ]);
    const spec = troops[kind];
    const hp = boss
      ? spec.hp + rank * 72 + rank * rank * 13
      : Math.round(spec.hp * (1 + 0.18 * rank));
    const enemy = {
      id: ++game.spawnId,
      x: pos.x,
      z: pos.z,
      kind,
      hp,
      max: hp,
      rank,
      zone,
      wave,
      boss,
      special: 1.25,
      cool: 0.83,
      rot: 0,
      charge: 0,
      s: spec.size,
    };
    game.enemies.push(enemy);
    return enemy;
  }
  if (saved) {
    const state = JSON.parse(saved);
    for (const saved of state.changes) Object.assign(piles[saved.id], saved);
    delete state.changes;
    Object.assign(player, state.player);
    Object.assign(game, state, { piles, player });
    player.hand = emptyHands();
    for (let l of game.crew) l.target = null;
    refreshFormation();
  } else {
    const f = rng(441);
    for (let l of zones.slice(1)) {
      spawn(free(l, 1.6, 5), l.id, 0, true);
      for (let m = 0; m < l.id + 1; m++) {
        let M = offset(l, 5.4 + f() * 6, m * 2.4 + 0.7);
        blocked(M, 0.61) && (M = free(M, 0.61, 1.25));
        spawn(M, l.id);
      }
    }
  }
  // Enumerating every piece is only needed by inventory diagnostics.
  Object.defineProperty(game, "loot", { get: () => piles.flatMap(parts) });
  function snapshot() {
    const {
      decor: f,
      solid: l,
      piles: deposits,
      shots: m,
      aim: M,
      pull: A,
      pulls: P,
      marker: T,
      combat: ye,
      dest: Ke,
      ...ue
    } = game;
    ue.changes = piles.filter((p) => p.seed != null || p.removed || p.empty);
    return JSON.stringify(ue, (pe, ke) => (pe === "target" ? void 0 : ke));
  }
  const maxBarrier = () => 115 + home().level * 36 + 22 * (game.mods.fort || 0);
  function call(f, l = false, m = false) {
    if (game.raid || game.inside || !home() || !f || !game.crew.length)
      return false;
    game.waypoint = null;
    const M = game.won + 1,
      groups = front.plan(l, m),
      A = groups.reduce((sum, list) => sum + list.length, 0);
    return (
      (game.raid = {
        wave: M,
        rally: 6,
        x: f.x,
        z: f.z,
        left: A,
        total: A,
        groups,
        stage: 0,
        bearing: player.heading + Math.PI - 0.28,
        next: 3.5,
        source: f.id,
        final: m,
        shield: maxBarrier(),
        first: l,
      }),
      (game.enemies = game.enemies.filter((u) => !u.roaming)),
      (game.hazards = []),
      (game.shots = []),
      emit("alarm", f),
      true
    );
  }
  function updateRaid(f) {
    let l = game.raid;
    if (l) {
      if (l.shield <= 0) {
        game.enemies = game.enemies.filter((m) => !m.wave);
        game.raid = null;
        game.launchPending = false;
        game.shots = [];
        game.hazards = [];
        game.nextEncounter = game.time + 28;
        emit("fail", home());
        return;
      }
      l.barrier = Math.max(0, (l.barrier || 0) - f);
      const before = l.stage;
      front.deploy(l, f);
      if (before !== l.stage) fort.resupply();
      !l.left &&
        !game.enemies.some((m) => m.wave) &&
        ((game.raid = null),
        game.won++,
        (game.plans =
          Math.min(game.won, 6) -
          Object.values(game.fort).reduce((sum, v) => sum + v, 0)),
        (game.nextEncounter = game.time + 40),
        (game.hazards = []),
        (game.cores += l.first ? 1 : 3),
        (game.metal += 16),
        l.first || recruit(home(), 3),
        reward(home(), l.first ? 20 : 30),
        l.final
          ? ((game.launchPending = false),
            (game.ending = true),
            (game.returned = true),
            emit(
              "ending",
              game.buildings.find((m) => m.id === l.source) || home(),
            ))
          : emit("victory", home(), l.first),
        (game.shots = game.shots.filter((m) => !m.bad)));
    }
  }
  function take(f) {
    if (!stock.take(f)) return false;
    const m = game.piles[f.pile];
    return (
      (m.remaining = (m.remaining ?? m.count) - 1),
      m.remaining ||
        ((m.empty = game.time + 64), reward(m, 8), emit("clean", m)),
      true
    );
  }
  function collect(item, multiplier = 1, manual = true) {
    if (!take(item)) return;
    if (!manual) {
      game.metal += materials[item.kind][2] * multiplier;
      if (item.kind === "cell") game.cores += multiplier;
      return;
    }
    game.bag.push(item.kind);
    game.collected++;
    game.xp++;
    game.chain = 0.85;
    emit("collect", player, { x: 1, chain: ++game.streak });
    if (game.bag.length === capacity(game)) emit("full");
  }
  function hasSpace() {
    // Reserve a slot at the start of each pull, including delayed burst pickups.
    return game.bag.length + game.pulls.length < capacity(game);
  }
  function pull(f, l = 0, m = false) {
    if (!hasSpace()) return;
    f.pull = {
      t: -l,
      duration: m ? 0.48 : game.gear.saw ? 0.38 : 0.522,
      phase: f.id * 2.4,
    };
    game.pulls.push(f);
    emit("pull", f);
  }
  const reach = () =>
    2.86 +
    (game.mods.magnet || 0) * 0.5 +
    game.level * 0.17 +
    (game.cleared.includes(2) ? 1 : 0) +
    (game.gear.saw ? 1.4 : 0);
  function approach(f) {
    if (!f || f.empty || game.inside) return;
    game.moved = true;
    const l = Math.min(reach() - 0.56, distance(f, player));
    let m = bearing(f, player);
    for (let M = 0; M < 16; M++) {
      const A = offset(f, l, m + (M % 2 ? -1 : 1) * Math.ceil(M * 0.5) * 0.394);
      if (!blocked(A, game.driving ? 0.86 : 0.43)) {
        game.dest = A;
        return;
      }
    }
    game.dest = {
      x: f.x,
      z: f.z,
    };
  }
  function vacuum(f) {
    if (
      ((game.chain -= f),
      game.chain <= 0 && (game.streak = 0),
      (game.suction = (game.suction || 0) - f),
      game.moved &&
        !game.aim &&
        (!player.hand.item ||
          player.hand.item === "vacuum" ||
          game.time > player.hand.busyUntil - 0.57) &&
        hasSpace() &&
        game.suction <= 0)
    ) {
      const l = reach(),
        m = nearest(
          player,
          nearPiles(player, l),
          l,
          (M) => !M.empty && parts(M).some((A) => !A.pull),
        );
      if (m) {
        const M = nearest(
          player,
          parts(m),
          l + m.r,
          (A) => A.pile === m.id && !A.pull,
        );
        M && (pull(M), (game.suction = game.gear.saw ? 0.055 : 0.087));
      }
    }
    for (const l of game.pulls) {
      l.pull.t += f;
      l.pull.t >= l.pull.duration && collect(l);
    }
    game.pulls = game.pulls.filter((l) => l.pull.t < l.pull.duration);
    game.pull = game.pulls[0] || null;
  }
  function pulse() {
    if (game.inside || (player.cool > 0 && game.energy < 100)) return false;
    const burst = game.energy >= 100;
    let f =
      (burst ? 8.86 : 4.8) + game.level * 0.21 + (game.mods.magnet || 0) * 0.8;
    player.cool = 4.3 - game.level * 0.23 - (game.cleared.includes(5) ? 1 : 0);
    player.inv = burst ? 0.79 : 0.39;
    if (burst) {
      game.energy = 0;
      emit("nova", player, f);
    }
    for (const l of game.enemies)
      if (l.hp > 0 && distance(player, l) < f) {
        hit(
          l,
          (burst ? 49 : 15) + game.level * (burst ? 5 : 3),
          player,
          burst ? 2.62 : 1.79,
          true,
        );
        l.charge = 0;
        l.rush = 0;
        l.stun = l.boss ? 0.18 : burst ? 1.2 : 0.57;
        l.cool = 0.65;
      }
    return (
      (game.shots = game.shots.filter(
        (l) => !l.bad || distance(l, player) > f,
      )),
      (game.moved = true),
      nearLoot(player, f)
        .filter(
          (l) =>
            !l.pull &&
            Math.abs(player.z - piles[l.pile].z) < f &&
            distance(piles[l.pile], player) < f,
        )
        .slice(0, 22)
        .forEach((l, m) => pull(l, m * 0.028, true)),
      emit("pulse", player, f),
      true
    );
  }
  function fire(f, l, m, M = false, A = 0, weapon = null, special = false) {
    let P = bearing(f, l) + A,
      T = M ? (f.kind === "bot" ? "warArrow" : "slingStone") : "bolt",
      ye = M ? 6.4 : 19;
    const Ke = f.kind === "tower" ? 1.92 : f.boss ? 1.85 : 1;
    let ue = offset(f, f.boss ? 1.17 : 0.79, P);
    f === player && (ue = offset(ue, 0.469, P + Math.PI / 2));
    M || (P = bearing(ue, l) + A);
    const pe =
      !special && f === player && weapon === "gun" && !A && game.ammo.pop();

    pe && (m += pe === "rim" ? 6 : pe === "tin" ? 4 : 2);
    game.shots.push({
      ...ue,
      kind: pe || T,
      junk: pe,
      weapon,
      s: pe ? 0.82 : 1,
      rot: P,
      side: A,
      vx: ye * Math.sin(P),
      vz: ye * Math.cos(P),
      life: M ? 2.17 : 0.75,
      y: f === player && game.driving ? 1.78 : Ke,
      damage: m,
      heavy: special || (f === player && player.empowered),
      bad: M,
      target: M ? null : l,
    });
    A || emit(M ? "loose" : "shoot", f);
  }
  function charge(value) {
    const before = game.energy;
    game.energy = Math.min(100, game.energy + value);
    if (before < 100 && game.energy >= 100) {
      player.cool = 0;
      emit("charged", player);
    }
  }
  function hit(f, l, m, M = 0.263, heavy = false) {
    if (f.hp <= 0) return;
    const strong = heavy || m?.heavy || (m === player && player.empowered);
    const frontal =
      f.kind === "bulwark" &&
      !f.stun &&
      !f.charge &&
      m &&
      Math.cos(bearing(f, m) - f.rot) > 0.26;
    if (frontal && !strong) {
      l = Math.max(1, Math.round(l * 0.39));
      M *= 0.12;
      emit("guard", f);
    }
    if (f.boss && linkedGuards(game, f).length)
      l = Math.ceil(l * (strong ? 0.52 : 0.19));
    if (f.kind === "bulwark") M *= 0.28;
    damage(f, l);
    f.heavy = !!strong;
    charge(strong ? 4 : 1.3);
    if (!f.boss && m && M) {
      const A = offset(f, M, bearing(m, f));
      const crosses = game.buildings.some(
        (w) =>
          w.kind === "wall" &&
          w.armor > 0 &&
          (distance(f, w) - w.r) * (distance(A, w) - w.r) < 0,
      );
      if (!crosses && !blocked(A, 0.32)) Object.assign(f, A);
    }
    emit("hit", f, l);
  }
  function hurt(amount) {
    if (player.boost > 0 && !player.parried) {
      player.parried = true;
      player.counter = 2.5;
      player.charges = Math.min(2, player.charges + 1);
      if (player.charges === 2) player.recharge = 0;
      charge(24);
      game.reload = 0;
      emit("parry", player);
      return;
    }
    if (player.inv > 0) return;
    if (game.mods.shield && !player.shieldWait) {
      player.shieldWait = 13 - game.mods.shield;
      player.inv = 0.48;
      emit("absorb", player);
      return;
    }
    damage(player, amount);
    player.inv = 0.43;
    player.wait = 5.5;
    emit("hurt", player, amount);
    if (player.hp) return;
    game.downs++;
    const homebase = home() || origin;
    Object.assign(player, free(homebase, 0.46, 2.96), {
      hp: maxHP(),
      inv: 3,
      wait: 0,
      hand: emptyHands(),
      vx: 0,
      vz: 0,
      charges: 2,
      recharge: 0,
      boost: 0,
      heading: 0,
    });
    game.dest = game.waypoint = null;
    game.driving = false;
    game.metal -= Math.min(8, Math.floor(game.metal * 0.12));
    game.combo = game.energy = game.focusId = 0;
    game.nextEncounter = game.time + 29;
    if (game.raid) game.raid.shield = 0;
    game.hazards.length = 0;
    game.withdraw = true;
    emit("revive", player);
  }
  function updateShots(f) {
    for (let l of game.shots)
      if (((l.life -= f), l.bad)) {
        const m = {
          x: l.x,
          z: l.z,
        };
        Object.assign(l, offset(l, 6.4 * f, l.rot));
        l.rot += transport(m, l);
        const barrier = game.buildings.find(
          (wall) => wall.armor > 0 && onFence(l, wall, 0.35),
        );
        barrier
          ? ((barrier.armor = Math.max(0, barrier.armor - l.damage * 0.35)),
            emit("block", l),
            (l.life = 0))
          : distance(l, player) < 0.76
            ? (hurt(l.damage), (l.life = 0))
            : game.raid &&
              distance(l, home()) < 2.68 &&
              (game.raid.barrier ||
                ((game.raid.shield -= l.damage), (game.raid.barrier = 0.19)),
              emit("block", l),
              (l.life = 0));
      } else {
        let m = l.target;
        if (!m || !m.hp) {
          l.life = 0;
          continue;
        }
        if (
          (l.side && l.life > 0.64
            ? Object.assign(l, offset(l, 19 * f, l.rot))
            : moveToward(l, m, 20 * f),
          (l.y += (1 - l.y) * f * 9),
          distance(l, m) < (m.boss ? 1.38 : 0.58))
        ) {
          if (
            (hit(m, l.damage, l, l.kind === "rim" ? 2 : 0.263),
            l.kind === "tin")
          )
            for (let M of game.enemies)
              M !== m && distance(M, m) < 3 && hit(M, 9, l, 0.72);
          l.life = 0;
        }
      }
    game.shots = game.shots.filter((l) => l.life > 0);
  }
  function updateHazards(f) {
    for (let l of game.hazards) {
      l.time -= f;
      if (l.time <= 0) {
        if (distance(l, player) < l.r) hurt(l.damage);
        if (l.wave && game.raid && distance(l, home()) < l.r + 1.85) {
          game.raid.shield -= 13;
          emit("block", home());
        }
        emit("blast", l);
      }
    }
    game.hazards = game.hazards.filter((l) => l.time > 0);
  }
  // Each guardian calls a different pair of escorts once. Players can break
  // the link with focus fire, drag the guardian away, or wait for it to fade.
  function reinforce(boss) {
    const guardTypes = [
      null,
      ["lancer", "bot"],
      ["welder", "crab"],
      ["bot", "bulwark"],
      ["bulwark", "mortar"],
      ["lancer", "mortar"],
      ["captain", "welder"],
    ];
    boss.shieldUntil = game.time + 8;
    const a = bearing(boss, player);
    guardTypes[boss.zone].forEach((kind, i) => {
      let point;
      for (let trial = 0; trial < 12; trial++) {
        point = offset(
          boss,
          3.25 + trial * 0.12,
          a + (i ? 1 : -1) * (0.97 + trial * 0.43),
        );
        if (!blocked(point, 0.57) && !nearest(point, game.enemies, 1.27)) break;
      }
      const guard = spawn(point, boss.zone, 0, false, kind, boss.rank);
      guard.link = boss.id;
      guard.rot = bearing(guard, player);
    });
    emit("reinforce", boss);
  }
  function bossSkill(f, l) {
    if (
      !f.boss ||
      !f.zone ||
      distance(f, player) > 10 ||
      ((f.special -= l), f.special > 0)
    )
      return;
    const m = f.zone,
      M = f.rank,
      A = bearing(f, player);
    f.special = (f.hp < f.max * 0.48 ? 2.41 : 3.65) - M * 0.093;
    const P = (T, ye, Ke) => {
      game.hazards.push({
        x: T.x,
        z: T.z,
        time: Ke,
        lifetime: Ke,
        r: ye,
        damage: 16 + M * 3,
        zone: m,
      });
    };
    if ((m === 1 && P(player, 1.84, 1.24), m === 2))
      for (let T = 0; T < 4; T++)
        P(
          offset(player, T === 0 ? 0 : 2.69, A + T * 2.094),
          1.57,
          1 + T * 0.229,
        );
    if (m === 3)
      for (let T = 0; T < 5; T++)
        P(
          offset(player, (T - 2) * 1.97, A + Math.PI / 2),
          1.42,
          0.8 + 0.144 * T,
        );
    if (m === 4)
      for (let T = 0; T < 6; T++)
        P(offset(f, T * 1.98, A), 1.79, 0.66 + T * 0.12);
    if (m === 5 || m === 6) {
      for (let T = 0; T < 6; T++)
        P(offset(player, 3.14, A + T * 1.047), 1.627, 0.85 + T * 0.112);
      if ((P(player, 1.91, m === 6 ? 0.72 : 1.52), m === 6))
        for (let T = 0; T < 8; T++) fire(f, player, 15, true, T * 0.7854);
    }
  }
  function updateEnemies(dt) {
    // Process each kill once, including secondary kills from chain fuses.
    for (const enemy of game.enemies) {
      if (
        !enemy.boss ||
        !enemy.zone ||
        enemy.hp <= 0 ||
        distance(enemy, player) > 15
      )
        continue;
      if (enemy.hp <= enemy.max * 0.58 && !enemy.shieldUntil) reinforce(enemy);
      bossSkill(enemy, dt);
    }
    const queue = game.enemies.filter((u) => u.hp <= 0);
    while (queue.length) {
      const u = queue.shift();
      game.kills++;
      game.combo = game.time < game.comboUntil ? game.combo + 1 : 1;
      game.comboUntil = game.time + 3.35;
      game.record = Math.max(game.record, game.combo);
      emit(u.boss ? "crash" : "pop", u);
      if (game.mods.splitter) {
        emit("fuse", u);
        for (const v of game.enemies)
          if (v.hp > 0 && distance(u, v) < 3) {
            hit(v, 5 + 3 * game.mods.splitter, u, 0.24, true);
            if (!v.hp) queue.push(v);
          }
      }
      if (u.wave && game.raid)
        game.raid.rally = Math.min(6, game.raid.rally + 1);
      game.xp += u.boss ? 45 : 6;
      game.metal += u.boss ? 18 : 1;
      game.coins += u.boss ? 35 : u.wave ? 2 : 3;
      if (u.boss || game.kills % 5 === 0) game.cores += u.boss ? 3 : 1;
      charge(u.boss ? 35 : 7 + Math.min(4, game.combo));
      if (u.zone && u.boss && !game.cleared.includes(u.zone)) {
        game.cleared.push(u.zone);
        game.hazards = game.hazards.filter((h) => h.zone !== u.zone);
        emit("cleared", u, u.zone);
      }
    }
    game.enemies = game.enemies.filter(
      (u) => u.hp > 0 && (!u.roaming || distance(u, player) < 29),
    );
    front.pursue(dt);
    if (game.withdraw) {
      game.enemies = game.enemies.filter((u) => !u.roaming);
      game.shots = [];
      game.withdraw = false;
    }
    if (game.time >= game.comboUntil) game.combo = 0;
  }
  function updateColony(f) {
    for (let l of game.buildings)
      if (
        ((l.age += f),
        (l.flash = Math.max(0, (l.flash || 0) - f)),
        (l.cool -= f),
        !(l.cool > 0))
      ) {
        if (l.kind === "wall") {
          game.combat ||
            (l.armor = Math.min(fenceArmor(l.level), l.armor + f * 16));
          continue;
        }
        if (l.kind === "forge" || l.kind === "mint")
          game.metal >= 16
            ? l.kind === "forge"
              ? ((game.metal -= 4),
                game.cores++,
                emit("chip", l),
                (l.cool = 20 / l.level))
              : ((game.metal -= 3), reward(l, 5), (l.cool = 16 / l.level))
            : (l.cool = 1);
        else if (l.kind === "mill") {
          const m = nearest(
            l,
            nearLoot(l, 12 + l.level),
            12 + l.level - 1,
            (M) => !M.pull,
          );
          m
            ? (collect(m, 2, false), emit("suck", m, l), (l.cool = 6 / l.level))
            : (l.cool = 1);
        } else if (l.kind === "farm") {
          game.food = Math.min(game.food + 1, 30);
          l.cool = 28 / l.level;
          emit("harvest", l);
        } else if (l.kind === "tower") {
          if (game.inside) continue;
          const m = nearest(l, game.enemies, 10 + l.level);
          m
            ? ((l.rot = bearing(l, m)),
              fire(
                l,
                m,
                Math.round(
                  (8 + l.level * 4) * (1 + 0.15 * (game.mods.turret || 0)),
                ),
              ),
              (l.flash = 0.116),
              (l.cool =
                0.721 / l.level ** 0.5 / (game.cleared.includes(4) ? 1.35 : 1)))
            : (l.cool = 0.118);
        } else l.cool = 1;
      }
    for (let l of game.crew) {
      const m =
        l.job === 1
          ? null
          : nearest(l, game.buildings, Infinity, (b) => b.kind === "hut");
      if (!m && l.job !== 1) continue;
      l.cool -= f;
      let M;
      if (l.job === 1) {
        if (game.inside) continue;
        escort(l, f);
        continue;
      } else
        l.job === 2
          ? ((M = offset(
              m,
              2.61 + (l.idx % 3) * 0.65,
              l.idx * 2.4 + game.time * 0.171,
            )),
            l.cool <= 0 &&
              game.metal >= 9 &&
              ((game.metal -= 5), game.cores++, (l.cool = 24), emit("chip", l)))
          : (l.target &&
              (!parts(piles[l.target.pile]).includes(l.target) ||
                l.target.pull) &&
              (l.target = null),
            l.load
              ? ((M = offset(m, 3.15, bearing(m, l))),
                distance(l, m) < 3.47 &&
                  ((l.load = false),
                  (game.metal += l.cargo),
                  (l.cool = 4.5),
                  emit("deposit", l, l.cargo)))
              : l.cool <= 0 &&
                !l.target &&
                ((l.target = nearest(
                  m,
                  nearLoot(m, 15),
                  15,
                  (A) => !A.pull && !game.crew.some((P) => P.target === A),
                )),
                l.target || (l.cool = 1.183)),
            l.target &&
              ((M = l.target),
              distance(l, l.target) < 0.76 &&
                (take(M),
                (l.cargo = M.kind === "tin" ? 2 : 4),
                M.kind === "cell" && game.cores++,
                (l.target = null),
                (l.load = true))),
            M ||
              (M = offset(
                m,
                2.62 + (l.idx % 3),
                l.idx * 2.4 + game.time * 0.091,
              )));
      l.walk = distance(l, M) > 0.258;
      l.walk
        ? ((l.rot = bearing(l, M)), moveToward(l, M, f * 2.99))
        : (l.rot = 0);
    }
  }
  function respawn() {
    for (let f of piles)
      f.empty &&
        f.empty < game.time &&
        distance(f, player) > 6 &&
        !blocked(f, f.r) &&
        !game.buildings.some((b) => onFence(f, b, f.r)) &&
        (!game.vehicle || distance(f, game.vehicle) > 3) &&
        (stock.restock(f, game.seed++, game.spawnId + 1),
        (game.spawnId += f.count),
        delete f.empty,
        (f.remaining = f.count),
        emit("rain", f));
  }
  function tick(f, l = 0, m = 0) {
    if (f > 0.034) {
      for (let P = 0, T = Math.ceil(f / 0.033); P < T; P++) tick(f / T, l, m);
      return;
    }
    if (game.ending) return;
    if (((game.time += f), game.inside)) {
      game.combat = false;
      game.nextEncounter = Math.max(game.nextEncounter, game.time + 10);
      moveIndoors(f, l, m);
      updateColony(f);
      game.time > game.nextRain && (respawn(), (game.nextRain = game.time + 6));
      return;
    }
    movePlayer(f, l, m);
    if (game.moved && !game.raid && game.time >= game.nextEncounter) {
      if (game.combat || game.fridge || !front.encounter())
        game.nextEncounter = game.time + 7;
    }
    const M = nearest(player, zones);
    if (
      (game.found.includes(M.id) || (game.found.push(M.id), emit("zone", M)),
      game.fridge)
    ) {
      let P = game.fridge;
      P.fall -= f;
      P.y = Math.max(0, 12 - 6.4 * (1.37 - P.fall) ** 2);
      P.fall < 0 && !P.landed && ((P.landed = true), emit("land", P));
      P.landed &&
        distance(player, P) < 2.412 &&
        (recruit(P, 7),
        (game.fridge = null),
        (game.dest = null),
        emit("crew", P),
        reward(P, 10));
    }
    for (let P of [
      "cool",
      "skillCD",
      "cycle",
      "inv",
      "wait",
      "counter",
      "shieldWait",
    ])
      player[P] = Math.max(0, (player[P] || 0) - f);
    if (
      ((player.recoil = Math.max(0, player.recoil - 1.76 * f)),
      !player.wait && player.hp < maxHP())
    ) {
      let P = nearest(player, game.buildings, 4, (ye) => ye.kind === "hut"),
        T = game.combat ? 0 : P ? P.level * 15 : 1.24;
      game.food &&
        player.hp < maxHP() * 0.69 &&
        (game.food--,
        (player.hp = Math.min(maxHP(), player.hp + 29)),
        emit("eat", player));
      player.hp = Math.min(maxHP(), player.hp + f * T);
    }
    vacuum(f);
    updateRaid(f);
    playerAttack(f);
    updateShots(f);
    updateHazards(f);
    updateEnemies(f);
    updateColony(f);
    game.moved &&
      game.time > game.nextRain &&
      ((game.nextRain = game.time + 6), respawn());
    const A = objective(game);
    game.marker =
      game.waypoint ||
      (game.raid
        ? distance(player, home()) > 14
          ? home()
          : nearest(
              home(),
              game.enemies,
              18,
              (u) => u.wave && u.kind === "mortar",
            ) ||
            nearest(home(), game.enemies, Infinity, (P) => P.wave) ||
            home()
        : game.fridge ||
          (A === "cache" &&
            nearest(player, game.caches, Infinity, (o) => !o.taken)) ||
          (A === "collect"
            ? nearest(player, nearPiles(player, 30), 30, (P) => !P.empty) ||
              nearest(player, piles, Infinity, (P) => !P.empty)
            : A === "radio" || A === "start"
              ? home()
              : A === "launch"
                ? nearest(
                    player,
                    game.buildings,
                    1 / 0,
                    (P) => P.kind === "shuttle",
                  )
                : A === "boss"
                  ? nearest(player, game.enemies, 1 / 0, (P) => P.boss)
                  : null));
  }
  return Object.assign(game, {
    maxBarrier,
    volley: fort.volley,
    upgradeFort: fort.upgradeFort,
    ...inventory(game, pay, emit),
    deploy,
    encounter: front.encounter,
    dash,
    skill,
    steep,
    target(unit) {
      if (!unit || !game.enemies.includes(unit)) return;
      game.focusId = unit.id;
      game.markTime = game.time + 6;
      emit("target", unit);
      return skill(unit);
    },
    install(id) {
      if (!install(game, id)) return false;
      emit("installed", player, id);
      return true;
    },
    testSquad() {
      if (!game.sandbox || game.crew.length) return false;
      recruit(player, 3);
      for (let j = 0; j < 3; j++) assign(0, 1);
      game.moved = true;
      return true;
    },
    home: home,
    gate,
    enter: enter,
    leave: leave,
    ride: ride,
    craft: craft,
    launch: launch,
    approach: approach,
    reach: reach,
    rest() {
      if (game.inside) {
        for (let f = 0; f < 80; f++) tick(0.5);
        player.hp = maxHP();
        emit("rest");
      }
    },
    blocked: blocked,
    valid: valid,
    free: free,
    enough: enough,
    build: build,
    upgrade: upgrade,
    remove: remove,
    assign: assign,
    maxHP: maxHP,
    pulse: pulse,
    call: call,
    snapshot: snapshot,
    tick: tick,
  });
}
export { createGame };
