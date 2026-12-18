import test from "node:test";
import assert from "node:assert/strict";
import { createGame } from "../src/game.js";
import {
  capacity,
  packValue,
  weapons,
  vehicleTypes,
} from "../src/equipment.js";
import { offset, distance, lakes, nearest, bearing } from "../src/planet.js";
import { fenceArmor, fenceRadius } from "../src/buildings.js";
import { generateWorld, scatterLoot, clearings } from "../src/world.js";
import { heightAt } from "../src/terrain.js";
import { Fence } from "../src/fences.js";
import { Pilot } from "../src/pilot.js";
import { objective } from "../src/objectives.js";

function fresh() {
  const game = createGame();
  game.sandbox = true;
  game.nextEncounter = 1e6;
  game.enemies = [];
  return game;
}

function colony() {
  const game = fresh();
  game.supply();
  game.supply();
  assert.ok(game.build({ kind: "hut", x: 0, z: -3.6, rot: 0 }));
  return game;
}

function dummy(x, z, hp = 100) {
  return {
    x,
    z,
    hp,
    max: hp,
    kind: "crab",
    rank: 1,
    zone: 0,
    cool: 1,
    rot: 0,
    roaming: true,
  };
}

test("terrain leaves the starter field and regional sites open, with distinct ridges", () => {
  const world = generateWorld();
  assert.equal(clearings.length, 24);
  assert.ok(heightAt(7, -15) > heightAt(0, 0) + 1);
  for (const flat of clearings) {
    assert.ok(
      !world.solid.some((item) => distance(item, flat) < flat.r + item.r),
      JSON.stringify(flat),
    );
    for (let a = 0; a < 6.28; a += 0.1) {
      const pt = offset(flat, flat.r - 1, a);
      assert.ok(
        Math.abs(heightAt(pt.x, pt.z) - flat.height) < 0.05,
        JSON.stringify(flat),
      );
    }
    assert.ok(
      !lakes.some((item) => distance(item, flat) < flat.r + item.r),
      JSON.stringify(flat),
    );
  }
  const sampled = [];
  for (let i = -6; i <= 6; i += 2)
    for (let j = -6; j <= 6; j += 2) sampled.push(heightAt(i, j));
  assert.ok(Math.max(...sampled) - Math.min(...sampled) < 0.05);
});

test("all heap variants and sizes produce the correct, distinct deposits", () => {
  const { piles } = generateWorld();
  assert.equal(new Set(piles.map((p) => p.type)).size, 5);
  assert.equal(new Set(piles.map((p) => p.count)).size, 4);
  const loot = piles.flatMap((p) => {
    const items = scatterLoot(p, p.id, 10000 + 24 * p.id);
    assert.equal(items.length, p.remaining);
    assert.ok(items.every((item) => distance(item, p) < p.r));
    return items;
  });
  assert.equal(new Set(loot.map((item) => item.id)).size, loot.length);
});

test("collect, recycle and build the first shelter with no test assistance", () => {
  const game = fresh();
  game.sandbox = false;
  game.approach(game.piles[0]);
  game.tick(4);
  assert.equal(game.metal, 0);
  assert.equal(game.bag.length, 10);
  assert.equal(objective(game), "recycle");
  assert.ok(game.recycle());
  assert.equal(game.metal, 28);
  assert.equal(game.cores, 4);
  assert.equal(game.ammo.length, 10);
  assert.equal(objective(game), "hut");
  assert.ok(game.build({ kind: "hut", x: -1.7, z: -1.8, rot: 0 }));
  game.tick(1.6);
  game.dest = { x: game.fridge.x, z: game.fridge.z };
  game.tick(5);
  assert.deepEqual(game.jobs, [4, 3, 0]);
});

