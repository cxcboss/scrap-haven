import {
  BufferGeometry,
  Float32BufferAttribute,
  Color,
  MeshStandardMaterial,
  CylinderGeometry,
} from "./engine.js";

// Preserve hard seams (bolts, blades) but let a sculpted surface share normals.
function geometry(position, index, color) {
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(position, 3));
  if (color) geo.setAttribute("color", new Float32BufferAttribute(color, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

const indexed = new WeakMap();
export function copyShape(shape) {
  if (shape.index) return shape.clone();
  if (!indexed.has(shape)) {
    const { position: p, normal: n } = shape.attributes;
    const unique = new Map(),
      xyz = [],
      normals = [],
      ids = [];
    for (let i = 0; i < p.count; i++) {
      const v = [p.getX(i), p.getY(i), p.getZ(i)],
        normal = [n.getX(i), n.getY(i), n.getZ(i)];
      const key = v
        .concat(normal)
        .map((x) => Math.round(x * 1e5))
        .join("/");
      if (!unique.has(key)) {
        unique.set(key, xyz.length / 3);
        xyz.push(...v);
        normals.push(...normal);
      }
      ids.push(unique.get(key));
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(xyz, 3));
    g.setAttribute("normal", new Float32BufferAttribute(normals, 3));
    g.setIndex(ids);
    indexed.set(shape, g);
  }
  return indexed.get(shape).clone();
}

// A profile consists of height, radius, color, optional center offsets and depth.
export function profile(
  rows,
  count,
  phase = 0,
  variation = 0,
  subdivide = false,
) {
  const xyz = [],
    index = [],
    colors = [];
  function ring([h, r, color, dx = 0, dz = 0, depth = 1], level) {
    const start = xyz.length / 3;
    for (let i = 0; i < count; i++) {
      const a = phase + (i * 2 * Math.PI) / count;
      const radius =
        r *
        (1 +
          variation *
            (0.59 * Math.sin(a * 3 + phase) +
              0.41 * Math.cos(a * 5 - level * 0.66) +
              0.24 * Math.sin(a * 2 + 0.64 * level)));
      const tilt =
        level === 0
          ? 0
          : variation *
            Math.min(r, 1) *
            (0.43 * Math.cos(a * 2 + phase) +
              0.29 * Math.cos(a * 4 + level * 0.7));
      xyz.push(
        dx + Math.sin(a) * radius,
        h + tilt,
        dz + Math.cos(a) * radius * depth,
      );
      const d = 1 + variation * 0.64 * Math.sin(4 * a + level * 0.74);
      colors.push(color.r * d, color.g * d, color.b * d);
      if (start) {
        const v = start + i,
          w = start + ((i + 1) % count);
        index.push(v - count, w - count, w, v - count, w, v);
      }
    }
  }
  const prepared = rows.map(([h, r, c, x = 0, z = 0, w = 1]) => [
    h,
    r,
    new Color(c),
    x,
    z,
    w,
  ]);
  prepared.forEach((row, i) => {
    if (i && subdivide) {
      const last = prepared[i - 1],
        before = prepared[Math.max(0, i - 2)],
        after = prepared[Math.min(i + 1, rows.length - 1)];
      const mid = row.map((v, j) => {
        if (j === 2) return last[j].clone().lerp(v, 0.5);
        const value = (last[j] + v) * 0.5625 - (before[j] + after[j]) * 0.0625;
        return j === 1
          ? Math.max(0.001, value)
          : j === 0
            ? (last[j] + v) * 0.5
            : value;
      });
      ring(mid, i - 0.5);
    }
    ring(row, i);
  });
  return geometry(xyz, index, colors);
}

export function drum(bottom, height, top, sides) {
  const size = Math.max(bottom, top);
  if (sides === 12)
    sides = size > 0.85 ? 28 : size > 0.35 ? 20 : size < 0.085 ? 8 : 12;
  if (
    sides < 10 ||
    size < 0.34 ||
    height < 0.09 ||
    Math.abs(bottom - top) > height * 0.8 ||
    Math.min(bottom, top) < 0.15
  )
    return new CylinderGeometry(top, bottom, height, sides);
  const radius = Math.min(size * 0.12, height * 0.23, 0.068);
  const h = height / 2;
  // Shared vertices across each rolled edge keep specular highlights continuous.
  const rings = [
    [-h, 0],
    [-h, bottom - radius],
    [-h + 0.31 * radius, bottom - 0.26 * radius],
    [-h + radius, bottom],
    [h - radius, top],
    [h - 0.31 * radius, top - 0.26 * radius],
    [h, top - radius],
    [h, 0],
  ];
  const positions = [],
    indices = [];
  for (let i = 0; i < rings.length; i++) {
    const [y, r] = rings[i];
    const base = positions.length / 3;
    for (let j = 0; j < sides; j++) {
      const a = (j * Math.PI * 2) / sides;
      positions.push(r * Math.sin(a), y, r * Math.cos(a));
      if (i) {
        const v = base + j,
          w = base + ((j + 1) % sides);
        if (i > 1) indices.push(v - sides, w - sides, w);
        if (i < rings.length - 1) indices.push(v - sides, w, v);
      }
    }
  }
  return geometry(positions, indices);
}

export function leaflet(length, width, rise, arch, tint, small = false) {
  const slices = small ? 2 : 6,
    xyz = [],
    colors = [],
    index = [],
    base = new Color(tint);
  for (let i = 0; i <= slices; i++) {
    const u = i / slices,
      w = width * Math.sin(Math.PI * (u * 0.91 + 0.075)),
      h = rise * u + arch * Math.sin(Math.PI * u);
    for (let side = -1; side <= 1; side++) {
      xyz.push(
        side * w + length * 0.087 * u * u,
        h + (side === 0 ? w * 0.44 : 0),
        length * u,
      );
      const d = 0.61 + 0.54 * u + (side === 0 ? 0.1 : 0);
      colors.push(base.r * d, base.g * d, base.b * (d + 0.07));
      if (i && side > -1) {
        const k = xyz.length / 3 - 1;
        index.push(k - 4, k - 1, k, k - 4, k, k - 3);
      }
    }
  }
  return geometry(xyz, index, colors);
}

// One draw call per assembled model. Painted enamel, metals and lights have
// distinct surface responses without splitting the mesh into material groups.
const alloys = new Set([
  6714265, 11782363, 16761641, 0xffb738, 0x70819c, 0xbdcbd0, 0x748fa1, 0xbedad8,
  0x99afbd, 0xbf783e, 0x6785a0,
]);
const lights = new Set([
  6553581, 0x65fff1, 0x59fdf0, 0x89faff, 0xffed95, 0xff5373, 0xf28fff, 0xffdf75,
  0xff93e6,
]);
export function finishPart(geometry, paint) {
  const { position, normal } = geometry.attributes;
  const color =
    geometry.attributes.color ||
    new Float32BufferAttribute(new Float32Array(position.count * 3), 3);
  const tint = new Color(paint);
  const finish = lights.has(paint) ? -1 : alloys.has(paint) ? 1 : 0;
  const sheen = new Float32Array(position.count);
  for (let i = 0; i < position.count; i++) {
    const shade = 0.91 + 0.11 * normal.getY(i);
    const r = geometry.attributes.color ? color.getX(i) : tint.r;
    const g = geometry.attributes.color ? color.getY(i) : tint.g;
    const b = geometry.attributes.color ? color.getZ(i) : tint.b;
    color.setXYZ(i, r * shade, g * shade, b * (shade + 0.025));
    sheen[i] = finish;
  }
  geometry.setAttribute("finish", new Float32BufferAttribute(sheen, 1));
  geometry.setAttribute("color", color);
}

export function modelMaterial() {
  const material = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.62,
  });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "attribute float finish; varying float surfaceFinish;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n surfaceFinish=finish;",
      );
    shader.fragmentShader =
      "varying float surfaceFinish;\n" +
      shader.fragmentShader
        .replace(
          "#include <roughnessmap_fragment>",
          "#include <roughnessmap_fragment>\n roughnessFactor-=.28*abs(surfaceFinish);",
        )
        .replace(
          "#include <opaque_fragment>",
          `
        float facing=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        float rim=pow(1.-facing,3.);
        outgoingLight*=.88+.17*smoothstep(.08,.94,facing);
        outgoingLight+=rim*(vec3(.08,.11,.136)+diffuseColor.rgb*.39)*smoothstep(-.68,.65,normal.y);
        outgoingLight+=(diffuseColor.rgb+.04)*max(0.,-surfaceFinish)*.55;
        outgoingLight*=.74+.26*smoothstep(.04,.29,facing);
        #include <opaque_fragment>
      `,
        );
  };
  return material;
}
