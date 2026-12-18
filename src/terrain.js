import { groundMaterial } from "./ground-material.js";
import {
  smooth,
  planetPoint,
  shoreline,
  trail,
  ridge,
  ridgeWeight,
} from "./landscape.js";
import { clearings } from "./world.js";
import {
  Vector3,
  Quaternion,
  Mesh,
  PlaneGeometry,
  InstancedMesh,
  Object3D,
  Box3,
  Sphere,
  DynamicDrawUsage,
  Frustum,
  Matrix4,
} from "./engine.js";
import { model } from "./models.js";
import {
  pole,
  planetRadius,
  circumference,
  clamp,
  longitude,
  distance,
  offset,
  rng,
  lakes,
} from "./planet.js";
const columns = 576,
  rows = 288,
  elevations = new Float32Array((columns + 1) * (rows + 1));
function elevation(e, t) {
  const [s, n, r] = planetPoint(e, t),
    o = shoreline(s, n, r);
  if (o < -0.18) return -0.31;
  const a = smooth(
      (Math.sqrt(2 * planetRadius * Math.max(0, planetRadius - n)) - 4.55) / 15,
    ),
    i = smooth((14 - n) / 25),
    c =
      0.59 * Math.sin(0.276 * s + 0.159 * n + 0.062 * r) +
      0.49 * Math.cos(0.265 * r - 0.146 * n) +
      0.247 * Math.cos(0.212 * s - 0.355 * r + 0.119 * n),
    d =
      Math.cos(r * 0.47 + s * 0.34 + Math.sin(0.209 * n)) * 0.143 +
      0.109 * Math.sin(s * 0.72 + r * 0.52 - n * 0.128),
    u =
      1 -
      Math.abs(
        Math.sin(
          s * 0.197 + r * 0.102 - n * 0.214 + 0.58 * Math.cos(0.296 * r),
        ),
      );
  let v =
    0.035 + 0.087 * c + a * (1.1 + 1.1 * c + d + u * u * (0.36 + 0.78 * i));
  // Two broad fault systems run across the far side. Their low saddles form
  // passes; the foreground escarpment has a central opening above the crash.
  const fault =
    Math.sin(s * 0.181 + n * 0.057) +
    0.71 * Math.cos(r * 0.22 + s * 0.065) +
    0.34 * Math.sin(n * 0.51 - r * 0.097);
  const saddle = smooth(
    (Math.abs(Math.sin(n * 0.175 + r * 0.087)) - 0.07) * 1.76,
  );
  v += a * smooth((fault - 0.12) / 0.96) * (0.72 + 2.84 * saddle);
  // Stepped ridges rise beyond the grassland, with a pass following the trail.
  if (n > 12) {
    const rim = ridge(s, r);
    const pass = ridgeWeight(s, n);
    v +=
      (1.69 * smooth((rim - 9.8) / 1.85) + 2.08 * smooth((rim - 13.7) / 1.85)) *
      pass;
  }
  const shore =
    -0.31 +
    0.33 * smooth((o + 0.18) / 1.11) +
    (v - 0.02) * smooth((o - 0.39) / 5.79);
  // Grade the building sites after shore erosion. Keep water and beach at lake level.
  let grade = 0,
    height = 0,
    strongest = 0;
  for (const flat of clearings) {
    if (Math.abs(flat.z - t) > flat.r + 4.6) continue;
    const weight = 1 - smooth((distance({ x: e, z: t }, flat) - flat.r) / 4.6);
    if (weight === 1)
      return shore + (flat.height - shore) * smooth((o - 0.13) / 1.75);
    // Weighted skirts avoid a vertical cut where two gradients meet.
    const influence = weight / (1 - weight);
    height += influence * flat.height;
    grade += influence;
    strongest = Math.max(strongest, weight);
  }
  return grade
    ? shore + (height / grade - shore) * strongest * smooth((o - 0.13) / 1.75)
    : shore;
}
for (let e = 0; e <= rows; e++)
  for (let t = 0; t <= columns; t++)
    elevations[e * (columns + 1) + t] = elevation(
      (t / columns - 0.5) * circumference,
      (e / rows - 0.5) * pole * 2,
    );
function heightAt(e, t) {
  const s = (longitude(e) / circumference + 0.5) * columns,
    n = clamp((t / (pole * 2) + 0.5) * rows, 0, rows),
    r = Math.min(columns - 1, Math.floor(s)),
    o = Math.min(rows - 1, Math.floor(n)),
    a = o * (columns + 1) + r,
    i = s - r,
    c = n - o;
  return i + c < 1
    ? (1 - i - c) * elevations[a] +
        i * elevations[a + 1] +
        c * elevations[a + columns + 1]
    : (i + c - 1) * elevations[a + columns + 2] +
        (1 - c) * elevations[a + 1] +
        (1 - i) * elevations[a + columns + 1];
}
const Gs = new Vector3(0, 0, 1),
  Ys = new Vector3(1, 0, 0),
  Ks = new Vector3(0, 1, 0),
  ni = new Quaternion();