test("a burst reserves slots and full packs neither lose loot nor duplicate materials", () => {
  const g = fresh();
  g.bag = Array(22).fill("tin");
  const { x, z } = g.piles[0];
  Object.assign(g.player, { x, z });
  const total = g.loot.length;
  assert.ok(g.pulse());
  assert.equal(g.pulls.length, 2);
  g.tick(2);
  assert.equal(g.bag.length, capacity(g));
  assert.equal(total - g.loot.length, 2);
  assert.equal(g.piles[0].remaining, 8);
  const worth = packValue(g.bag);
  g.recycle("tin");
  g.recycle();
  assert.equal(g.metal, worth);
  assert.equal(g.recycle(), false);
  g.tick(3);
  assert.equal(g.bag.length, 8);
  assert.ok(g.piles[0].empty);
  Object.assign(g.player, { x: -5, z: -2 });
  g.tick(78);
  assert.equal(g.piles[0].remaining, 10);
  assert.equal(g.loot.filter((p) => p.pile === 0).length, 10);
});

test("sandbox skips spending, preserves earned balances and enforces prices when off", () => {
  const g = fresh();
  g.coins = 17;
  g.xp = 4;
  assert.ok(
    g.sandbox &&
      g.equip("rail") &&
      g.upgrade(g.player) &&
      g.supply() &&
      g.expand(),
  );
  assert.equal(g.coins, 17);
  assert.equal(g.xp, 4);
  assert.equal(g.level, 2);
  g.sandbox = false;
  assert.ok(
    !g.equip("arc") && !g.upgrade(g.player) && !g.supply() && !g.expand(),
  );
  g.coins = 100;
  g.xp = 65;
  assert.ok(g.equip("arc") && g.equip("arc", 1) && g.upgrade(g.player));
  assert.equal(g.coins, 25);
  assert.equal(g.xp, 0);
  g.sandbox = true;
  while (g.level < 6) assert.ok(g.upgrade(g.player));
  assert.equal(g.upgrade(g.player), false);
});

test("fence encloses buildings and permits passage, with collision checked on expansion", () => {
  const g = colony(),
    h = g.home();
  assert.ok(g.build({ kind: "wall", x: h.x, z: h.z, rot: 0 }));
  const w = g.buildings.at(-1);
  assert.equal(w.r, fenceRadius(1));
  assert.equal(g.blocked({ x: 0, z: 2.2 }, 0.4), false);
  assert.equal(g.valid({ kind: "tower", x: 0, z: 2.2, r: 0.94 }), false);
  g.tick(1, 0, 1);
  assert.ok(distance(g.player, h) > w.r);
  const tower = { kind: "tower", ...offset(h, 7.7, 0), r: 0.94 };
  g.buildings.push(tower);
  const metal = g.metal;
  assert.equal(g.upgrade(w), false);
  assert.equal(g.metal, metal);
  g.buildings.pop();
  assert.ok(g.upgrade(w) && g.upgrade(w));
  assert.equal(w.r, 9.6);
  assert.equal(w.armor, fenceArmor(3));
  assert.ok(g.build({ kind: "wall", moving: w, x: 0, z: -2, rot: 0.5 }));
  assert.equal(w.r, 9.6);
  const mesh = new Fence();
  mesh.sync(w);
  assert.equal(mesh.posts.count, mesh.rails.count);
  assert.ok(mesh.posts.count >= 39);
  assert.ok(mesh.rails.instanceMatrix.array.every(Number.isFinite));
  mesh.dispose();
});

test("enemies and enemy shots stop at the perimeter, the fence repairs out of combat", () => {
  const g = colony(),
    h = g.home();
  g.build({ kind: "wall", x: h.x, z: h.z, rot: 0 });
  const w = g.buildings.at(-1);
  g.reload = 20;
  const crab = dummy(0, h.z + w.r + 1.12);
  g.enemies = [crab];
  g.shots.push({
    x: 0,
    z: h.z + w.r + 0.5,
    rot: Math.PI,
    bad: true,
    damage: 10,
    life: 2,
  });
  g.tick(0.16);
  assert.equal(g.shots.length, 0);
  assert.ok(w.armor < 75);
  g.tick(1.7);
  assert.ok(distance(crab, w) > w.r);
  assert.ok(w.armor < 70);
  g.enemies = [];
  g.tick(3);
  assert.equal(w.armor, 75);
});

