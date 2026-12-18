import { groundMaterial } from "./ground-material.js";
import {
  smooth,
  woodland,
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
  BufferGeometry,
  Float32BufferAttribute,
  InstancedMesh,
  Object3D,
  Sphere,
  DynamicDrawUsage,
  Frustum,
  Matrix4,
} from "./engine.js";
import { model } from "./models.js";
import {
  shoreRadius,
  groves,
  grovePoint,
  forestTrail,
  pole,
  worldScale,
  planetRadius,
  circumference,
  clamp,
  longitude,
  distance,
  offset,
  rng,
  lakes,
} from "./planet.js";
const columns = 1920,
  rows = 960,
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
  const wood = woodland(s, n, r);
  if (wood) {
    const crest = smooth(1 - wood.r / (wood.wood.r + 8)) * wood.wood.height;
    v =
      v * (1 - 0.49 * wood.edge) +
      wood.edge * (1.8 + crest + 1.23 * (1 - wood.path));
  }
  if (n > 12 * worldScale) {
    const rim = ridge(s, r);
    const pass = ridgeWeight(s, n / worldScale) * smooth((68 + r) / 32);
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
// Heights are shared by collision, scenery and the renderer. Populate cells
// on demand instead of sampling the entire expanded planet before first paint.
elevations.fill(NaN);
function grid(column, row) {
  if (row === 0 || row === rows) column = 0;
  if (column === columns) column = 0;
  const i = row * (columns + 1) + column;
  if (Number.isNaN(elevations[i]))
    elevations[i] = elevation(
      (column / columns - 0.5) * circumference,
      (row / rows - 0.5) * pole * 2,
    );
  return elevations[i];
}
function heightAt(e, t) {
  const s = (longitude(e) / circumference + 0.5) * columns,
    n = clamp((t / (pole * 2) + 0.5) * rows, 0, rows),
    r = Math.min(columns - 1, Math.floor(s)),
    o = Math.min(rows - 1, Math.floor(n)),
    i = s - r,
    c = n - o;
  return i + c < 1
    ? (1 - i - c) * grid(r, o) + i * grid(r + 1, o) + c * grid(r, o + 1)
    : (i + c - 1) * grid(r + 1, o + 1) +
        (1 - c) * grid(r + 1, o) +
        (1 - i) * grid(r, o + 1);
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
// Generate only the visible lat/long patches. The height cache is shared
// with movement and building tests. Adjacent patches share edge normals.
const side = 16,
  edge = side + 1;
const spacing = circumference / columns;
function longitudeStride(cosLat) {
  return cosLat < 0.122 ? 8 : cosLat < 0.245 ? 4 : cosLat < 0.49 ? 2 : 1;
}
function makePatch(x0, z0, stride) {
  const data = new Float32Array(edge * edge * 8);
  const north = new Vector3(),
    east = new Vector3(),
    local = new Vector3();
  let at = 0;
  for (let j = 0; j <= side; j++) {
    const row = z0 + j,
      z = (row - rows / 2) * spacing,
      lat = z / planetRadius;
    const sl = Math.sin(lat),
      cl = Math.cos(lat);
    for (let i = 0; i <= side; i++) {
      const col = x0 + i * stride,
        x = (col - columns / 2) * spacing,
        lon = x / planetRadius;
      const sx = Math.sin(lon),
        cx = Math.cos(lon),
        h = grid(col, row);
      local.set(cl * sx, cl * cx, sl);
      const r = planetRadius + h;
      data[at++] = r * local.x;
      data[at++] = r * local.y;
      data[at++] = r * local.z;
      if (row !== 0 && row !== rows) {
        const slopeX =
          (grid((col + 1) % columns, row) -
            grid((col + columns - 1) % columns, row)) /
          (2 * spacing * cl);
        const slopeZ =
          (grid(col, row + 1) - grid(col, row - 1)) / (2 * spacing);
        east.set(cx, -sx, 0);
        north.set(-sl * sx, -sl * cx, cl);
        local
          .addScaledVector(east, -slopeX)
          .addScaledVector(north, -slopeZ)
          .normalize();
      }
      data[at++] = local.x;
      data[at++] = local.y;
      data[at++] = local.z;
      data[at++] = col / columns;
      data[at++] = 1 - row / rows;
    }
  }
  // Match the coarser polar row exactly at changes of longitude step.
  for (const j of [0, side]) {
    const next = z0 + j + ((j ? 1 : -1) * side) / 2;
    if (
      next < 0 ||
      next > rows ||
      longitudeStride(
        Math.cos(((next - rows * 0.5) * spacing) / planetRadius),
      ) <= stride
    )
      continue;
    for (let i = 1; i < side; i += 2)
      for (let k = 0; k < 6; k++) {
        const v = (j * edge + i) * 8 + k;
        data[v] = (data[v - 8] + data[v + 8]) * 0.5;
      }
  }
  return data;
}
function makeTerrain() {
  const { material, tide } = groundMaterial();
  const geometry = new BufferGeometry(),
    verts = edge * edge;
  let cap = 0;
  const ground = new Mesh(geometry, material);
  ground.userData.tide = tide;
  ground.receiveShadow = true;
  ground.frustumCulled = false;
  const cache = new Map();
  const m = new Matrix4(),
    frustum = new Frustum(),
    ball = new Sphere(),
    q = new Vector3();
  let anchor, zoom, width;
  function capacity(count) {
    if (count <= cap) return;
    // Dispose GPU buffers before growing to accommodate a wider viewport.
    geometry.dispose();
    cap = Math.max(48, count + 24);
    for (const [name, size] of [
      ["position", 3],
      ["normal", 3],
      ["uv", 2],
    ]) {
      geometry.setAttribute(
        name,
        new Float32BufferAttribute(
          new Float32Array(verts * cap * size),
          size,
        ).setUsage(DynamicDrawUsage),
      );
    }
    const indices = [];
    for (let i = 0; i < cap; i++)
      for (let j = 0; j < side; j++)
        for (let k = 0; k < side; k++) {
          const a = i * verts + j * edge + k;
          indices.push(a, a + edge, a + 1, a + 1, a + edge, a + edge + 1);
        }
    geometry.setIndex(indices);
  }
  ground.selectTiles = (globe, camera, p, cinema) => {
    if (
      !cinema &&
      anchor &&
      distance(anchor, p) < 2.4 &&
      Math.abs(anchor.heading - (p.heading || 0)) < 0.045 &&
      Math.abs(zoom - camera.top) < 0.7 &&
      Math.abs(width - camera.right) < 0.7
    )
      return;
    anchor = cinema ? null : { x: p.x, z: p.z, heading: p.heading || 0 };
    zoom = camera.top;
    width = camera.right;
    m.multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    ).multiply(globe.matrixWorld);
    frustum.setFromProjectionMatrix(m);
    const radius = cinema
      ? 96
      : Math.max(39, Math.hypot(camera.top * 1.67, camera.right) + 14);
    const tiles = [];
    const center = spherical(p.x, p.z);
    for (let row = 0; row < rows; row += side) {
      const z = (row + side * 0.5 - rows * 0.5) * spacing;
      if (Math.abs(z - p.z) > radius + 8) continue;
      const cs = Math.cos(z / planetRadius);
      const stride = longitudeStride(cs);
      ball.radius = Math.hypot(5.4, 5.6 * cs * stride) + 6.3;
      for (let col = 0; col < columns; col += side * stride) {
        const x = (col + side * stride * 0.5 - columns * 0.5) * spacing;
        const lon = x / planetRadius;
        q.set(
          cs * Math.sin(lon),
          cs * Math.cos(lon),
          Math.sin(z / planetRadius),
        ).multiplyScalar(planetRadius);
        if (q.distanceToSquared(center) > (radius + 8) ** 2) continue;
        ball.center.copy(q).multiplyScalar((planetRadius + 3) / planetRadius);
        if (!frustum.intersectsSphere(ball)) continue;
        const key = row * columns + col;
        let data = cache.get(key);
        if (!data) data = makePatch(col, row, stride);
        else cache.delete(key);
        cache.set(key, data);
        tiles.push(data);
      }
    }
    while (cache.size > 160) cache.delete(cache.keys().next().value);
    capacity(tiles.length);
    const { position, normal, uv } = geometry.attributes;
    let at = 0;
    for (const points of tiles)
      for (let i = 0; i < points.length; i += 8) {
        position.setXYZ(at, points[i], points[i + 1], points[i + 2]);
        normal.setXYZ(at, points[i + 3], points[i + 4], points[i + 5]);
        uv.setXY(at, points[i + 6], points[i + 7]);
        at++;
      }
    for (const attr of [position, normal, uv]) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, at * attr.itemSize);
      attr.needsUpdate = true;
    }
    geometry.setDrawRange(0, tiles.length * side * side * 6);
  };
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
    for (let i = 0; i < 3.2 * lake.r; i++) {
      const angle = random() * 6.28;
      const rim = shoreRadius(lake, angle);
      const edge = offset(lake, rim + 0.36 + random() * 0.33, angle);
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
          offset(lake, rim - 0.85 - random() * 1.12, angle),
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
      Math.abs(site.z) > 220 || (Math.abs(site.x) > 315 && site.z < -50);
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
  for (const wood of groves)
    for (let j = 0; j < wood.r * 2; j++) {
      const a = (random() * 2 - 1) * wood.r;
      patch(
        grovePoint(
          wood,
          a,
          forestTrail(wood, a) + (j % 2 ? 1 : -1) * (2.3 + random() * 1.7),
        ),
      );
    }
  for (const flat of clearings)
    for (let i = 0; i < 15; i++)
      patch(offset(flat, flat.r * (0.89 + random() * 0.34), random() * 6.283));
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
