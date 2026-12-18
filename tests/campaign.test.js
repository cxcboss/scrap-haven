import { createGame } from "../src/game.js";
import { nearest, bearing, offset, distance, rng } from "../src/planet.js";
import { plans } from "../src/buildings.js";
import { objective } from "../src/objectives.js";
import assert from "node:assert/strict";
import test from "node:test";
import { linkedGuards } from "../src/army.js";

// Simulate a normal run without adding resources, granting levels, disabling
// encounters or bypassing costs. The recall button uses the same free-space search.
test("rescue, two guardians, and the four launch formations are beatable on earned resources", () => {
  const random = Math.random;
  try {
    Math.random = rng(392);
    const backup = [];
    const g = createGame(null, (event, u) => {
        if (event === "reinforce") backup.push(linkedGuards(g, u).length);
      }),
      p = g.player;
    assert.equal(g.sandbox, false);
    const recall = () =>
      Object.assign(p, g.free(g.home(), 0.46, 3.49), {
        vx: 0,
        vz: 0,
        heading: 0,
        boost: 0,
      });
    const build = (kind, x, z) =>
      assert.ok(g.build({ kind, x, z, rot: 0 }), kind);
    function findSite(kind) {
      const r = plans[kind].r;
      for (let i = 0; i < 350; i++) {
        const u = offset(g.home(), 3 + r + i * 0.023, i * 2.4);
        if (g.valid({ ...u, r, kind })) {
          build(kind, u.x, u.z);
          return g.buildings.at(-1);
        }
      }
      throw Error("no site");
    }
    function defend() {
      const targetWin = g.won + 1;
      for (let i = 0; i < 700 && g.raid; i++) {
        const u =
          nearest(
            p,
            g.enemies,
            Infinity,
            (u) => u.wave && u.kind === "mortar",
          ) || nearest(p, g.enemies, Infinity, (u) => u.wave);
        if (!u || distance(p, g.home()) > 14) {
          if (distance(p, g.home()) > 7) recall();
          g.tick(0.1);
          continue;
        }
        fight(u);
      }

      assert.equal(g.won, targetWin);
    }
    function fight(u) {
      const d = distance(p, u),
        a = bearing(p, u) - p.heading + (d < 5.8 ? 1.72 : 0);
      if (d < 10) g.skill();
      if (d < 4.6 || g.energy === 100) g.pulse();
      if (d < 3.3) g.dash(Math.sin(a), Math.cos(a));
      g.tick(0.1, Math.sin(a), Math.cos(a));
    }
    g.tick(0);
    g.approach(g.marker);
    g.tick(3);
    g.recycle();
    build("hut", 4.7316, -6.0611);
    g.tick(1.6);
    g.dest = { x: g.fridge.x, z: g.fridge.z };
    g.tick(2.6);

    const buoy = nearest(p, g.caches);
    g.dest = { x: buoy.x, z: buoy.z };
    g.tick(5);
    assert.ok(g.install("splitter"));
    recall();
    findSite("tower");
    build("wall", g.home().x, g.home().z);
    g.call(g.home(), true);
    defend();
    recall();
    g.recycle();
    assert.ok(g.enter());
    assert.ok(g.craft("radio"));
    g.leave();
    while (g.upgrade(p)) {}
    assert.ok(g.equip("arc"));
    for (let j = 0; j < 3; j++) g.equip("arc", j);
    g.tick(0.1);
    for (let j = 0; j < 2; j++) {
      const boss = nearest(p, g.enemies, Infinity, (u) => u.boss);
      for (let i = 0; i < 560 && boss.hp > 0; i++) {
        const a = nearest(p, g.enemies, 5.3);
        fight(a || boss);
      }
      g.tick(0.1);
      g.recycle();
      while (g.upgrade(p)) {}
      assert.equal(g.cleared.length, j + 1);
      recall();
    }
    g.tick(1);

    const shuttle = findSite("shuttle");
    const ring = g.buildings.find((u) => u.kind === "wall");
    g.upgrade(ring);
    g.upgrade(g.home());
    findSite("tower");
    g.dest = { x: shuttle.x, z: shuttle.z };
    g.tick(3.5);
    assert.ok(g.launch());
    recall();
    assert.deepEqual(
      g.raid.groups.map((a) => a.length),
      [12, 12, 12, 16],
    );
    defend();
    assert.equal(g.ending, true);
    assert.equal(g.returned, true);
    g.recycle();
    assert.equal(objective(g), "free");
    assert.deepEqual(backup, [2, 2]);
    assert.equal(g.downs, 0);
    assert.equal(g.won, 2);
  } finally {
    Math.random = random;
  }
});
