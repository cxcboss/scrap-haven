import { Fence } from "./fences.js";
import { heaps } from "./world.js";
import { weapons, vehicleTypes } from "./equipment.js";

import {
  WebGLRenderer,
  Vector3,
  BufferGeometry,
  Color,
  BufferAttribute,
  Mesh,
  Group,
  Scene,
  HemisphereLight,
  DirectionalLight,
  MeshLambertMaterial,
  MeshBasicMaterial,
  PlaneGeometry,
  CanvasTexture,
  SRGBColorSpace,
  Sprite,
  SpriteMaterial,
  InstancedMesh,
  Object3D,
  RingGeometry,
  DoubleSide,
  Sphere,
  PCFShadowMap,
  OrthographicCamera,
  PointLight,
  OctahedronGeometry,
  IcosahedronGeometry,
  Fog,
  Raycaster,
  Vector2,
  Plane,
  WebGLRenderTarget,
  LineSegments,
  LineBasicMaterial,
} from "./engine.js";
import { model } from "./models.js";
import { Pilot } from "./pilot.js";
import {
  planetRadius,
  clamp,
  distance,
  bearing,
  offset,
  step,
  rng,
} from "./planet.js";
import { climate } from "./objectives.js";
import {
  heightAt,
  orient,
  place,
  onSurface,
  makeTerrain,
  plantGround,
} from "./terrain.js";
function addRoadWheels(mesh, kind) {
  const wheels =
    kind === "bike"
      ? [
          [0, 0.97],
          [0, -0.93],
        ]
      : [
          [0, 0.97],
          [-0.86, -0.92],
          [0.86, -0.92],
        ];
  for (const [x, z] of wheels) {
    const wheel = model("roadWheel");
    wheel.position.set(x, 0.426, z);
    mesh.add(wheel);
  }
}

function makeRing(e, t, s, n = 1) {
  const r = new RingGeometry(e - t, e, 64);
  r.rotateX(-Math.PI / 2);
  const o = new Mesh(
    r,
    new MeshBasicMaterial({
      color: s,
      transparent: true,
      opacity: n,
      depthWrite: false,
      side: DoubleSide,
    }),
  );
  return ((o.userData.r = e), (o.userData.w = t), (o.frustumCulled = false), o);
}
function drapeRing(e, t, s = e.userData.r) {
  const n = e.userData;
  if (t.x === n.x && t.z === n.z && n.rad === s) return;
  n.x = t.x;
  n.z = t.z;
  n.rad = s;
  const r = e.geometry.attributes.position;
  for (let o = 0; o < r.count; o++) {
    const a = offset(
        t,
        s - (o < 65 ? (n.w * s) / n.r : 0),
        ((o % 65) * Math.PI) / 32,
      ),
      i = onSurface(a.x, a.z, 0.058);
    r.setXYZ(o, i.x, i.y, i.z);
  }
  r.needsUpdate = true;
}
function Qs() {
  const e = skyTexture(false),
    t = e.image,
    s = t.getContext("2d"),
    n = s.createRadialGradient(512, 410, 16, 512, 410, 547);
  n.addColorStop(0, "#65414c");
  n.addColorStop(0.46, "#382942");
  n.addColorStop(1, "#13172d");
  s.fillStyle = n;
  s.globalAlpha = 1;
  s.fillRect(0, 0, t.width, t.height);
  const r = rng(279);
  for (let o = 0; o < 350; o++) {
    s.fillStyle = "#f4ce9e";
    s.globalAlpha = r() ** 4 * 0.69;
    s.beginPath();
    s.arc(r() * 1024, r() * 768, r() * 1.5, 0, Math.PI * 2);
    s.fill();
  }
  return e;
}
function skyTexture(e) {
  const t = document.createElement("canvas");
  t.width = 1024;
  t.height = 768;
  const s = t.getContext("2d"),
    n = rng(63315),
    r = s.createLinearGradient(0, 0, 0, 175);
  if (
    ((e
      ? ["#549ccc", "#a2e1e7", "#fae8bd"]
      : ["#0c1439", "#333b72", "#8d6684"]
    ).forEach((i, c) => r.addColorStop(c / 2, i)),
    (s.fillStyle = r),
    s.fillRect(0, 0, t.width, t.height),
    e)
  )
    for (let i = 0; i < 16; i++) {
      const c = n() * 1024,
        d = 41 + n() * 122;
      s.globalAlpha = 0.23;
      s.fillStyle = "#fff7d6";
      s.beginPath();
      for (let u = 0; u < 6; u++)
        s.ellipse(
          c + u * 16,
          d + n() * 7,
          30 + n() * 19,
          4 + n() * 14,
          0,
          0,
          6.284,
        );
      s.fill();
    }
  for (let i = 0; i < 270; i++) {
    const c = n() * 1024,
      d = n() * 370,
      u = n();
    s.globalAlpha = e ? 0.21 : 0.73;
    s.fillStyle = "#fff4da";
    s.fillRect(c, d, u * 2.7, u * 2.7);
  }
  const a = new CanvasTexture(t);
  return ((a.colorSpace = SRGBColorSpace), a);
}
function flare(e) {
  const t = document.createElement("canvas");
  t.width = t.height = 256;
  const s = t.getContext("2d"),
    n = s.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (let [o, a] of [
    [0, "#fffdea"],
    [0.23, "#fffde9"],
    [0.259, e],
    [0.27, e + "c0"],
    [0.47, e + "65"],
    [1, e + "00"],
  ])
    n.addColorStop(o, a);
  s.fillStyle = n;
  s.fillRect(0, 0, 256, 256);
  const r = new CanvasTexture(t);
  return (
    (r.colorSpace = SRGBColorSpace),
    new Sprite(
      new SpriteMaterial({
        map: r,
        transparent: true,
        depthWrite: false,
        fog: false,
      }),
    )
  );
}
const Zs = Math.PI / 2,
  modelScales = {
    hut: 1.583,
    shuttle: 1.39,
    tower: 1.18,
    fridge: 1.03,
  };