test("each weapon has its own targeting pattern", () => {
  for (const id of Object.keys(weapons)) {
    const g = fresh();
    g.equip(id);
    const [front, behind, side, far] = (g.enemies = [
      dummy(0.01, 1.88),
      dummy(0, -2.7),
      dummy(2.1, 0.62),
      dummy(0.02, 5),
    ]);
    g.tick(0.119);
    assert.equal(g.shots.length, 0);
    g.tick(0.006);
    switch (id) {
      case "blade":
        assert.ok(front.hp < 100 && side.hp < 100 && behind.hp === 100);
        break;
      case "maul":
        assert.ok(behind.hp < 100 && distance(behind, g.player) > 4);
        break;
      case "gun":
        assert.equal(g.shots.length, 1);
        break;
      case "buckshot":
        assert.equal(g.shots.length, 3);
        break;
      case "arc":
        assert.ok(g.enemies.filter((e) => e.hp < 100).length >= 2);
        break;
      case "rail":
        assert.ok(
          front.hp < 100 &&
            far.hp < 100 &&
            side.hp === 100 &&
            behind.hp === 100,
        );
        break;
    }
  }
});

test("aiming behind the runner leaves the leg rig on the movement axis", () => {
  const p = new Pilot();
  p.equip({}, true, "arc");
  for (let i = 0; i < 60; i++)
    p.pose({ vx: 0, vz: 5 }, 1 / 60, i / 60, 0, 2.8, true, 0, true);
  assert.ok(Math.abs(p.root.rotation.y) < 0.01);
  assert.ok(p.head.rotation.y > 0.75);
  assert.ok(p.chest.rotation.y < 1.2);
});

test("early escorts keep fighting after the fridge, job changes and reinforcements", () => {
  const g = colony();
  g.testSquad();
  g.equip("arc", 0);
  g.equip("rail", 1);
  g.equip("maul", 2);
  g.tick(1.6);
  Object.assign(g.player, { x: g.fridge.x, z: g.fridge.z });
  g.tick(0.1);
  assert.deepEqual(g.jobs, [7, 3, 0]);
  assert.ok(g.assign(0, 1));
  assert.ok(g.assign(0, 2));
  assert.equal(g.jobs[1], 4);
  assert.ok(g.encounter());
  g.tick(3);
  assert.ok(g.kills > 0);
  g.tick(2, 1, 0);
  assert.ok(
    g.crew.filter((m) => m.job === 1).every((m) => distance(m, g.player) < 12),
  );
  const saved = createGame(g.snapshot());
  saved.tick(0.1);
  assert.deepEqual(saved.teams, g.teams);
  assert.deepEqual(saved.jobs, g.jobs);
});

test("random patrols arrive without a raid and are bounded", () => {
  const g = createGame();
  g.tick(23);
  assert.equal(g.enemies.filter((e) => e.roaming).length, 0);
  g.tick(1.12, 1, 0);
  assert.ok(g.enemies.filter((e) => e.roaming).length >= 3);
  for (let i = 0; i < 6; i++) g.encounter();
  assert.equal(g.enemies.filter((e) => e.roaming).length, 18);
  assert.equal(g.raid, null);
});

test("two, three and six wheels can be deployed, driven, switched and saved", () => {
  const g = fresh();
  for (const id of Object.keys(vehicleTypes)) {
    assert.ok(g.deploy(id));
    assert.ok(g.ride());
    const start = { ...g.player };
    assert.ok(!g.deploy("bike"));
    g.tick(0.2, 1, 0);
    assert.ok(distance(start, g.player) > 1);
    const copy = createGame(g.snapshot());
    assert.equal(copy.vehicle.kind, id);
    assert.ok(copy.driving && copy.ride());
    assert.ok(g.ride());
    if (id === "trike") {
      assert.equal(capacity(g), 40);
      g.bag = Array(26).fill("rim");
      assert.equal(g.deploy("bike"), false);
      g.recycle();
    }
  }
  assert.ok(g.gear.bike && g.gear.trike && g.gear.car);
});

