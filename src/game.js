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
  clamp,
  distance,
  bearing,
  offset,
  step,
  transport,
  rng,
  zones,
  nearest,
  lakes,
} from "./planet.js";
import { generateWorld, scatterLoot } from "./world.js";
import { recipes } from "./recipes.js";
import { objective, waterDepth } from "./objectives.js";
import { findPath } from "./path.js";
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
    loot = piles.flatMap((f) => scatterLoot(f, 235 + f.id, 1e4 + f.id * 24)),
    player = {
      x: 0,
      z: 0,
      vx: 0,
      vz: 0,
      rot: -0.29,
      hp: 100,
      heading: 0,
      water: 0,
      inv: 0,
      cool: 0,
      recoil: 0,
      wait: 0,
    },
    game = {
      player: player,
      decor: decor,
      solid: solids,
      piles: piles,
      version: 3,
      sandbox: true,
      xp: 0,
      weapon: "gun",
      unlocked: ["blade", "gun"],
      teams: ["blade", "gun", "gun"],
      packLevel: 0,
      bag: [],
      nextEncounter: 19,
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
      loot: loot,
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
      raid: null,
      kills: 0,
      found: [0],
      cleared: [],
      jobs: [0, 0, 0],
      nextRain: 45,
      marker: null,
      waypoint: null,
      spawnId: 2e4,
      seed: 19,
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
  const { playerAttack, escort } = combat(game, emit, hit, fire);
  function blocked(point, radius, ignore) {
    return [lakes, solids, game.buildings].some((group) =>
      group.some(
        (item) =>
          item !== ignore &&
          item.kind !== "wall" &&
          Math.abs(item.z - point.z) < item.r + radius &&
          distance(point, item) < item.r + radius - 0.015,
      ),
    );
  }
  function touchesPile(point, radius) {
    return nearest(
      point,
      piles,
      radius + 2.2,
      (pile) => !pile.empty && distance(point, pile) < radius + pile.r,
    );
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
      (game.aim = null),
      (game.inside = {
        x: 0,
        z: 1.03,
        rot: Math.PI,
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
      Math.abs(M) > 60 ||
      Math.abs(m) > 120 ||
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
  function spawn(f, l = 0, m = 0, M = false) {
    const A = M ? Math.max(l, m) : Math.max(l, m) - 1,
      P = M ? 120 + A * 59 + A * A * 11 : 18 + A * 9;
    game.enemies.push({
      x: f.x,
      z: f.z,
      kind: M ? "boss" : m || l % 2 ? "crab" : "bot",
      hp: P,
      max: P,
      rank: A,
      zone: l,
      wave: m,
      boss: M,
      special: 1.25,
      cool: 0.97,
      rot: 0,
      charge: 0,
    });
  }
  if (saved) {
    let f = JSON.parse(saved);
    piles.splice(0, piles.length, ...f.piles);
    Object.assign(game, f, {
      piles: piles,
    });
    Object.assign(player, f.player);
    game.player = player;
    for (let l of game.loot) delete l.pull;
    for (let l of piles) l.remaining = 0;
    for (let l of game.loot) piles[l.pile].remaining++;
    for (let l of game.crew) l.target = null;
    refreshFormation();
    if (!f.version) {
      // Preserve partial deposits, resident jobs and completed missions from v0.2.
      for (const pile of piles) {
        pile.type = pile.id % 5;
        pile.count = 11;
        pile.s = [0.84, 1, 1.14][pile.id % 3];
        pile.r = 1.48 * pile.s;
      }
      game.nextEncounter = game.time + 19;
      game.xp = game.collected + game.kills * 7;
      const walls = game.buildings.filter((b) => b.kind === "wall");
      game.buildings = game.buildings.filter((b) => b.kind !== "wall");
      for (const wall of walls) {
        const circle = { ...wall, r: fenceRadius(wall.level) };
        const atHome = home() && { ...circle, x: home().x, z: home().z };
        if (atHome && canEnclose(atHome, game.buildings))
          game.buildings.push(atHome);
        else if (canEnclose(circle, game.buildings))
          game.buildings.push(circle);
        else {
          game.metal += plans.wall.cost[0];
          for (let level = 1; level < wall.level; level++) {
            const [metal, cores] = upgradeCost({ ...wall, level });
            game.metal += metal;
            game.cores += cores;
          }
        }
      }
    }
    // Never grow the new groves through an existing settlement.
    for (let index = decor.length - 1; index >= 0; index--) {
      const item = decor[index];
      if (
        game.buildings.some(
          (b) => b.kind !== "wall" && distance(item, b) < b.r + item.r,
        )
      ) {
        decor.splice(index, 1);
        if (item.r) solids.splice(solids.indexOf(item), 1);
      }
    }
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
  function snapshot() {
    const {
      decor: f,
      solid: l,
      shots: m,
      aim: M,
      pull: A,
      pulls: P,
      marker: T,
      combat: ye,
      dest: Ke,
      ...ue
    } = game;
    return JSON.stringify(ue, (pe, ke) => (pe === "target" ? void 0 : ke));
  }
  function call(f, l = false, m = false) {
    if (game.raid || game.inside || !home() || !f || !game.crew.length)
      return false;
    game.waypoint = null;
    const M = game.won + 1,
      A = l ? 8 : m ? 20 : 8 + M * 3;
    return (
      (game.raid = {
        wave: M,
        x: f.x,
        z: f.z,
        left: A,
        total: A,
        next: l ? 4.7 : 2.5,
        source: f.id,
        final: m,
        shield: 85 + home().level * 22,
        first: l,
      }),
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
        emit("fail", home());
        return;
      }
      if (
        ((l.next -= f),
        (l.barrier = Math.max(0, (l.barrier || 0) - f)),
        l.left && l.next < 0)
      ) {
        let m = 2.399 * l.left + game.time * 0.03,
          M = l.first ? 11.5 : 14,
          A = offset(home(), M, m);
        if (
          (blocked(A, 0.6) && (A = free(home(), 0.6, M)),
          spawn(A, 0, l.wave, !l.first && l.left === 1),
          l.final)
        ) {
          let P = game.enemies.at(-1);
          P.max = P.hp = P.boss ? 550 : 66;
          P.rank = 4;
        }
        l.left === 1 && !l.first && emit("siege", A);
        l.left--;
        l.next = l.first ? 1.6 : clamp(1.47 - l.wave * 0.08, 0.61, 1.36);
      }
      !l.left &&
        !game.enemies.some((m) => m.wave) &&
        ((game.raid = null),
        game.won++,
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
    const l = game.loot.indexOf(f);
    if (l === -1) return false;
    game.loot.splice(l, 1);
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
    2.66 +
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
      game.moved && hasSpace() && game.suction <= 0)
    ) {
      const l = reach(),
        m = nearest(
          player,
          piles,
          l,
          (M) => !M.empty && game.loot.some((A) => A.pile === M.id && !A.pull),
        );
      if (m) {
        const M = nearest(
          player,
          game.loot,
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
    if (game.inside || player.cool > 0) return false;
    let f = 4.8 + game.level * 0.29;
    player.cool = 4.7 - game.level * 0.28 - (game.cleared.includes(5) ? 1 : 0);
    player.inv = 0.52;
    for (let l of game.enemies)
      distance(player, l) > f ||
        (hit(l, 24 + game.level * 7, player, 1.8),
        (l.charge = 0),
        (l.cool = 0.65));
    return (
      (game.shots = game.shots.filter(
        (l) => !l.bad || distance(l, player) > f,
      )),
      (game.moved = true),
      game.loot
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
  function fire(f, l, m, M = false, A = 0, weapon = null) {
    let P = bearing(f, l) + A,
      T = M ? "laser" : "bolt",
      ye = M ? 6.4 : 19;
    const Ke = f.kind === "tower" ? 1.92 : f.boss ? 1.85 : 1;
    let ue = offset(f, f.boss ? 1.17 : 0.79, P);
    f === player && (ue = offset(ue, 0.469, P + Math.PI / 2));
    M || (P = bearing(ue, l) + A);
    const pe = f === player && weapon === "gun" && !A && game.ammo.pop();

    pe && (m += pe === "rim" ? 10 : pe === "tin" ? 6 : 3);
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
      bad: M,
      target: M ? null : l,
    });
    A || emit(M ? "laser" : "shoot", f);
  }
  function hit(f, l, m, M = 0.263) {
    if ((damage(f, l), !f.boss && m)) {
      let A = offset(f, M, bearing(m, f));
      // Knockback must not push enemies through a working fence.
      const crosses = game.buildings.some(
        (w) =>
          w.kind === "wall" &&
          w.armor > 0 &&
          (distance(f, w) - w.r) * (distance(A, w) - w.r) < 0,
      );
      if (!crosses && !blocked(A, 0.38)) Object.assign(f, A);
    }
    emit("hit", f, l);
  }
  function hurt(f) {
    if (
      !(player.inv > 0) &&
      (damage(player, f),
      (player.inv = 0.567),
      (player.wait = 4.5),
      emit("hurt", player, f),
      !player.hp)
    ) {
      const l = home() || origin;
      Object.assign(player, free(l, 0.46, 2.7), {
        hp: maxHP(),
        inv: 4,
        wait: 0,
        vx: 0,
        vz: 0,
      });
      game.dest = game.waypoint = null;
      game.driving = false;
      player.heading = 0;
      game.metal = Math.max(
        0,
        game.metal - Math.min(8, Math.floor(game.metal * 0.12)),
      );
      emit("revive", player);
    }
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
      !(l.time > 0) &&
        (distance(l, player) < l.r && hurt(l.damage), emit("blast", l));
    }
    game.hazards = game.hazards.filter((l) => l.time > 0);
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
  function encounter() {
    if (game.raid || game.inside || game.ending) return false;
    const slots = 14 - game.enemies.filter((e) => e.roaming).length;
    if (slots <= 0) return false;
    const count = Math.min(
      slots,
      3 + Math.floor(Math.random() * 4) + Math.min(3, game.jobs[1]),
    );
    const angle = Math.random() * Math.PI * 2;
    let spawned = 0;
    for (let index = 0; index < count; index++) {
      for (let attempt = 0; attempt < 18; attempt++) {
        const p = offset(
          player,
          9.6 + Math.random() * 2.9,
          angle + index * 1.39 + Math.random() * 0.81 + attempt,
        );
        if (
          blocked(p, 0.65) ||
          game.buildings.some(
            (b) =>
              b.kind === "wall" && b.armor > 0 && distance(p, b) < b.r + 0.75,
          )
        )
          continue;
        spawn(p);
        const enemy = game.enemies.at(-1);
        const rank =
          Math.floor((game.level - 1) * 0.65) + Math.min(3, game.won);
        enemy.roaming = true;
        enemy.rank = rank;
        enemy.kind = Math.random() < 0.64 ? "crab" : "bot";
        enemy.s = 0.84 + Math.random() * 0.37;
        enemy.max = enemy.hp = Math.ceil((24 + rank * 10) * enemy.s);
        spawned++;
        break;
      }
    }
    if (spawned) {
      game.moved = true;
      emit("ambush", player, spawned);
    }
    game.nextEncounter = game.time + 22 + Math.random() * 19;
    return spawned > 0;
  }
  function updateEnemies(f) {
    game.combat = !!game.raid;
    for (let l of game.enemies) {
      if (l.hp <= 0) {
        emit(l.boss ? "crash" : "pop", l);
        game.kills++;
        game.xp += l.boss ? 45 : 8;
        reward(l, l.boss ? 35 : l.wave ? 6 : 9);
        game.metal += l.boss ? 18 : 3;
        (l.boss || game.kills % 3 === 0) && (game.cores += l.boss ? 3 : 1);
        l.zone &&
          l.boss &&
          !game.cleared.includes(l.zone) &&
          (game.cleared.push(l.zone),
          (game.hazards = game.hazards.filter((T) => T.zone !== l.zone)),
          emit("cleared", l, l.zone));
        continue;
      }
      if (!l.wave && !l.roaming && distance(l, player) > 13) {
        const T = zones[l.zone];
        distance(l, T) > 12 && moveToward(l, T, f * 2.1);
        continue;
      }
      game.combat = true;
      bossSkill(l, f);
      let M = l.wave && distance(player, l) > 5.4 ? home() : player;
      l.hit = Math.max(0, (l.hit || 0) - f);
      const A = distance(M, l),
        P = bearing(l, M);
      l.rot = P;
      const fence = game.buildings.find(
        (wall) =>
          wall.armor > 0 &&
          onFence(l, wall, 0.73) &&
          (distance(M, wall) - wall.r) * (distance(l, wall) - wall.r) <= 0,
      );
      if (fence) {
        const side = distance(l, fence) > fence.r ? 1 : -1;
        Object.assign(
          l,
          offset(fence, fence.r + side * 0.65, bearing(fence, l)),
        );
        l.cool -= f;
        if (l.cool <= 0) {
          fence.armor = Math.max(0, fence.armor - 12 / fence.level);
          emit("block", l);
          l.cool = 0.89;
        }
        continue;
      }
      if (l.kind === "crab")
        A > (M === player ? 1.25 : 3.19)
          ? moveToward(l, M, f * (l.wave ? 2.07 : 2.72))
          : ((l.cool -= f * 2.35),
            l.cool <= 0 &&
              (M === player
                ? hurt(9 + l.rank * 2)
                : game.raid &&
                  ((game.raid.shield -= 8 + l.rank), emit("block", M)),
              (l.cool = 1.95)));
      else if (l.charge > 0) {
        if (((l.charge -= f), l.charge <= 0)) {
          for (let T = l.boss ? -2 : 0; T <= (l.boss ? 2 : 0); T++)
            fire(l, l.lock, 9 + l.rank * 2, true, T * 0.229);
          l.cool = l.boss ? 1.23 : 1.95;
        }
      } else {
        A > (l.boss ? 5 : 3.8) &&
          moveToward(l, M, f * (l.boss ? 1.57 : 2.07 + l.rank * 0.162));
        l.cool -= f;
        l.cool <= 0 &&
          A < 7 &&
          ((l.charge = l.boss ? 0.79 : 0.53),
          (l.lock = {
            x: M.x,
            z: M.z,
          }));
      }
      l.kind !== "crab" && A < 1.24 && M === player && hurt(12);
      !l.wave &&
        !l.roaming &&
        distance(l, zones[l.zone]) > 17 &&
        moveToward(l, zones[l.zone], 2.99 * f);
      for (let T of game.enemies)
        T !== l &&
          Math.abs(T.z - l.z) < 2.6 &&
          distance(T, l) < (l.boss || T.boss ? 2.26 : 1.24) &&
          Object.assign(l, offset(l, f * 1.67, bearing(T, l)));
    }
    game.enemies = game.enemies.filter(
      (l) => l.hp > 0 && (!l.roaming || distance(l, player) < 26),
    );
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
          const m = nearest(l, game.loot, 12 + l.level - 1, (M) => !M.pull);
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
              fire(l, m, 11 + l.level * 6),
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
              (!game.loot.includes(l.target) || l.target.pull) &&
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
                  game.loot,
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
        (game.loot.push(...scatterLoot(f, game.seed++, game.spawnId + 1)),
        (game.spawnId += f.count),
        delete f.empty,
        (f.remaining = f.count),
        emit("rain", f));
  }
  function movePlayer(f, l, m) {
    if (l || m) {
      game.dest = null;
      game.moved = true;
    } else if (game.dest) {
      const ue = (game.dest.path ??= findPath(
        player,
        {
          x: game.dest.x,
          z: game.dest.z,
        },
        [...solids, ...game.buildings.filter((b) => b.kind !== "wall")],
        game.driving ? game.vehicle.r + 0.04 : 0.415,
      ));
      for (; ue.length && distance(player, ue[0]) < 0.28;) ue.shift();
      if (!ue.length || game.dest.stuck > 0.26) game.dest = null;
      else {
        const pe = bearing(player, ue[0]) - player.heading;
        l = Math.sin(pe);
        m = Math.cos(pe);
        game.moved = true;
      }
    }
    if (game.waypoint?.boss) {
      const ue = game.enemies.find(
        (pe) => pe.boss && pe.zone === game.waypoint.boss,
      );
      !ue || distance(player, ue) < 7
        ? (game.waypoint = null)
        : Object.assign(game.waypoint, {
            x: ue.x,
            z: ue.z,
          });
    }
    game.waypoint &&
      distance(player, game.waypoint) < 1.72 &&
      (game.waypoint = null);
    let M = Math.hypot(l, m);
    M > 0.05 && (player.rot = Math.atan2(l, m) + player.heading);
    const A =
        ((game.driving
          ? vehicleTypes[game.vehicle.kind].speed
          : 5.28 + game.level * 0.185) *
          (1 -
            player.water *
              (game.driving
                ? vehicleTypes[game.vehicle.kind].penalty
                : 0.367)) *
          (game.cleared.includes(1) ? 1.2 : 1)) /
        Math.max(1, M),
      P = 1 - Math.exp(-f * (M ? 21 : 31));
    player.vx += (l * A - player.vx) * P;
    player.vz += (m * A - player.vz) * P;
    const T = {
      x: player.x,
      z: player.z,
    };
    Object.assign(
      player,
      step(player, player.vx * f, player.vz * f, player.heading),
    );
    for (const ue of [solids, game.buildings])
      for (const pe of ue) {
        if (pe.kind === "wall") continue;
        const ke = pe.r + (game.driving ? game.vehicle.r : 0.369);
        Math.abs(player.z - pe.z) < ke &&
          distance(pe, player) < ke &&
          Object.assign(player, offset(pe, ke, bearing(pe, player)));
      }
    game.vehicle &&
      !game.driving &&
      distance(player, game.vehicle) < 1.63 &&
      Object.assign(
        player,
        offset(game.vehicle, 1.63, bearing(game.vehicle, player)),
      );
    const ye = transport(T, player);
    player.heading += ye;
    player.rot += ye;
    const Ke = waterDepth(player, lakes);
    !player.water && Ke && emit("splash", player);
    player.water = Ke;
    game.driving &&
      ((game.vehicle.travel = (game.vehicle.travel || 0) + distance(T, player)),
      Object.assign(game.vehicle, {
        x: player.x,
        z: player.z,
        rot: player.rot,
      }));
    game.dest &&
      (game.dest.stuck =
        distance(T, player) < f * 0.43 ? (game.dest.stuck || 0) + f : 0);
    game.moved &&
      Math.abs(player.vx) + Math.abs(player.vz) > 2 &&
      ((game.foot = (game.foot || 0) + f),
      game.foot > 0.206 &&
        (emit(
          player.water ? "splash" : game.driving ? "drive" : "step",
          player,
        ),
        (game.foot = 0)));
  }
  function tick(f, l = 0, m = 0) {
    if (f > 0.034) {
      for (let P = 0, T = Math.ceil(f / 0.033); P < T; P++) tick(f / T, l, m);
      return;
    }
    if (game.ending) return;
    if (((game.time += f), game.inside)) {
      game.combat = false;
      moveIndoors(f, l, m);
      updateColony(f);
      game.time > game.nextRain && (respawn(), (game.nextRain = game.time + 6));
      return;
    }
    movePlayer(f, l, m);
    if (game.moved && !game.raid && game.time >= game.nextEncounter) {
      if (!encounter()) game.nextEncounter = game.time + 6;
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
    for (let P of ["cool", "inv", "wait"])
      player[P] = Math.max(0, player[P] - f);
    if (
      ((player.recoil = Math.max(0, player.recoil - 1.76 * f)),
      !player.wait && player.hp < maxHP())
    ) {
      let P = nearest(player, game.buildings, 4, (ye) => ye.kind === "hut"),
        T = P ? P.level * 12 : game.combat ? 0 : 1.8;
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
        ? nearest(player, game.enemies, 1 / 0, (P) => P.wave) || home()
        : game.fridge ||
          (A === "collect"
            ? nearest(player, piles, 1 / 0, (P) => !P.empty)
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
    ...inventory(game, pay, emit),
    deploy,
    encounter,
    testSquad() {
      if (!game.sandbox || game.crew.length) return false;
      recruit(player, 3);
      for (let j = 0; j < 3; j++) assign(0, 1);
      game.moved = true;
      return true;
    },
    home: home,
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