function _s() {
  const e = new BufferGeometry(),
    t = 24,
    s = new BufferAttribute(new Float32Array((2 * t + 1) ** 2 * 3), 3),
    n = [];
  for (let o = 0; o <= 2 * t; o++)
    for (let a = 0; a <= 2 * t; a++) {
      const i = o * (2 * t + 1) + a;
      o && n.push(i - 2 * t - 1, i);
      a && n.push(i - 1, i);
    }
  e.setAttribute("position", s);
  e.setIndex(n);
  const r = new LineSegments(
    e,
    new LineBasicMaterial({
      color: 15335386,
      transparent: true,
      opacity: 0.246,
    }),
  );
  return (
    (r.frustumCulled = false),
    (r.recenter = (o) => {
      if (!(r.userData.anchor && distance(o, r.userData.anchor) < 6)) {
        r.userData.anchor = {
          ...o,
        };
        for (let a = -t, i = 0; a <= t; a++)
          for (let c = -t; c <= t; c++) {
            const d = step(o, c, a, o.heading),
              u = onSurface(d.x, d.z, 0.065);
            s.setXYZ(i++, u.x, u.y, u.z);
          }
        s.needsUpdate = true;
      }
    }),
    r
  );
}
function oi(e) {
  e.add(new HemisphereLight(16774399, 14004187, 1.536));
  const t = new DirectionalLight(16772553, 2.332);
  t.castShadow = true;
  t.shadow.mapSize.set(1536, 1536);
  t.shadow.bias = -45e-5;
  t.shadow.normalBias = 0.026;
  t.shadow.radius = 2;
  Object.assign(t.shadow.camera, {
    left: -21,
    right: 21,
    top: 21,
    bottom: -21,
    near: 1,
    far: 85,
  });
  t.shadow.camera.updateProjectionMatrix();
  t.position.set(-14, 25, 8);
  const s = new DirectionalLight(10017791, 1.044);
  return (s.position.set(1, 3, -5), e.add(s, t, t.target), t);
}
function Js() {
  const e = document.createElement("canvas");
  e.width = e.height = 64;
  const t = e.getContext("2d"),
    s = t.createRadialGradient(32, 32, 4, 32, 32, 32);
  return (
    s.addColorStop(0, "#fff"),
    s.addColorStop(0.57, "#ffffff91"),
    s.addColorStop(1, "#ffffff00"),
    (t.fillStyle = s),
    t.fillRect(0, 0, 64, 64),
    new CanvasTexture(e)
  );
}
class WorldView {
  constructor(t) {
    this.canvas = t;
    this.r = new WebGLRenderer({
      canvas: t,
      antialias: true,
      powerPreference: "high-performance",
    });
    this.r.shadowMap.enabled = true;
    this.r.shadowMap.type = PCFShadowMap;
    const s = (this.scene = new Scene());
    this.sun = oi(s);
    this.hemi = s.children[0];
    this.rim = s.children[1];
    this.sky = [skyTexture(false), skyTexture(true)];
    this.cam = new OrthographicCamera(-1, 1, 1, -1, 0.1, 180);
    this.suns = [flare("#ffb82a"), flare("#5cdaff")];
    this.cam.add(...this.suns);
    s.add(this.cam);
    this.roomBackdrop = Qs();
    this.deskLight = new PointLight(16758359, 0, 8, 1.78);
    this.deskLight.position.set(-1.4, 2.94, -2.22);
    s.add(this.deskLight);
    this.globe = new Group();
    this.globe.position.set(0, -planetRadius, 0);
    s.add(this.globe);
    this.ground = makeTerrain();
    this.globe.add(this.ground);
    plantGround(this.globe);
    this.tex = Js();
    this.shadow = new InstancedMesh(
      new PlaneGeometry(2, 2).rotateX(-Zs),
      new MeshBasicMaterial({
        map: this.tex,
        color: 3482176,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      }),
      700,
    );
    this.shadow.frustumCulled = false;
    this.globe.add(this.shadow);
    this.dust = new InstancedMesh(
      new OctahedronGeometry(1),
      new MeshBasicMaterial(),
      880,
    );
    this.dust.frustumCulled = false;
    this.globe.add(this.dust);
    this.vapor = new InstancedMesh(
      new IcosahedronGeometry(1, 1),
      new MeshLambertMaterial({
        transparent: true,
        depthWrite: false,
        opacity: 0.59,
      }),
      128,
    );
    this.vapor.frustumCulled = false;
    this.globe.add(this.vapor);
    this.fx = [];
    this.fences = new Map();
    this.props = new Map();
    this.pilot = new Pilot();
    this.char = this.pilot.body;
    this.globe.add(this.char);
    this.base = makeRing(0.628, 0.046, 16773534);
    this.sel = makeRing(1, 0.044, 16768598);
    this.bound = makeRing(1, 0.039, 5963688);
    this.area = makeRing(1, 0.011, 16777132, 0.7);
    this.dest = makeRing(0.368, 0.071, 15925171);
    this.globe.add(this.base, this.sel, this.bound, this.area, this.dest);
    this.grid = _s();
    this.globe.add(this.grid);
    this.house = new Group();
    this.house.add(model("cabin"));
    this.indoorPilot = new Pilot();
    this.house.add(this.indoorPilot.body);
    this.radio = model("radio");
    this.radio.position.set(3.47, 1.036, -2.11);
    this.radio.rotation.y = -0.36;
    this.radio.scale.setScalar(0.758);
    this.house.add(this.radio);
    s.add(this.house);
    this.glow = new PointLight(16752200, 0, 12, 1.45);
    this.lamp = new PointLight(16768160, 0, 9, 1.52);
    this.globe.add(this.glow, this.lamp);
    this.light = 1;
    this.zoom = 1;
    this.time = 0;
    this.trauma = 0;
    this.ready = false;
    this.offX = 0;
    this.offZ = 0;
    this.resize();
  }
  resize() {
    this.w = innerWidth;
    this.h = innerHeight;
    this.r.setPixelRatio(
      Math.min(2, devicePixelRatio, 1780 / Math.max(this.w, this.h)),
    );
    this.r.setSize(this.w, this.h);
  }
  frame(t, s, n) {
    const r = t.player,
      o = n?.focus || r,
      a = this.cam,
      i = this.scene,
      c = (this.inside = !!t.inside);
    this.grid.visible = !!n;
    n && this.grid.recenter(o);
    this.ground.userData.tide.value = this.time;
    this.house.visible = c;
    this.globe.visible = !c;
    const d = (this.env = climate(t)),
      u = n
        ? 1.26
        : t.driving
          ? 1.23
          : t.combat
            ? 1.082
            : t.pulls.length
              ? 0.942
              : 1;
    this.zoom += (u - this.zoom) * (this.ready ? 1 - Math.exp(-s * 4.9) : 1);
    const v = this.w / this.h,
      k = (this.vh = c
        ? Math.max(12, 10.84 / v)
        : Math.min(38, Math.max(18.3, 16.48 / v)) * this.zoom);
    this.vw = k * v;
    this.px = this.h / k;
    this.tilt = c
      ? 0.824
      : Math.acos(1 - Math.min(0.558, (k * 0.416) / planetRadius));
    const b = c ? 0 : 1.03,
      g = this.ready ? 1 - Math.exp(-s * 5.48) : 1;
    this.offX += ((n || c ? 0 : r.vx * 0.14) - this.offX) * g;
    this.offZ += ((n || c ? 0 : r.vz * 0.14) - this.offZ) * g;
    this.ready = true;
    this.trauma = Math.max(0, this.trauma - s * 2.16);
    const y = this.trauma ** 2,
      S = this.offX + Math.sin(this.time * 102) * y * 0.214,
      $ = this.offZ - b + Math.sin(this.time * 119) * y * 0.226;
    a.left = -this.vw / 2;
    a.right = this.vw / 2;
    a.top = k / 2;
    a.bottom = -k / 2;
    a.position.set(S, 72 * Math.sin(this.tilt), $ + 72 * Math.cos(this.tilt));
    a.lookAt(S, 0, $);
    a.updateProjectionMatrix();
    a.updateMatrixWorld();
    this.focus = o;
    orient(this.globe.quaternion, o, o.heading ?? r.heading).invert();
    this.globe.position.y = -planetRadius - heightAt(o.x, o.z);
    this.globe.updateMatrixWorld();
    c || this.ground.selectTiles(this.globe, a, o);
    this.light += ((c ? 1 : d.light) - this.light) * (1 - Math.exp(-s * 3));
    const R = this.light;
    for (let p = 0; p < 2; p++) {
      const E = this.suns[p],
        H = p ? d.b : d.a;
      E.visible = !c && Math.sin(H) > 0;
      const O =
        (this.vh / 2 - planetRadius * (1 - Math.cos(this.tilt)) + 0.83) *
        (0.86 - 0.58 * Math.sin(H));
      E.position.set(
        this.vw * (p ? 0.227 : 0.368) * Math.cos(H),
        this.vh / 2 - O,
        -163,
      );
      E.scale.setScalar((p ? 0.074 : 0.118) * this.vh);
    }
    this.deskLight.intensity = c ? 4.74 : 0;
    i.background = c ? this.roomBackdrop : this.sky[R > 0.39 ? 1 : 0];
    c
      ? (i.fog = null)
      : (i.fog || (i.fog = new Fog(15326893, 80, 101)),
        i.fog.color
          .set(3357804)
          .lerp(new Color(d.weather === "snow" ? 15003647 : 12838371), R),
        (i.fog.near = 77 + (d.weather === "clear" ? 4 : 0)),
        (i.fog.far = d.weather === "clear" ? 104 : 97));
    this.hemi.intensity = 0.572 + 0.96 * R;
    this.hemi.color.set(8952822).lerp(new Color(16447231), R);
    this.sun.intensity = 0.59 + 1.74 * R;
    this.rim.intensity = 0.61 + R * 0.36;
    this.sun.color.set(8033279).lerp(new Color(16770492), R);
    this.sun.position.set(
      -15 - 4.2 * Math.cos(d.a),
      17 + R * 9,
      7.8 * Math.cos(d.b),
    );
    !c &&
      d.weather !== "clear" &&
      ((this.sun.intensity *= 0.83), (this.hemi.intensity += 0.14));
    c && (this.sun.position.set(-8, 21, 11), this.sun.color.set(16769190));
    this.glow.intensity = (1 - R) * 19;
    t.home()
      ? place(this.glow, offset(t.home(), 3.64, t.home().rot), 3.12)
      : (this.glow.intensity = 0);
    this.lamp.intensity = 7.9 * (1 - R);
    place(this.lamp, r, 2.57);
  }
  screen(t, s, n = 0) {
    const r = this.inside
        ? new Vector3(t, n, s)
        : onSurface(t, s, n).applyMatrix4(this.globe.matrixWorld),
      o =
        this.inside ||
        r.y * Math.sin(this.tilt) + r.z * Math.cos(this.tilt) >
          this.globe.position.y * Math.sin(this.tilt);
    return (
      r.project(this.cam),
      {
        x: ((r.x + 1) * this.w) / 2,
        y: ((1 - r.y) * this.h) / 2,
        visible: o,
      }
    );
  }
  point(t, s) {
    const n = new Raycaster();
    n.setFromCamera(
      new Vector2((t / this.w) * 2 - 1, 1 - (s / this.h) * 2),
      this.cam,
    );
    let r = new Vector3();
    if (this.inside)
      return (
        n.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), 0), r),
        {
          x: r.x,
          z: r.z,
        }
      );
    const o = new Sphere(
        this.globe.position,
        planetRadius + heightAt(this.focus.x, this.focus.z),
      ),
      a = this.globe.matrixWorld.clone().invert();
    let i;
    for (let c = 0; c < 6 && n.ray.intersectSphere(o, r); c++) {
      r.applyMatrix4(a);
      i = {
        x: planetRadius * Math.atan2(r.x, r.y),
        z: planetRadius * Math.asin(clamp(r.z / r.length(), -1, 1)),
      };
      let d = planetRadius + heightAt(i.x, i.z);
      if (Math.abs(d - o.radius) < 0.005) break;
      o.radius = d;
    }
    return (
      i || step(this.focus, (t - this.w / 2) / this.px, -18, this.focus.heading)
    );
  }
  icon(t) {
    const s = new Scene();
    oi(s);
    const n = new OrthographicCamera(-2.55, 2.55, 2.55, -2.55, 0.1, 100);
    n.position.set(4, 6, 10);
    n.lookAt(0, 1.65, 0);
    const r = model(t);
    s.add(r);
    t === "shuttle"
      ? r.scale.setScalar(0.75)
      : t === "rover"
        ? r.scale.setScalar(0.85)
        : t === "hut"
          ? r.scale.setScalar(0.941)
          : t === "wall"
            ? r.scale.setScalar(1.79)
            : t !== "hut" && r.scale.setScalar(t === "farm" ? 1.4 : 1.185);
    if (t === "bike" || t === "trike") {
      addRoadWheels(r, t);
      r.rotation.y = 1.46;
      r.scale.setScalar(1.51);
      r.position.y = 0.5;
    }
    if (weapons[t]) {
      r.rotation.order = "YXZ";
      r.rotation.set(-0.4, 1.58, -0.18);
      r.scale.setScalar(t === "gun" ? 2.65 : 1.75);
      r.position.set(-1.06, 1.2, 0);
    }
    if (t === "wall") {
      r.visible = false;
      for (let i = 0; i < 10; i++) {
        const a = (i * 2 * Math.PI) / 10,
          rail = model("fenceRail"),
          post = model("fencePost");
        rail.position.set(2 * Math.sin(a), 1.12, 2 * Math.cos(a));
        rail.rotation.y = a;
        post.position.set(
          2.11 * Math.sin(a + 0.314),
          1.12,
          2.11 * Math.cos(a + 0.314),
        );
        rail.scale.x = 1.33;
        s.add(rail, post);
      }
    }
    if (["sack", "scrap", "peel", "tin", "rim", "cell"].includes(t)) {
      r.scale.setScalar(5.65);
      r.position.y = t === "sack" ? -0.33 : 0.54;
    }
    const o = new WebGLRenderTarget(154, 154, {
      samples: 4,
    });
    o.texture.colorSpace = SRGBColorSpace;
    this.r.setRenderTarget(o);
    this.r.setClearAlpha(0);
    this.r.render(s, n);
    const a = new Uint8Array(23716 * 4);
    this.r.readRenderTargetPixels(o, 0, 0, 154, 154, a);
    this.r.setRenderTarget(null);
    this.r.setClearAlpha(1);
    o.dispose();
    const i = document.createElement("canvas");
    i.width = i.height = 154;
    const c = i.getContext("2d"),
      d = c.createImageData(154, 154);
    for (let u = 0; u < 154; u++)
      d.data.set(a.subarray(u * 616, u * 616 + 616), (153 - u) * 616);
    return (
      c.putImageData(d, 0, 0),
      s.traverse((u) => u.shadow?.dispose()),
      i.toDataURL()
    );
  }
  emit(t, s = 16772727, n = 10, r = 2.6) {
    for (let o = 0; o < n; o++) {
      const a = Math.random() * 6.283,
        i = Math.random() * r;
      this.fx.push({
        x: t.x,
        z: t.z,
        y: t.y ?? 0.62,
        vx: i * Math.sin(a),
        vz: i * Math.cos(a),
        vy: Math.random() * r,
        t: 0.38 + Math.random() * 0.29,
        size: 0.049 + Math.random() * 0.132,
        color: o % 3 ? s : 16774362,
      });
    }
  }
  draw(t, s, n) {
    this.frame(t, s, n);
    const r = t.player,
      o = (this.time += s);
    if (this.inside) {
      const p = t.inside;
      this.radio.visible = !!t.gear.radio;
      this.indoorPilot.pose(p, s, o, p.rot, null, false);
      this.indoorPilot.body.position.set(p.x, 0.052, p.z);
      this.r.render(this.scene, this.cam);
      return;
    }
    const a = this.globe,
      i = new Set(),
      c = new Object3D();
    let d = 0,
      u = 0,
      v = 0;
    const k = (p, E, H, U) => {
        v >= 128 ||
          (place(c, p, E, o * 0.6 + E),
          c.scale.set(H, H * 0.876, H),
          c.updateMatrix(),
          this.vapor.setMatrixAt(v, c.matrix),
          this.vapor.setColorAt(v++, new Color(U)));
      },
      b = (p, E, H = E) => {
        if (!(d >= 700)) {
          if ((place(c, p, 0.032), E > 0.39)) {
            const U = heightAt(p.x, p.z),
              O = step(p, 0.3, 0),
              Q = step(p, 0, 0.3);
            c.rotateZ(Math.atan((heightAt(O.x, O.z) - U) / 0.3));
            c.rotateX(-Math.atan((heightAt(Q.x, Q.z) - U) / 0.3));
          }
          c.scale.set(E, 1, H);
          c.updateMatrix();
          this.shadow.setMatrixAt(d++, c.matrix);
        }
      },
      g = (p, E, H, U, O = 1) => {
        u >= 880 ||
          (place(c, p, E),
          c.scale.set(H, H * O, H),
          c.updateMatrix(),
          this.dust.setMatrixAt(u, c.matrix),
          this.dust.setColorAt(u++, new Color(U)));
      },
      y = this.char;
    const riding = t.driving && t.vehicle.kind !== "rover";
    y.visible = !t.driving || riding;
    y.scale.setScalar(riding ? 1 : 1.18);
    place(y, r, 0.02);
    const S = t.aim || t.pull;
    this.pilot.equip(t.gear, !!t.aim, t.pull && !t.aim ? "gun" : t.weapon);
    this.pilot.pose(
      r,
      s,
      o,
      r.rot,
      S ? bearing(r, S) : null,
      true,
      r.water,
      !!S,
      riding,
    );
    y.updateMatrixWorld(true);
    this.mouth = this.pilot.muzzle.getWorldPosition(new Vector3());
    t.driving &&
      this.mouth.copy(onSurface(r.x, r.z, 1.87).applyMatrix4(a.matrixWorld));
    const $ = this.mouth.clone().project(this.cam);
    this.tip = {
      x: (($.x + 1) * this.w) / 2,
      y: ((1 - $.y) * this.h) / 2,
    };
    this.mouth.applyMatrix4(a.matrixWorld.clone().invert());
    t.driving || b(r, 0.591);
    this.base.visible = true;
    drapeRing(this.base, r, t.driving ? 1.54 : 0.74);
    this.base.material.color.set(
      r.inv > 0.5 ? 16737622 : r.water ? 10353407 : 16772498,
    );
    const R = (p, E) => {
      if (p === n?.moving) return;
      const H = distance(this.focus, p);
      if (H > Math.max(35, this.vw * 0.61 + 4) && !p.pull) return;
      const U = this.screen(p.x, p.z);
      if (
        (!p.pull &&
          (U.x < -5 * this.px ||
            U.x > this.w + 5 * this.px ||
            U.y > this.h + 8 * this.px ||
            (!U.visible && H > 34))) ||
        (E === 1 && H > 22 && !p.pull)
      )
        return;
      let O = this.props.get(p);
      const Q =
        E === 6
          ? heaps[p.type].model
          : p.boss && p.zone
            ? "guardian" + p.zone
            : p.kind;
      if (!O) {
        if (((O = model(Q)), a.add(O), this.props.set(p, O), Q === "rover"))
          for (let D of [-1, 1])
            for (let F = -1; F <= 1; F++) {
              const fe = model("wheel");
              fe.position.set(1.066 * D, 0.51, F * 1.217);
              O.add(fe);
            }
        if (Q === "bike" || Q === "trike") addRoadWheels(O, Q);
        if (Q === "hut")
          for (let D of [-1, 1]) {
            let F = flare("#ffae28");
            F.position.set(D * 1.13, 1.435, 1.526);
            F.scale.setScalar(0.97);
            O.add(F);
          }
      }
      i.add(p);
      const oe = Math.sin(p.x * 5 + p.z * 11 + o * 3.77);
      let je = p.y || 0,
        Z = p.rot || 0,
        ee = p.lean || 0,
        Le = (p.s || 1) * (modelScales[Q] || 1);
      if (E === 0) {
        if (
          (p.r && b(p, p.r * 1.49),
          Q === "car" && ((ee = -0.152), (je = -0.152)),
          [
            "rock",
            "tree",
            "palm",
            "shroom",
            "fir",
            "crag",
            "spire",
            "orchid",
            "thorn",
          ].includes(Q) && (je -= 0.083),
          Q === "wreck")
        ) {
          je = -0.79;
          for (let D = 0; D < 6; D++) {
            const F = (o * 0.294 + D / 6) % 1,
              fe = step(p, 2.51 + 1.37 * F, -1.76);
            k(
              fe,
              1.75 + F * 4.83,
              (0.22 + 0.57 * F) * Math.sin(Math.PI * F) ** 0.44,
              D % 2 ? 5260105 : 6510425,
            );
            D < 3 &&
              g(
                step(p, 2.59 + 0.144 * D, -1.66),
                1.74 + 0.23 * oe,
                0.164,
                16746046,
                1.79,
              );
          }
        }
        ["tree", "palm", "shroom", "worm", "fir"].includes(Q) &&
          (ee += oe * (Q === "tree" ? 0.013 : 0.033));
      }
      if (E === 1) {
        if (p.pull) {
          let D = clamp(p.pull.t / p.pull.duration, 0, 1),
            F = D * D * (2.4 - 1.4 * D);
          const fe = onSurface(p.x, p.z, je);
          O.position.lerpVectors(fe, this.mouth, F);
          const Pe = O.position.clone().normalize(),
            ne = Pe.clone().cross(this.mouth.clone().sub(fe)).normalize(),
            Me = Math.sin(Math.PI * D),
            Te = p.pull.phase + 7.82 * D;
          O.position
            .addScaledVector(Pe, (1.16 + 0.48 * Math.cos(Te)) * Me)
            .addScaledVector(ne, 0.62 * Me * Math.sin(Te));
          orient(O.quaternion, p, Z + D * 8);
          O.rotateZ(ee + D * 5.8);
          O.scale.setScalar(Le * (1 - 0.875 * F));
          return;
        }
        b(p, 0.424);
      }
      if (E === 6) {
        const D = p.remaining / p.count;
        Le *= 0.57 + 0.43 * Math.sqrt(D);
        b(p, 1.76 * Le);
        for (let F = 0; F < 4; F++) {
          const fe = (o * 0.544 + F * 0.25) % 1;
          let Pe = step(
            p,
            0.49 * Math.cos(F * 2.4) + fe * 0.28,
            0.44 * Math.sin(F * 2.4),
          );
          g(
            Pe,
            (0.82 + fe * 1.117) * Le,
            0.117 * Math.sin(Math.PI * fe),
            heaps[p.type].tint,
            1.73,
          );
        }
      }
      if (E === 2) {
        if ((b(p, p.r * 1.34), p.age < 0.56)) {
          const D = p.age / 0.56;
          Le *= 1 - (1 - D) ** 2 * Math.cos(8 * D);
        }
        if (p.kind === "hut") {
          for (let D of O.children)
            D.material.opacity = (1 - this.light) * 0.93;
          for (let D = 0; D < 4; D++) {
            const F = (o * 0.429 + D * 0.25) % 1;
            k(
              step(p, 1.57 + 0.69 * F, -0.72, Z),
              6.3 + F * 2.56,
              0.377 * Math.sin(Math.PI * F),
              16773070,
            );
          }
        }
        if (p.kind === "forge" && p.cool > 1)
          for (let D = 0; D < 6; D++) {
            const F = (o * 0.67 + D / 6) % 1;
            k(
              step(p, 0.61 * F, 0),
              3.1 + F * 2,
              0.37 * Math.sin(Math.PI * F),
              D % 2 ? 8025457 : 5131860,
            );
          }
        if (p.kind === "mint" && p.cool > 1) {
          let D = (o * 0.47) % 1;
          g(p, 3.12 + D * 0.837, 0.161 * Math.sin(D * Math.PI), 16764483);
        }
        if (p.flash > 0)
          for (let D of [-1, 1])
            g(step(p, D * 0.416, 2.147, Z), 2.24, 0.351, 16770935);
        for (let D = 1; D < p.level; D++)
          g(
            step(p, (D - 1.5) * 0.4, 0.11),
            O.geometry.boundingSphere.radius * Le * 1.65 + 0.171 * oe,
            0.094,
            16763701,
          );
      }
      if (E === 4) {
        const id = p.job === 1 ? t.teams[p.slot % 3] : null;
        if (id !== O.userData.weapon) {
          O.clear();
          if (id) {
            const weapon = model(id);
            weapon.position.set(0.41, 0.44, 0.31);
            weapon.scale.setScalar(0.45);
            O.add(weapon);
          }
          O.userData.weapon = id;
        }
        if (id) {
          const weapon = O.children[0],
            wind = p.recoil || 0;
          weapon.rotation.x = -wind;
          weapon.rotation.y =
            weapons[id].type === 0 ? Math.sin(wind * 15) * 1.12 : 0;
          weapon.position.z = 0.28 - wind * 0.46;
        }
      }
      if (
        (E === 3 &&
          (Q === "crab"
            ? ((ee = 0.09 * Math.sin(o * 15 + p.x)),
              (je += 0.092 * Math.abs(Math.sin(o * 9))))
            : ((je += 0.26 + oe * 0.112), (ee += oe * 0.052)),
          b(p, p.boss ? 1.97 : 1.079),
          p.hit > 0 && (Le *= 1 + p.hit),
          p.charge > 0 &&
            g(
              p,
              p.boss ? 3.67 : 1.93,
              0.249 + Math.sin(44 * o) * 0.051,
              16198200,
            )),
        E === 4 &&
          (b(p, 0.481),
          (Le *= 0.796),
          (ee = Math.sin(o * 14 + p.idx) * (p.walk ? 0.111 : 0.037)),
          (je += Math.abs(ee) * 1.308),
          p.load && g(p, 1.247, 0.139, 16753698)),
        E === 5 && p.junk && ((Z += 16 * o), (ee += 18 * o)),
        !!vehicleTypes[Q])
      ) {
        const D = t.driving ? Math.min(1, Math.hypot(r.vx, r.vz) / 10) : 0;
        je = t.driving ? -0.32 * r.water + 0.028 * Math.sin(25 * o) * D : 0;
        for (const F of O.children)
          F.rotation.x = (p.travel || 0) / (Q === "rover" ? 0.535 : 0.42);
        if (t.driving) {
          const F = O.userData.direction ?? Z;
          Z = O.userData.direction =
            F +
            Math.atan2(Math.sin(Z - F), Math.cos(Z - F)) *
              (1 - Math.exp(-s * 15));
          ee += 0.028 * D * Math.sin(13 * o);
        }
        if (this.light < 0.43)
          for (let F of [-1, 1])
            g(step(p, 0.659 * F, 1.947, Z), 1.036, 0.16, 16772526);
        b(p, Q === "bike" ? 0.81 : 1.7, 2.03);
      }
      place(O, p, je, Z);
      O.rotateZ(ee);
      O.scale.setScalar(Le);
      O.userData.original && (O.material = O.userData.original);
      const _e = n || r;
      if (
        (E === 0 || E === 2 || (vehicleTypes[Q] && !t.driving)) &&
        distance(p, _e) < 10
      ) {
        const D = this.screen(_e.x, _e.z),
          F = Math.abs(U.x - D.x) / this.px,
          fe = (U.y - D.y) / this.px;
        if (
          fe > 0 &&
          F <
            Math.max(
              p.r + 0.42,
              ["tree", "orchid", "fir", "palm"].includes(Q) ? 2.45 : 0.65,
            ) &&
          fe < O.geometry.boundingSphere.radius * Le * 1.33 + 0.88
        ) {
          if (!O.userData.glass) {
            O.userData.original = O.material;
            let Pe = (O.userData.glass = O.material.clone());
            Pe.transparent = true;
            Pe.opacity = 0.149;
            Pe.depthWrite = false;
          }
          O.material = O.userData.glass;
        }
      }
    };
    for (let p of t.decor) R(p, 0);
    for (let p of t.piles) p.empty || R(p, 6);
    for (let p of t.loot)
      (p.pull || Math.abs(p.z - this.focus.z) < 22) && R(p, 1);
    const visibleFences = new Set();
    const drawFence = (site) => {
      if (
        site === n?.moving ||
        distance(this.focus, site) > this.vw + site.r + 25
      )
        return;
      visibleFences.add(site);
      if (!this.fences.has(site)) {
        const ring = new Fence(site === n);
        this.fences.set(site, ring);
        a.add(ring);
      }
      this.fences.get(site).sync(site);
    };
    for (let p of t.buildings) p.kind === "wall" ? drawFence(p) : R(p, 2);
    if (n?.kind === "wall") drawFence(n);
    for (const [site, ring] of this.fences) {
      if (visibleFences.has(site)) continue;
      a.remove(ring);
      ring.dispose();
      this.fences.delete(site);
    }
    for (let p of t.enemies) R(p, 3);
    for (let p of t.crew) R(p, 4);
    for (let p of t.shots) R(p, 5);
    t.fridge && R(t.fridge, 0);
    t.vehicle && R(t.vehicle, 7);
    for (const [p, E] of this.props)
      if (!i.has(p)) {
        a.remove(E);
        E.userData.glass?.dispose();
        for (const H of E.children)
          H.isSprite && (H.material.map.dispose(), H.material.dispose());
        this.props.delete(p);
      }
    if (((this.sel.visible = !!t.marker && !n), this.sel.visible)) {
      const p = t.marker;
      drapeRing(this.sel, p, (p.r || 1) + 0.216 + 0.071 * Math.sin(o * 4));
    }
    if (
      ((this.dest.visible = !!t.dest),
      t.dest && drapeRing(this.dest, t.dest),
      (this.bound.visible = !!n),
      (this.area.visible = !!n?.radius),
      n)
    ) {
      if (this.ghost?.name !== n.kind) {
        this.ghost && (a.remove(this.ghost), this.ghost.material.dispose());
        const p = (this.ghost = model(n.kind));
        p.material = p.material.clone();
        p.material.transparent = true;
        p.material.opacity = 0.856;
        p.castShadow = false;
        p.name = n.kind;
        a.add(p);
      }
      this.ghost.visible = n.kind !== "wall";
      place(this.ghost, n, 0.068, n.rot);
      this.ghost.scale.setScalar(modelScales[n.kind] || 1);
      this.ghost.material.color.set(n.ok ? 12845020 : 16731481);
      this.bound.material.color.set(n.ok ? 5308309 : 15671884);
      drapeRing(this.bound, n, n.r + 0.095);
      n.radius && drapeRing(this.area, n, n.radius);
    } else this.ghost && (this.ghost.visible = false);
    for (let p of this.fx) {
      Object.assign(p, step(p, p.vx * s, p.vz * s));
      p.y += p.vy * s;
      p.vy -= 13 * s;
      p.t -= s;
      p.y < 0.05 && ((p.y = 0.05), (p.vy = Math.abs(p.vy) * 0.35));
      g(p, p.y, p.size * clamp(p.t * 3, 0, 1), p.color);
    }
    this.fx = this.fx.filter((p) => p.t > 0);
    this.vapor.count = v;
    this.vapor.instanceMatrix.needsUpdate = true;
    v && (this.vapor.instanceColor.needsUpdate = true);
    this.dust.count = u;
    this.dust.instanceMatrix.needsUpdate = true;
    u && (this.dust.instanceColor.needsUpdate = true);
    this.shadow.count = d;
    this.shadow.instanceMatrix.needsUpdate = true;
    this.r.render(this.scene, this.cam);
  }
}
export { WorldView };
