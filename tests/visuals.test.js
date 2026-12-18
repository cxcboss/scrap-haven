import test from "node:test";
import assert from "node:assert/strict";
import {
  circumference,
  lakes,
  offset,
  pole,
  shoreRadius,
} from "../src/planet.js";
import {
  paintSample,
  planetPoint,
  ridgeWeight,
  shoreline,
} from "../src/landscape.js";
import { heightAt } from "../src/terrain.js";
import { model } from "../src/models.js";
import { profile } from "../src/mesh-kit.js";

function sample(x, z) {
  const rgba = new Uint8ClampedArray(8);
  paintSample(...planetPoint(x, z), z, rgba, rgba.subarray(4), 0);
  return rgba;
}

test("heights, terrain colors and water masks match across the meridian and poles", () => {
  for (let z = -pole; z <= pole; z += 0.5) {
    const x = circumference / 2;
    assert.deepEqual(sample(-x, z), sample(x, z));
    assert.ok(
      Math.abs(heightAt(-x + 0.0001, z) - heightAt(x - 0.0001, z)) < 0.001,
    );
  }
  for (const z of [-pole, pole])
    for (let x = -110; x <= 110; x += 10) {
      assert.deepEqual(sample(x, z), sample(0, z));
      assert.equal(heightAt(x, z), heightAt(0, z));
    }
});

test("the painted waterline follows the gradual bank around each lake", () => {
  for (const lake of lakes) {
    assert.equal(sample(lake.x, lake.z)[4], 0);
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 4) {
      const inner = offset(lake, shoreRadius(lake, a) - 0.55, a),
        outer = offset(lake, shoreRadius(lake, a) + 0.55, a);
      const inside = shoreline(...planetPoint(inner.x, inner.z));
      const outside = shoreline(...planetPoint(outer.x, outer.z));
      assert.ok(inside < 0 && outside > 0);
      assert.ok(
        sample(inner.x, inner.z)[4] < 128 && sample(outer.x, outer.z)[4] > 128,
      );
      assert.ok(heightAt(inner.x, inner.z) < heightAt(outer.x, outer.z));
    }
  }
  assert.equal(ridgeWeight(9, 12), 0);
  assert.equal(ridgeWeight(9, 24), 1);
  assert.ok(ridgeWeight(9, 18.01) - ridgeWeight(9, 17.99) < 0.005);
});

test("a sculpted ring shares outward-facing normals across its seam", () => {
  const g = profile(
    [
      [0, 1, 0x556677],
      [1, 1, 0xffffff],
    ],
    16,
    0,
    0,
    true,
  );
  assert.equal(g.index.count, 16 * 2 * 6);
  const { position, normal } = g.attributes;
  assert.equal(position.count, 16 * 3);
  for (let i = 0; i < position.count; i++)
    assert.ok(
      position.getX(i) * normal.getX(i) + position.getZ(i) * normal.getZ(i) >
        0.99,
    );
});

test("assembled meshes are indexed, finite and reused across instances", () => {
  const names = [
    ..."captain mortar lancer bulwark welder blackBox capsule lander".split(
      " ",
    ),
    ..."pilotHead ponytail scarf jacket upper fore thigh shin shoe".split(" "),
    ..."blade maul gun buckshot arc rail bolt laser magnet".split(" "),
    ..."bike trike roadWheel rover wheel".split(" "),
    ..."fencePost fenceRail cabin hut mill tower farm forge mint relay shuttle rocket wall".split(
      " ",
    ),
    ..."salvagePod tyreYard compost hull heap wreck cell sack scrap rim tin peel scatter".split(
      " ",
    ),
    ..."flag dish fridge car ship radio bot crab boss".split(" "),
    ..."shroom sprout fir crag rock palm coral tree orchid spire thorn crystal worm".split(
      " ",
    ),
    ..."daisies bluebells lily reeds tuft scree".split(" "),
    ...Array.from({ length: 7 }, (_, i) => "alien" + i),
    ...Array.from({ length: 6 }, (_, i) => "guardian" + (i + 1)),
  ];
  for (const id of names) {
    const { geometry: g } = model(id);
    assert.equal(g, model(id).geometry, id);
    assert.ok(g.index?.count > 0 && g.boundingSphere.radius > 0, id);
    assert.ok(
      g.index.array.every((i) => i < g.attributes.position.count),
      id,
    );
    for (const attr of ["position", "normal", "color", "finish"]) {
      assert.equal(g.attributes[attr].count, g.attributes.position.count, id);
      assert.ok(
        g.attributes[attr].array.every(Number.isFinite),
        id + " " + attr,
      );
    }
  }
});
