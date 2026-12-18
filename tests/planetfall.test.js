import test from "node:test";
import assert from "node:assert/strict";
import { createGame } from "../src/game.js";
import { Pilot } from "../src/pilot.js";
import { model } from "../src/models.js";
import { Vector3 } from "../src/engine.js";
import { emptyHands, updateHands } from "../src/hands.js";
import {
  circumference,
  groves,
  lakes,
  shoreRadius,
  grovePoint,
  forestTrail,
} from "../src/planet.js";
import {
  progress,
  completed,
  waystones,
  flowers,
  travelFactor,
  surface,
} from "../src/routes.js";
import { optionsFor } from "../src/relics.js";
import { spatial } from "../src/locality.js";
import { generateWorld, sceneryShape } from "../src/world.js";
import { troops } from "../src/army.js";

function world(events = () => {}) {
  const g = createGame(null, events);
  g.enemies = [];
  g.nextEncounter = 1e6;
  return g;
}
function camp() {
  const g = world();
  g.sandbox = true;
  g.supply();
  g.testSquad();
  assert.ok(g.build({ kind: "hut", x: 0, z: -3.6, rot: 0 }));
  g.fridge = null;
  return g;
}
test("vacuum holds between pickups, yields to combat through holster and releases cleanly", () => {
  const g = world(),
    h = g.player.hand;
  function step(seconds) {
    for (let i = 0; i < Math.round(seconds * 100); i++) {
      g.time += 0.01;
      updateHands(g, 0.01);
    }
  }
  step(0.25);
  assert.deepEqual(h, emptyHands());
  g.pull = g.parts(g.piles[0])[0];
  step(0.26);
  assert.equal(h.stance, "collect");
  g.pull = null;
  step(0.34);
  assert.equal(h.amount, 1);
  g.aim = { x: 1, z: 2, hp: 1 };
  step(0.09);
  assert.equal(h.item, "vacuum");
  assert.equal(h.stance, "stow");
  step(0.05);
  assert.equal(h.item, "gun");
  assert.ok(h.amount < 0.1);
  step(0.21);
  assert.equal(h.stance, "combat");
  g.aim = null;
  step(0.52);
  assert.equal(h.item, "gun");
  g.weapon = "blade";
  step(0.08);
  assert.equal(h.stance, "stow");
  assert.equal(h.item, "gun");
  step(0.26);
  assert.equal(h.item, "blade");
  step(0.67);
  assert.equal(h.item, null);
  assert.equal(h.amount, 0);
});
test("right wrist and support hand meet the barrel grips and release for a dodge", () => {
  const pilot = new Pilot();
  for (const id of ["gun", "vacuum", "rail", "arc", "buckshot"]) {
    const hand = { item: id, amount: 1 };
    const p = { hand, vx: 0, vz: 0 };
    pilot.equip({}, true, id);
    for (let i = 0; i < 55; i++)
      pilot.pose(p, 0.016, i * 0.016, 0, 0, true, 0, true);
    pilot.body.updateMatrixWorld(true);
    const gripTarget = pilot.gun.localToWorld(
      new Vector3(id === "vacuum" ? -0.128 : -0.082, -0.066, 0.16).divideScalar(
        0.522,
      ),
    );
    const handPoint = pilot.arms[0].elbow.localToWorld(
      new Vector3(0, -0.267, 0),
    );
    assert.ok(
      handPoint.distanceTo(gripTarget) < 0.045,
      id + " grip separated from gun",
    );
    assert.ok(pilot.gun.visible);
    assert.equal(pilot.impeller.visible, id === "vacuum");
    p.boost = 0.2;
    for (let i = 0; i < 12; i++)
      pilot.pose(p, 0.016, i * 0.016, 0, 0, true, 0, true);
    assert.ok(pilot.brace < 0.2);
  }
  pilot.equip({}, false, null);
  assert.equal(pilot.gun.visible, false);
});
test("sword combos rotate three strokes and a skill has its own follow-through", () => {
  const pattern = [];
  const g = world((e, p, v) => {
    if (e === "strike" && !v.special) pattern.push(v.stroke);
  });
  g.equip("blade");
  const foe = {
    id: 140,
    x: 0,
    z: 1.3,
    kind: "crab",
    cool: 40,
    hp: 500,
    max: 500,
    rank: 0,
    roaming: true,
  };
  g.enemies = [foe];
  for (let i = 0; i < 180 && pattern.length < 4; i++) {
    foe.z = 1.3;
    g.tick(0.02);
  }
  assert.deepEqual(pattern, [0, 1, 2, 0]);
  assert.ok(g.skill());
  g.tick(0.19);
  assert.equal(g.player.swingType, 3);
  g.enemies = [];
  g.tick(1.8);
  assert.equal(g.player.hand.item, null);
});
test("expanded globe keeps stable regional details and local queries across the date line", () => {
  const g = world();
  assert.equal((circumference / 240) ** 2, 25);
  const set = generateWorld();
  const restored = createGame(g.snapshot());
  const shapes = (seed) => set.decor.map((d) => sceneryShape(d, seed));
  assert.deepEqual(shapes(g.styleSeed), shapes(restored.styleSeed));
  assert.notDeepEqual(shapes(42), shapes(20));
  assert.equal(
    new Set(
      set.decor.filter((o) => o.kind === "tree").map((o) => o.shape || o.kind),
    ).size,
    7,
  );
  assert.ok(new Set(set.piles.map((o) => o.shape || o.type)).size >= 15);
  const edge = { x: -circumference / 2 + 1, z: 22 };
  const query = spatial([edge, ...set.piles]);
  assert.ok(query({ x: circumference / 2 - 1, z: 22 }, 3).includes(edge));
  const seed = g.snapshot();
  assert.ok(seed.length < 15000);
  assert.equal(JSON.parse(seed).changes.length, 0);
  g.approach(g.piles[1]);
  g.tick(2.5);
  const next = createGame(g.snapshot());
  assert.ok(next.bag.length > 0);
  assert.deepEqual(
    next.parts(next.piles[1]).map((v) => v.id),
    g.parts(g.piles[1]).map((v) => v.id),
  );
  assert.equal(JSON.parse(next.snapshot()).changes.length, 1);
});
test("trail progress is unique per waypoint, saves, and rewards following the trail", () => {
  const g = world(),
    p = g.player;
  for (const w of groves) {
    for (let n = 0; n < 3; n++) {
      const u = waystones[w.id * 3 + n];
      assert.equal(g.blocked(u, 1.15), false);
      Object.assign(p, { x: u.x, z: u.z });
      g.tick(0.17);
      assert.equal(progress(g, w.id), n + 1);
    }
    assert.ok(completed(g, w.id));
    p.windUntil = 0;
    const speed = travelFactor(g);
    Object.assign(p, grovePoint(w, 0, forestTrail(w, 0) + 5));
    surface(g, () => {});
    assert.ok(travelFactor(g) < speed * 0.8);
  }
  assert.deepEqual(createGame(g.snapshot()).paths, g.paths);
});
test("deep water slows swimming, blooms temporarily accelerate, every box can be installed", () => {
  const g = world(),
    p = g.player;
  assert.equal(lakes.length, 32);
  for (const lake of lakes) {
    const radii = Array.from({ length: 18 }, (_, j) =>
      shoreRadius(lake, j * 0.349),
    );
    assert.ok(Math.max(...radii) - Math.min(...radii) > 0.04 * lake.r);
    Object.assign(p, { x: lake.x, z: lake.z, tideUntil: 0 });
    g.tick(0.08);
    assert.ok(p.deep > 0.92);
    const speed = travelFactor(g);
    assert.ok(speed < 0.78);
    const bloom = flowers[lake.id * 2];
    Object.assign(p, { x: bloom.x, z: bloom.z });
    g.tick(0.06);
    assert.ok(travelFactor(g) > speed);
    assert.ok(p.tideUntil > g.time);
    const until = p.tideUntil;
    g.tick(0.06);
    assert.equal(p.tideUntil, until);
    assert.ok(g.install(optionsFor(g)[0]));
  }
  assert.equal(g.shards, 0);
  assert.equal(
    Object.values(g.mods).reduce((a, b) => a + b),
    32,
  );
  assert.ok(!optionsFor(g).length);
});
test("volley targets siege units, consumes one charge and recharges on six wave kills", () => {
  const g = camp();
  assert.ok(g.call(g.home(), true));
  assert.equal(g.volley(), false);
  g.tick(3.61);
  const wave = g.enemies.filter((e) => e.wave);
  assert.equal(wave.length, 6);
  wave[5].kind = "mortar";
  assert.ok(g.volley());
  assert.ok(!g.volley());
  const bolts = g.shots.filter((s) => s.volley);
  assert.equal(bolts.length, 3);
  assert.equal(bolts[0].target, wave[5]);
  wave.forEach((o) => (o.hp = 0));
  g.tick(0.07);
  assert.equal(g.raid.rally, 6);
  g.raid.left = 0;
  g.tick(0.1);
  assert.equal(g.won, 1);
  assert.equal(g.plans, 1);
  assert.equal(g.upgradeFort("ballista"), true);
  assert.equal(g.upgradeFort("timber"), false);
  const saved = createGame(g.snapshot());
  assert.equal(saved.fort.ballista, 1);
  saved.call(saved.home(), true);
  saved.tick(3.61);
  saved.volley();
  assert.equal(saved.shots.filter((s) => s.volley).length, 4);
});
test("tribal outfits, landmarks, upgrades and projectiles resolve to shared finite geometry", () => {
  const shapes = generateWorld().decor.map((d) => d.shape || d.kind);
  for (const name of [
    ...Object.keys(troops),
    ...Array.from({ length: 6 }, (_, i) => "guardian" + (i + 1)),
  ]) {
    for (let i = 0; i < 3; i++) shapes.push(name + "Body" + i);
  }
  for (const name of new Set([
    ...shapes,
    "tribeLeg",
    "warArrow",
    "slingStone",
    "impeller",
    "vacuum",
    "tideLotus",
    "waystone",
    "landing",
    "ballista",
    "banner",
    "timber",
    "parapet",
    "canopyHut",
    "turretWings",
    "turretCrest",
  ])) {
    const mesh = model(name);
    assert.ok(mesh.geometry.boundingSphere.radius > 0, name);
    assert.ok(
      mesh.geometry.attributes.position.array.every(Number.isFinite),
      name,
    );
    assert.equal(mesh.geometry, model(name).geometry);
  }
});
