import test from "node:test";
import assert from "node:assert/strict";
import { createGame } from "../src/game.js";
import { distance, offset, nearest, rng } from "../src/planet.js";
import { heightAt } from "../src/terrain.js";
import { troops } from "../src/army.js";
import { optionsFor } from "../src/relics.js";

function arena() {
  const g = createGame();
  g.enemies = [];
  g.nextEncounter = 1e6;
  return g;
}
function foe(g, kind, x, z) {
  const u = {
    x,
    z,
    kind,
    hp: 120,
    max: 120,
    rank: 0,
    cool: 10,
    rot: 0,
    id: ++g.spawnId,
    roaming: true,
  };
  assert.ok(troops[kind]);
  g.enemies.push(u);
  return u;
}
test("holding forward slides around a building, releasing the key brakes quickly", () => {
  const g = arena();
  const hut = { x: 0, z: 3, kind: "hut", r: 1.6, level: 1, age: 0 };
  g.buildings.push(hut);
  for (let i = 0; i < 93; i++) {
    g.tick(0.02, 0, 1);
    assert.ok(distance(hut, g.player) >= hut.r + 0.3);
  }
  assert.ok(g.player.z > 10);
  g.tick(0.15);
  assert.ok(Math.hypot(g.player.vx, g.player.vz) < 0.1);
});
test("ridge firing has extra reach and damage and steep banks cannot bury a building", () => {
  const g = arena();
  Object.assign(g.player, { x: 18, z: -7 });
  const victim = foe(g, "crab", 8.4, -7);
  assert.ok(distance(g.player, victim) > 8.2);
  assert.ok(heightAt(18, -7) - heightAt(8.4, -7) > 3);
  g.tick(0.02);
  assert.ok(g.player.vantage);
  assert.equal(g.shots[0].damage, 13);
  assert.ok(g.steep({ x: 11, z: -7, r: 2.6, kind: "hut" }));
  assert.equal(g.steep({ x: 18, z: -7, r: 2.6, kind: "hut" }), false);
});
test("one permanent mod per buoy, including saves before selection and faster dash recovery in the lake", () => {
  const g = arena(),
    q = nearest(g.player, g.caches);
  g.dest = { x: q.x, z: q.z };
  g.tick(4);
  assert.ok(q.taken);
  assert.equal(g.shards, 1);
  assert.ok(g.player.water > 0.6);
  const saved = createGame(g.snapshot());
  const choices = optionsFor(saved);
  assert.deepEqual(choices, optionsFor(g));
  assert.equal(choices.length, 3);
  assert.ok(saved.install("shield"));
  assert.equal(saved.install(choices[0]), false);
  const reloaded = createGame(saved.snapshot());
  reloaded.player.charges = 0;
  reloaded.tick(1.45);
  assert.equal(reloaded.player.charges, 1);
  assert.equal(reloaded.shards, 0);
  assert.equal(reloaded.mods.shield, 1);
  assert.equal(reloaded.caches.filter((c) => c.taken).length, 1);
});
test("dashing through a projectile refunds one charge and empowers exactly the next shot", () => {
  const g = arena();
  g.shots.push({
    x: 0.9,
    z: 0,
    rot: -Math.PI / 2,
    bad: true,
    life: 2,
    damage: 20,
  });
  assert.ok(g.dash(1, 0));
  g.tick(0.05);
  assert.equal(g.player.hp, 100);
  assert.equal(g.player.charges, 2);
  assert.ok(g.player.counter > 0);
  assert.equal(g.dash(1, 0), false);
  g.tick(0.27);
  foe(g, "bulwark", 9, 0);
  g.tick(0.03);
  assert.ok(g.shots[0].heavy);
  assert.equal(g.player.counter, 0);
  assert.ok(g.dash(-1, 0));
  g.tick(0.31);
  assert.ok(g.dash(0, -1));
  g.tick(0.31);
  assert.equal(g.dash(1, 0), false);
});
test("weapon skills have separate shapes and share a cooldown across swaps and reloads", () => {
  for (const [id, hits] of Object.entries({
    blade: 8,
    maul: 8,
    arc: 7,
    rail: 1,
    gun: 3,
    buckshot: 9,
  })) {
    const g = arena();
    g.weapon = id;
    assert.equal(g.skill(), false);
    assert.equal(g.player.skillCD, 0);
    const ring = Array.from({ length: 8 }, (_, i) => {
      const { x, z } = offset(g.player, 3.47, (i * Math.PI) / 4);
      return foe(g, "lancer", x, z);
    });
    ring[0].charge = 0.68;
    assert.ok(g.target(ring[0]), id);
    if (g.shots.length) {
      assert.equal(g.shots.length, hits, id);
      assert.ok(g.shots.every((s) => s.heavy && !s.bad));
    } else {
      assert.equal(ring.filter((u) => u.hp < u.max).length, hits, id);
      assert.ok(ring[0].stun > 0);
      assert.equal(ring[0].charge, 0);
    }
    g.weapon = id === "maul" ? "gun" : "maul";
    assert.equal(g.skill(), false);
    const resumed = createGame(g.snapshot());
    assert.equal(resumed.skill(), false);
    assert.equal(resumed.player.skillCD, 5.4);
  }
});
test("a charged pulse clears incoming fire, interrupts windups and bypasses the normal cooldown", () => {
  const g = arena();
  const u = foe(g, "lancer", 6.2, 0);
  u.charge = 0.63;
  g.shots.push(
    { x: 2, z: 0, bad: true, life: 1 },
    { x: 14, z: 0, bad: true, life: 1 },
  );
  g.player.cool = 2;
  assert.equal(g.pulse(), false);
  g.energy = 100;
  assert.ok(g.pulse());
  assert.equal(g.shots.length, 1);
  assert.ok(g.energy < 10);
  assert.equal(u.charge, 0);
  assert.equal(u.hp, 66);
});
test("the first mixed patrol defeats an idle starter, then withdraws instead of spawn camping", () => {
  const g = arena(),
    original = Math.random;
  try {
    Math.random = rng(239);
    g.encounter();
    assert.equal(new Set(g.enemies.map((u) => u.kind)).size, 4);
    g.tick(25);
    assert.equal(g.downs, 1);
    assert.equal(g.enemies.length, 0);
    assert.equal(g.hazards.length, 0);
    assert.equal(g.shots.length, 0);
  } finally {
    Math.random = original;
  }
});
