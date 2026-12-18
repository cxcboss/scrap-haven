import { clearings } from "./world.js";
import {
  MeshStandardMaterial,
  Vector3,
  Quaternion,
  Mesh,
  PlaneGeometry,
  CanvasTexture,
  SRGBColorSpace,
  InstancedMesh,
  Object3D,
  RepeatWrapping,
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
  bearing,
  offset,
  rng,
  zones,
  lakes,
} from "./planet.js";
const columns = 576,
  rows = 288,
  elevations = new Float32Array((columns + 1) * (rows + 1)),
  smooth = (e) => {
    const t = clamp(e, 0, 1);
    return t * t * (3 - 2 * t);
  },
  unitCoords = (e, t) => [
    planetRadius * Math.sin(e / planetRadius) * Math.cos(t / planetRadius),
    planetRadius * Math.cos(e / planetRadius) * Math.cos(t / planetRadius),
    planetRadius * Math.sin(t / planetRadius),
  ],
  shores = lakes.map((e) => [...unitCoords(e.x, e.z), e.r]);
function elevation(e, t) {
  let [s, n, r] = unitCoords(e, t),
    o = 22;
  for (const [k, b, g, y] of shores)
    Math.abs(r - g) > y + 7 ||
      (o = Math.min(
        o,
        Math.sqrt((k - s) ** 2 + (b - n) ** 2 + (g - r) ** 2) - y,
      ));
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
    0.035 + 0.087 * c + a * (0.85 + 0.78 * c + d + u * u * (0.31 + 0.73 * i));
  // Stepped ridges rise beyond the grassland, with a pass following the trail.
  if (n > 18) {
    const rim = -r + Math.sin(s * 0.48) * 1.02 + Math.cos(s * 0.85) * 0.36;
    const pass = smooth(Math.abs(s + 1.35) / 6);
    v +=
      (1.03 * smooth((rim - 9.9) / 1.64) + 1.5 * smooth((rim - 13.9) / 1.35)) *
      pass;
  }
  const shore =
    -0.31 +
    0.33 * smooth((o + 0.18) / 1.11) +
    (v - 0.02) * smooth((o - 0.39) / 5.79);
  // Grade the building sites after shore erosion. Keep water and beach at lake level.
  let grade = 0,
    height = 0;
  for (const flat of clearings) {
    if (Math.abs(flat.z - t) > flat.r + 3) continue;
    const weight = 1 - smooth((distance({ x: e, z: t }, flat) - flat.r) / 3);
    if (weight > grade) {
      grade = weight;
      height = flat.height;
    }
  }
  return shore + (height - shore) * grade * smooth((o - 0.13) / 1.75);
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
function makeTerrain() {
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
  const n = new MeshStandardMaterial({
      map: paintTerrain(),
      roughness: 0.965,
    }),
    r = {
      value: 0,
    };
  n.onBeforeCompile = (a) => {
    a.uniforms.tide = r;
    a.vertexShader =
      `varying vec3 rockPos;
` +
      a.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
 rockPos=position;`,
      );
    a.fragmentShader =
      `varying vec3 rockPos; uniform float tide;
` +
      a.fragmentShader
        .replace(
          "#include <map_fragment>",
          `
    #include <map_fragment>
    float lake = smoothstep(.055,.155, min(diffuseColor.b, diffuseColor.g)-diffuseColor.r)*(1.-smoothstep(.06,.16,diffuseColor.r));
    vec2 p = vec2(rockPos.x-.47*rockPos.y,rockPos.z+.39*rockPos.y);
    // Reduce sub-pixel highlights toward the horizon and keep linear color in gamut.
    float waveStrength = lake * (1. - smoothstep(79.,95.,vViewPosition.z));
    if(waveStrength>.01){
      vec2 q=p+vec2(.38*sin(p.y*2.65+p.x*.83+tide*.59),.158*cos(p.x*3.84-tide)+.118*sin(p.y*2.81+p.x*.823));
      vec2 ripples = q*vec2(3.76,7.79);
      float w1=sin(ripples.y+tide*1.66+1.55*cos(ripples.x*.61+tide*.54));
      float w2=cos(ripples.x+sin(ripples.y-.76*tide)*.59+tide*.84);
      float glint=smoothstep(1.79,1.985,w1+w2)*(.66+.34*sin(p.x*1.39+p.y*2.+tide));
      float net=abs(w1*.61+w2*.4+sin(2.7*p.y+tide));
      diffuseColor.rgb+=waveStrength*(vec3(.008,.037,.046)*w1+vec3(.032,.063,.056)*(1.-smoothstep(.025,.153,net))+glint*vec3(.37,.61,.46));
      diffuseColor.rgb=max(vec3(.001),diffuseColor.rgb);
    }
   `,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
 roughnessFactor=mix(roughnessFactor,.27,lake);`,
        );
  };
  const o = new Mesh(e, n);
  return (
    (o.userData.tide = r),
    (o.selectTiles = tileCuller(e)),
    (o.receiveShadow = true),
    o
  );
}
function paintTerrain() {
  const e = document.createElement("canvas"),
    t = (e.width = 3072),
    s = (e.height = t / 2),
    n = e.getContext("2d"),
    r = rng(7124),
    o = n.createImageData(t, s),
    a = o.data,
    i = [
      [106, 170, 87],
      [215, 146, 75],
      [125, 98, 165],
      [154, 100, 81],
      [141, 170, 191],
      [128, 155, 176],
      [118, 76, 129],
    ],
    c = zones.map((g) => ({
      v: spherical(g.x, g.z),
      color: i[g.id],
    })),
    d = lakes.map((g) => ({
      ...g,
      v: spherical(g.x, g.z),
    })),
    u = zones.slice(1, 4).map((g) => ({
      dx: Math.sin(
        bearing(
          {
            x: 0,
            z: 0,
          },
          g,
        ),
      ),
      dz: Math.cos(
        bearing(
          {
            x: 0,
            z: 0,
          },
          g,
        ),
      ),
    })),
    v = new Float32Array(t),
    k = new Float32Array(t);
  for (let g = 0; g < t; g++) {
    v[g] = Math.sin((g / t - 0.5) * Math.PI * 2);
    k[g] = Math.cos((g / t - 0.5) * Math.PI * 2);
  }
  for (let g = 0; g < s; g++) {
    const y = (g / s - 0.5) * pole * 2,
      S = Math.sin(y / planetRadius) * planetRadius,
      $ = Math.cos(y / planetRadius) * planetRadius,
      R = d.filter((p) => Math.abs(y - p.z) < p.r + 2);
    for (let p = 0; p < t; p++) {
      const E = $ * v[p],
        H = $ * k[p];
      let U = 0,
        O = 0,
        Q = 0,
        oe = 0;
      for (const ne of c) {
        const Te =
          1 /
          ((E - ne.v.x) ** 2 + (H - ne.v.y) ** 2 + (S - ne.v.z) ** 2 + 65) ** 2;
        U += Te;
        O += Te * ne.color[0];
        Q += Te * ne.color[1];
        oe += Te * ne.color[2];
      }
      let je =
          Math.sin(E * 0.851 + 0.32 * S - 0.217 * H) +
          0.72 * Math.cos(S * 1.29 + Math.sin(H * 4)) +
          0.78 * Math.cos(S * 0.48 + E * 0.37),
        Z =
          Math.cos(E * 4.53 + S * 2.68 + H * 1.02) *
            Math.sin(3.81 * S + H * 0.43) +
          0.52 * Math.cos(S * 2.83 - E * 3.59),
        ee = 6.1 * je + 3.95 * Z + (r() - 0.5) * 9;
      const Le =
          E +
          0.57 * Math.sin(S * 0.766) +
          0.18 * Math.sin(4.31 * S + E) +
          0.051 * ee,
        _e =
          S +
          0.47 * Math.sin(E * 0.85) +
          0.114 * Math.sin(3.5 * E + S) +
          0.037 * ee;
      let D = Math.max(0, 1 - Math.hypot(E + 8, S + 9) * 0.225),
        F = 0;
      if (H > 13)
        for (let ne of u) {
          const Me = ne.dx * Le + ne.dz * _e;
          if (Me > -1 && Me < 34) {
            const Te = Math.abs(Le * ne.dz - _e * ne.dx);
            D = Math.max(D, clamp(1.36 - Te + Z * 0.168, 0, 0.915));
            F = Math.max(F, clamp(1 - Math.abs(Te - 0.548) * 4.94, 0, 1));
          }
        }
      if ((H < 0 && (D = 0), H > 18 && E < 1 && S < 0)) {
        const ne = Math.abs(S + 9.1 + 0.7 * (E + 8)),
          Me =
            clamp(1.06 - (ne + 0.07 * Z) * 0.406, 0, 1) *
            clamp(1 - Math.abs(E + 8.74) * 0.235, 0, 1);
        D = Math.max(Me * 0.95, D);
        ee -= Me * 112;
      }
      if (((ee -= F * 11), !D && H > 18)) {
        const ne = clamp(je * 0.89 + Z * 0.49, 0, 1);
        O += U * (ne * 19 - 9);
        Q += U * (ne * 6 - 2);
        oe += U * (9 - ne * 21);
      }
      O = (O / U) * (1 - D) + 217 * D;
      Q = (Q / U) * (1 - D) + 168 * D;
      oe = (oe / U) * (1 - D) + 109 * D;
      // Elevation bands expose warm stone on terrace faces.
      if (H > 18 && S < -8) {
        const rim = -S + Math.sin(E * 0.48) * 1.02 + Math.cos(E * 0.85) * 0.36;
        const face =
          clamp(
            1.45 -
              Math.min(Math.abs(rim - 10.92), Math.abs(rim - 14.64)) * 1.53,
            0,
            1,
          ) * smooth(Math.abs(E + 1.35) / 6);
        O += (163 - O) * face;
        Q += (108 - Q) * face;
        oe += (73 - oe) * face;
        ee += face * (Math.sin(rim * 12) * 7 + Z * 4);
      }
      const fe = clamp(
        Math.max(
          (Math.abs(y) - 41) / 7.41,
          ((-H - 1) / 12) * clamp((-S - 1) / 12, 0, 1),
        ) +
          0.117 * Z,
        0,
        1,
      );
      fe > 0.08 && (ee *= 1 - 0.41 * fe);
      O += (213 - O) * fe;
      Q += (229 - Q) * fe;
      oe += (235 - oe) * fe;
      for (let ne of R) {
        const Me =
          Math.sqrt((E - ne.v.x) ** 2 + (H - ne.v.y) ** 2 + (S - ne.v.z) ** 2) -
          ne.r +
          0.116 * Math.sin(E * 4.14 + S * 2.71) +
          0.083 * Math.cos(S * 6.61);
        if (Me > 0.956 + 0.14 * Z) continue;
        const Te = clamp(-Me * 0.328, 0, 1),
          Zt = Math.sin(E * 0.682 + S * 13 + Math.sin(E * 3));
        if (Me > 0.56) {
          const Ce = clamp((0.94 + 0.14 * Z - Me) * 2.97, 0, 1);
          O += (203 - O) * Ce;
          Q += (156 - Q) * Ce;
          oe += (85 - oe) * Ce;
        } else if (Me > 0.1) {
          O = 239;
          Q = 194;
          oe = 135;
          ee -= Me < 0.22 ? 24 : 0;
        } else if (Me > -0.053) {
          O = 210;
          Q = 255;
          oe = 235;
        } else {
          const Ce = clamp(Te - 0.056 * Z, 0, 1);
          O = 76 - 59 * Ce;
          Q = 222 - 107 * Ce;
          oe = 193 - 41 * Ce;
          ee = ee * 0.52 + (Zt > 0.92 ? 9 : 0) + Math.max(0, 0.41 - Ce) * 11;
          Ce < 0.18 && Zt > 0.69 && ((O += 31), (Q += 19), (oe += 21));
        }
      }
      const Pe = (p + g * t) * 4;
      a[Pe] = O + ee;
      a[Pe + 1] = Q + ee;
      a[Pe + 2] = oe + ee;
      a[Pe + 3] = 255;
    }
  }
  n.putImageData(o, 0, 0);
  for (let g = 0; g < 13e4; g++) {
    const y = r() * t,
      S = r() * s,
      $ = r() * 2.58 + 0.63;
    S < 0.084 * s ||
      S > 0.916 * s ||
      ((n.fillStyle = r() < 0.51 ? "#ffea9f35" : "#173b3526"),
      n.beginPath(),
      n.ellipse(y, S, $ * 1.44, $ * 0.45, r() * 2, 0, 6.284),
      n.fill());
  }
  const b = new CanvasTexture(e);
  return (
    (b.wrapS = RepeatWrapping),
    (b.colorSpace = SRGBColorSpace),
    (b.anisotropy = 4),
    b
  );
}
function plantGround(e) {
  const t = rng(591),
    s = new Map();
  function n(r, o, a) {
    const i = r + ":" + Math.floor(o.x / 15) + ":" + Math.floor(o.z / 15);
    s.has(i) ||
      s.set(i, {
        kind: r,
        points: [],
      });
    s.get(i).points.push({
      ...o,
      s: a,
      rot: t() * 6.28,
    });
  }
  for (let r of lakes) {
    for (let o = 0; o < 31; o++) {
      const a = offset(r, r.r + 0.29 + t() * 0.72, t() * 6.28);
      n(o % 4 === 0 ? "reeds" : "scree", a, 0.48 + t() * 0.67);
    }
    for (let o = 0; o < 6; o++)
      n(
        "lily",
        offset(r, r.r - 0.67 - t() * 1.14, t() * 6.28),
        t() * 0.51 + 0.61,
      );
  }
  for (let r = 0; r < 3840; r++) {
    let o = {
      x: (t() - 0.5) * circumference,
      z: Math.asin(t() * 2 - 1) * planetRadius,
    };
    if (
      lakes.some(
        (c) => Math.abs(c.z - o.z) < c.r + 1 && distance(c, o) < c.r + 0.53,
      ) ||
      distance(
        {
          x: 0,
          z: 0,
        },
        o,
      ) < 2.5
    )
      continue;
    let a = Math.abs(o.z) > 44 || (Math.abs(o.x) > 63 && o.z < -10);
    const i = a ? "scree" : r % 9 === 1 ? "bloom" : "tuft";
    if ((n(i, o, t() * 0.68 + 0.47), !a && r % 5 === 0))
      for (let c = 0; c < 4; c++)
        n("tuft", offset(o, 0.41 + t() * 0.57, t() * 6.28), t() * 0.64 + 0.39);
  }
  for (const { kind: r, points: o } of s.values()) {
    const a = model(r),
      i = new InstancedMesh(a.geometry, a.material, o.length),
      c = new Object3D();
    o.forEach((d, u) => {
      place(c, d, r === "lily" ? 0.024 : -0.025, d.rot);
      c.scale.setScalar(d.s);
      c.updateMatrix();
      i.setMatrixAt(u, c.matrix);
    });
    i.receiveShadow = true;
    i.computeBoundingSphere();
    i.matrixAutoUpdate = false;
    e.add(i);
  }
}
export { heightAt, orient, place, onSurface, makeTerrain, plantGround };