test("test mode is opt-in and saves retain the ring and current setting", () => {
  const game = colony();
  assert.equal(createGame().sandbox, false);
  assert.equal(game.sandbox, true);
  const { x, z } = game.home();
  assert.ok(game.build({ kind: "wall", x, z, rot: 0 }));
  const fence = game.buildings.at(-1);
  assert.ok(game.upgrade(fence));
  game.sandbox = false;
  const restored = createGame(game.snapshot());
  assert.equal(restored.sandbox, false);
  assert.deepEqual(restored.buildings, game.buildings);
  assert.equal(restored.buildings.at(-1).r, fenceRadius(2));
  assert.deepEqual(restored.piles, game.piles);
  assert.deepEqual(restored.decor, game.decor);
  assert.equal(restored.metal, game.metal);
});

test("the workbench builds each vehicle once, without a second garage charge", () => {
  const g = colony();
  g.sandbox = false;
  g.coins = 100;
  assert.ok(g.enter());
  assert.ok(g.craft("bike"));
  assert.equal(g.vehicle.kind, "bike");
  assert.equal(g.coins, 88);
  assert.equal(g.metal, 54);
  assert.equal(g.craft("bike"), false);
  assert.ok(g.craft("trike"));
  assert.equal(g.vehicle.kind, "trike");
  assert.ok(g.craft("car"));
  assert.equal(g.vehicle.kind, "rover");
  assert.deepEqual([g.metal, g.cores, g.coins], [2, 2, 50]);
  const copy = createGame(g.snapshot());
  copy.leave();
  assert.equal(copy.inside, null);
  assert.ok(copy.deploy("bike"));
  assert.equal(copy.coins, 50);
});

test("a save during a suction burst keeps uncollected items available exactly once", () => {
  const g = fresh();
  g.approach(g.piles[0]);
  g.tick(0.69);
  g.pulse();
  g.tick(0.12);
  assert.ok(g.pulls.length);
  const total = g.loot.length + g.bag.length;
  const resumed = createGame(g.snapshot());
  assert.ok(resumed.loot.every((item) => !item.pull));
  resumed.tick(3);
  assert.equal(resumed.bag.length, 10);
  assert.equal(resumed.bag.length + resumed.loot.length, total);
  assert.ok(resumed.piles[0].empty);
});

test("three formations resolve and award a first defense victory", () => {
  const g = colony(),
    h = g.home();
  assert.ok(g.build({ kind: "wall", x: h.x, z: h.z, rot: 0 }));
  g.testSquad();
  g.equip("rail");
  g.equip("rail", 0);
  g.equip("arc", 1);
  g.equip("arc", 2);
  assert.ok(g.call(h, true));
  assert.equal(g.raid.total, 23);
  assert.deepEqual(
    g.raid.groups.map((g) => g.length),
    [6, 8, 9],
  );
  assert.equal(g.encounter(), false);
  for (let i = 0; i < 600 && g.raid; i++) {
    const e = nearest(g.player, g.enemies);
    if (!e) {
      g.tick(0.1);
      continue;
    }
    const d = distance(g.player, e);
    const a = bearing(g.player, e) - g.player.heading + (d < 5.8 ? 1.72 : 0);
    if (d < 4.6 || g.energy === 100) g.pulse();
    if (d < 3.3) g.dash(Math.sin(a), Math.cos(a));
    g.tick(0.1, Math.sin(a), Math.cos(a));
  }
  assert.equal(g.raid, null);
  assert.equal(g.won, 1);
  assert.equal(g.kills, 23);
  assert.equal(g.enemies.length, 0);
});