function orient(e, t, s = 0) {
  return (
    e
      .setFromAxisAngle(Gs, -t.x / planetRadius)
      .multiply(ni.setFromAxisAngle(Ys, t.z / planetRadius)),
    s && e.multiply(ni.setFromAxisAngle(Ks, s)),
    e
  );
}
function place(e, t, s = 0, n = 0) {
  orient(e.quaternion, t, n);
  e.position
    .set(0, planetRadius + heightAt(t.x, t.z) + s, 0)
    .applyQuaternion(e.quaternion);
}
function spherical(e, t, s = planetRadius) {
  const n = e / planetRadius,
    r = t / planetRadius,
    o = Math.cos(r) * s;
  return new Vector3(Math.sin(n) * o, Math.cos(n) * o, Math.sin(r) * s);
}
function onSurface(e, t, s = 0) {
  return spherical(e, t, planetRadius + heightAt(e, t) + s);
}
function tileCuller(e) {
  const s = [],
    { position: n } = e.attributes,
    r = e.index.array.slice(),
    o = new Box3(),
    a = new Vector3();
  for (let b = 0; b < rows; b += 18)
    for (let g = 0; g < columns; g += 18) {
      o.makeEmpty();
      const y = new Uint32Array(324 * 6);
      for (let $ = 0; $ <= 18; $++) {
        if ($ < 18) {
          const R = ((b + $) * columns + g) * 6;
          y.set(r.subarray(R, R + 108), $ * 18 * 6);
        }
        for (let R = 0; R <= 18; R++) {
          a.fromBufferAttribute(n, (b + $) * (columns + 1) + g + R);
          o.expandByPoint(a);
        }
      }
      const S = o.getBoundingSphere(new Sphere());
      S.radius += 3.25;
      s.push({
        sphere: S,
        indices: y,
      });
    }
  e.index.setUsage(DynamicDrawUsage);
  const i = new Frustum(),
    c = new Matrix4(),
    d = new Vector3();
  let u, v, k;
  return (b, g, y) => {
    if (
      u &&
      distance(u, y) < 1.29 &&
      Math.abs(v - g.right) < 0.63 &&
      Math.abs(k - g.top) < 0.59 &&
      Math.abs((u.heading || 0) - (y.heading || 0)) < 0.032
    )
      return;
    u = {
      x: y.x,
      z: y.z,
      heading: y.heading,
    };
    v = g.right;
    k = g.top;
    c.multiplyMatrices(g.projectionMatrix, g.matrixWorldInverse).multiply(
      b.matrixWorld,
    );
    i.setFromProjectionMatrix(c);
    d.setFromMatrixColumn(g.matrixWorld, 2).applyQuaternion(
      b.quaternion.clone().invert(),
    );
    let S = 0;
    for (const { indices: $, sphere: R } of s)
      !i.intersectsSphere(R) ||
        R.center.dot(d) < -R.radius - 2.4 ||
        (e.index.array.set($, S), (S += $.length));
    e.index.clearUpdateRanges();
    e.index.addUpdateRange(0, S);
    e.index.needsUpdate = true;
    e.setDrawRange(0, S);
  };
}
function makeTerrain(decor = []) {
  const e = new PlaneGeometry(circumference, pole * 2, columns, rows),
    { position: t, normal: s } = e.attributes;
  for (let a = 0; a < t.count; a++) {
    const i = onSurface(t.getX(a), -t.getY(a));
    t.setXYZ(a, i.x, i.y, i.z);
  }
  e.computeVertexNormals();
  for (let a = 0; a <= rows; a++) {
    const i = a * (columns + 1),
      c = i + columns,
      d = new Vector3()
        .fromBufferAttribute(s, i)
        .add(new Vector3().fromBufferAttribute(s, c))
        .normalize();
    for (const u of [i, c]) s.setXYZ(u, d.x, d.y, d.z);
  }
  for (let a = 0; a <= columns; a++) {
    s.setXYZ(a, 0, 0, -1);
    s.setXYZ(rows * (columns + 1) + a, 0, 0, 1);
  }
  const { material, tide } = groundMaterial(decor);
  const ground = new Mesh(e, material);
  ground.userData.tide = tide;
  ground.selectTiles = tileCuller(e);
  ground.receiveShadow = true;
  return ground;
}
function plantGround(globe) {
  const random = rng(591),
    beds = new Map(),
    anchor = new Object3D();
  function plant(kind, point, size, lift = -0.013) {
    if (!beds.has(kind)) beds.set(kind, []);
    place(anchor, point, lift, random() * Math.PI * 2);
    anchor.scale.setScalar(size);
    anchor.updateMatrix();
    beds.get(kind).push(...anchor.matrix.elements);
  }
  function tuft(site, size) {
    const xyz = planetPoint(site.x, site.z);
    if (shoreline(...xyz) > 0.38 && trail(...xyz) < 0.48)
      plant("tuft", site, size);
  }
  for (const lake of lakes) {
    for (let i = 0; i < 16; i++) {
      const angle = random() * 6.28;
      const edge = offset(lake, lake.r + 0.36 + random() * 0.33, angle);
      if (i % 3 === 0) {
        plant("reeds", edge, 0.79 + random() * 0.47);
        plant(
          "reeds",
          offset(edge, 0.41, angle + 1.39),
          0.48 + random() * 0.41,
        );
      } else if (i % 3 === 1) {
        plant("scree", edge, 0.62 + random() * 0.64);
      } else {
        plant(
          "lily",
          offset(lake, lake.r - 0.85 - random() * 1.12, angle),
          0.6 + random() * 0.51,
          0.024,
        );
      }
    }
  }
  function patch(site) {
    const xyz = planetPoint(site.x, site.z);
    const bank = shoreline(...xyz);
    if (bank < 0.48) return;
    const snow =
      Math.abs(site.z) > 44 || (Math.abs(site.x) > 63 && site.z < -10);
    const bare = trail(...xyz);
    if (snow || bare > 0.46) {
      if (random() < 0.38)
        plant("scree", site, (snow ? 0.46 : 0.24) + random() * 0.43);
      return;
    }
    const growth = random(),
      size = 0.56 + random() * 0.81;
    plant("tuft", site, size);
    if (growth < 0.54) {
      for (let i = 0; i < 2 + Math.floor(random() * 4); i++)
        tuft(
          offset(site, 0.19 + random() * 0.74, i * 2.4 + growth),
          size * (0.35 + random() * 0.64),
        );
    }
    if (growth < 0.15) {
      const kind = random() > 0.44 ? "daisies" : "bluebells";
      plant(kind, site, size);
      if (random() < 0.62) {
        const other = offset(site, 0.41 + random() * 0.44, random() * 6.28);
        if (trail(...planetPoint(other.x, other.z)) < 0.4)
          plant(kind, other, size * 0.73);
      }
    }
  }
  for (let i = 0; i < 5500; i++)
    patch({
      x: (random() - 0.5) * circumference,
      z: Math.asin(random() * 2 - 1) * planetRadius,
    });
  // Low roadside flowers frame the starter clearing without occupying build space.
  for (const [x, z] of [
    [-4.6, -2.2],
    [-8.6, 1.6],
    [6, -2],
    [2.2, 4.2],
    [9.6, 5],
    [-6, -6.3],
    [4, -8.4],
    [-8, 6.5],
  ]) {
    for (let k = 0; k < 3; k++) {
      const pt = offset({ x, z }, 0.48 * k, 0.45 + k * 2.27);
      if (trail(...planetPoint(pt.x, pt.z)) > 0.49) continue;
      plant(x > 0 ? "bluebells" : "daisies", pt, 1.3 - 0.24 * k);
      tuft(offset(pt, 0.21, 0.85), 1.14);
      tuft(offset(pt, 0.42, 2.33), 0.86);
    }
  }

  // Pack just the visible plants into one draw call per species. A sphere
  // bounding all instances would include the far side of the planet.
  const batches = [];
  for (const [kind, matrices] of beds) {
    const { geometry, material } = model(kind);
    const mesh = new InstancedMesh(geometry, material, matrices.length / 16);
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    globe.add(mesh);
    batches.push({ mesh, data: Float32Array.from(matrices) });
  }
  const projection = new Matrix4(),
    frustum = new Frustum(),
    ray = new Vector3(),
    position = new Vector3();
  let focus, zoom, width;
  return (camera, point) => {
    if (
      focus &&
      distance(focus, point) < 0.9 &&
      Math.abs(focus.heading - point.heading) < 0.028 &&
      Math.abs(camera.top - zoom) < 0.65 &&
      Math.abs(camera.right - width) < 0.74
    )
      return;
    focus = { x: point.x, z: point.z, heading: point.heading };
    zoom = camera.top;
    width = camera.right;
    projection
      .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      .multiply(globe.matrixWorld);
    frustum.setFromProjectionMatrix(projection);
    ray
      .setFromMatrixColumn(camera.matrixWorld, 2)
      .applyQuaternion(globe.quaternion.clone().invert());
    for (const { mesh, data } of batches) {
      const attr = mesh.instanceMatrix;
      let count = 0;
      for (let i = 0; i < data.length; i += 16) {
        position.fromArray(data, i + 12);
        if (position.dot(ray) < -1.7) continue;
        // Check the four screen edges, allowing for camera easing and plant height.
        let show = true;
        for (let j = 0; j < 4; j++)
          if (frustum.planes[j].distanceToPoint(position) < -3.25) {
            show = false;
            break;
          }
        if (!show) continue;
        for (let j = 0; j < 16; j++) attr.array[count++] = data[i + j];
      }
      mesh.count = count / 16;
      mesh.visible = count > 0;
      if (count) {
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, count);
        attr.needsUpdate = true;
      }
    }
  };
}
export { heightAt, orient, place, onSurface, makeTerrain, plantGround };
