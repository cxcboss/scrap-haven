import { dressBuilding } from "./battlements.js";
import { waystones, flowers } from "./routes.js";
import { Fence } from "./fences.js";
import { heaps, sceneryShape } from "./world.js";
import { weapons, vehicleTypes } from "./equipment.js";

import {
  WebGLRenderer,
  Vector3,
  Color,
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
function oi(e) {
  e.add(new HemisphereLight(16774399, 14004187, 1.536));
  const t = new DirectionalLight(16772553, 2.332);
  t.castShadow = true;
  t.shadow.mapSize.set(768, 768);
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
  constructor(t, game) {
    this.canvas = t;
    this.r = new WebGLRenderer({
      canvas: t,
      antialias: false,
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
    this.showGroundCover = plantGround(this.globe);
    // All tribal infantry use the same boots. Batch the animated legs in
    // globe-local space, so each extra soldier costs just one body mesh.
    const boot = model("tribeLeg");
    this.feet = new InstancedMesh(boot.geometry, boot.material, 256);
    this.feet.frustumCulled = false;
    this.globe.add(this.feet);
    this.footPose = new Object3D();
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
    this.resolution = 1;
    this.resize();
  }
  resize() {
    this.w = innerWidth;
    this.h = innerHeight;
    this.r.setPixelRatio(
      this.resolution *
        Math.min(2, devicePixelRatio, 1780 / Math.max(this.w, this.h)),
    );
    this.r.setSize(this.w, this.h);
  }
  frame(t, s, n) {
    const r = t.player,
      o = this.transit?.focus || n?.focus || r,
      a = this.cam,
      i = this.scene,
      c = (this.inside = !!t.inside);
    this.ground.userData.tide.value = this.time;
    this.house.visible = c;
    this.globe.visible = !c;
    const d = (this.env = climate(t)),
      u = n
        ? 1.26
        : t.driving
          ? 1.23
          : t.combat
            ? 1.13
            : t.pulls.length
              ? 0.942
              : 1;
    this.zoom +=
      (u + (r.boost > 0 ? 0.13 : 0) - this.zoom) *
      (this.ready ? 1 - Math.exp(-s * 4.9) : 1);
    const v = this.w / this.h,
      k = (this.vh = c
        ? Math.max(12, 10.84 / v)
        : Math.min(38, Math.max(18.3, 16.48 / v)) * this.zoom);
    this.vw = k * v;
    this.px = this.h / k;
    this.tilt = c ? 0.824 : clamp(0.672 + (k - 18.3) * 0.014, 0.65, 1.03);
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
    this.take?.camera(this);
    a.updateProjectionMatrix();
    a.updateMatrixWorld();
    this.focus = o;
    orient(this.globe.quaternion, o, o.heading ?? r.heading).invert();
    const elevation = heightAt(o.x, o.z);
    this.elevation =
      n ||
      c ||
      this.take ||
      this.transit ||
      this.elevation == null ||
      Math.abs(elevation - this.elevation) > 1.85
        ? elevation
        : this.elevation +
          (elevation - this.elevation) * (1 - Math.exp(-s * 13));
    this.globe.position.y = -planetRadius - this.elevation;
    this.globe.updateMatrix();
    this.globe.matrixWorld.copy(this.globe.matrix);
    if (!c) {
      this.ground.selectTiles(this.globe, a, o, !!this.take);
      this.showGroundCover(a, o);
    }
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
    if (t === "rocket" || t === "lander") {
      const bounds = r.geometry.boundingSphere;
      const scale = 2.35 / bounds.radius;
      r.scale.setScalar(scale);
      r.position.copy(bounds.center).multiplyScalar(-scale);
      r.position.y += 1.65;
    }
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
    let feet = 0,
      d = 0,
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
    const hand = this.take || this.transit ? null : r.hand;
    const busy = !!(t.aim || t.pull || r.recoil);
    this.pilot.equip(t.gear, !!t.aim, hand?.item || null);
    this.pilot.pose(
      r,
      s,
      o,
      r.rot,
      hand?.angle ?? null,
      !!hand?.item,
      r.water,
      busy,
      riding,
    );
    y.updateMatrixWorld(true);
    this.mouth = this.pilot.muzzle.getWorldPosition(new Vector3());
    (t.driving || hand?.item !== "vacuum") &&
      this.mouth.copy(onSurface(r.x, r.z, 1.87).applyMatrix4(a.matrixWorld));
    const $ = this.mouth.clone().project(this.cam);
    this.tip = {
      x: (($.x + 1) * this.w) / 2,
      y: ((1 - $.y) * this.h) / 2,
    };
    this.mouth.applyMatrix4(a.matrixWorld.clone().invert());
    t.driving || (this.take && this.take.elapsed < 5.1) || b(r, 0.591);
    this.base.visible = true;
    drapeRing(this.base, r, t.driving ? 1.54 : 0.74);
    this.base.material.color.set(
      r.inv > 0.5 ? 16737622 : r.water ? 10353407 : 16772498,
    );
    // Fade cover between the camera and a threat. Reuse each projected
    // position for all props, including during large defensive waves.
    const focus = n || r,
      sights = [this.screen(focus.x, focus.z)];
    if (!n && !this.take && !this.transit) {
      for (const u of t.enemies) {
        if (!u.hp || distance(u, r) > 13) continue;
        if (
          u.link ||
          u.charge > 0 ||
          u.rush > 0 ||
          u === t.aim ||
          u.boss ||
          (u.id === t.focusId && t.markTime > t.time)
        )
          sights.push(this.screen(u.x, u.z));
      }
    }
    const R = (p, E) => {
      if (p === n?.moving) return;
      const H = distance(this.focus, p);
      if (H > (this.take ? 65 : Math.max(35, this.vw * 0.61 + 4)) && !p.pull)
        return;
      const U = this.screen(p.x, p.z);
      if (
        (!p.pull &&
          (U.x < -5 * this.px ||
            U.x > this.w + 5 * this.px ||
            U.y > this.h + 5 * this.px ||
            (!this.take && U.y < -2 * this.px) ||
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
        if (
          ((O = model(
            E === 3
              ? Q + "Body" + (p.id % 3)
              : Q === "wreck"
                ? "lander"
                : Q === "fridge"
                  ? "capsule"
                  : E === 0
                    ? sceneryShape(p, t.styleSeed)
                    : p.shape || Q,
          )),
          a.add(O),
          this.props.set(p, O),
          Q === "rover")
        )
          for (let D of [-1, 1])
            for (let F = -1; F <= 1; F++) {
              const fe = model("wheel");
              fe.position.set(1.066 * D, 0.51, F * 1.217);
              O.add(fe);
            }
        if (Q === "bike" || Q === "trike") addRoadWheels(O, Q);
        if (Q === "blackBox") {
          const light = flare("#58faff");
          light.position.y = 1.287;
          light.scale.setScalar(2.03);
          O.add(light);
        }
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
          je = -0.41;
          ee = -0.33;
          Z = -1.952;
          Le = 1.08;
          for (let D = 0; D < 6; D++) {
            if (this.take && !this.take.end && this.take.elapsed < 3.5)
              continue;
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
      if (Q === "landing") {
        je = 0.018;
        for (let i = 0; i < 6; i++) {
          const ph = (0.52 * o + i / 6) % 1;
          g(
            offset(p, 0.91, ph * 6.28),
            0.165 + 0.69 * ph,
            0.056 * Math.sin(Math.PI * ph),
            0x86fff8,
            2.2,
          );
        }
      }
      if (Q === "waystone" || Q === "tideLotus") {
        const flower = Q === "tideLotus";
        je = flower ? 0.071 + 0.06 * oe : 0.051;
        Z += flower ? 0.174 * o : 0;
        b(p, 0.75);
        for (let j = 0; j < 5; j++) {
          const q = (0.352 * o + j / 5) % 1;
          g(
            offset(p, 0.304 + 0.315 * q, 2.4 * j + o),
            q * 1.6 + (flower ? 0.306 : 1.19),
            0.103 * Math.sin(Math.PI * q),
            flower ? 0xa1fffe : 0xffcc49,
            2.5,
          );
        }
      }
      if (Q === "blackBox") {
        je = 0.115 + 0.094 * oe;
        Z = o * 0.76;
        O.children[0].material.opacity = 0.32 + 0.12 * oe;
        for (let j = 0; j < 8; j++) {
          const phase = (j / 8 + o * 0.58) % 1;
          g(
            offset(p, 0.48 + 0.48 * phase, 2.401 * j + o),
            phase * 2.67,
            0.079 * Math.sin(Math.PI * phase),
            0x7affff,
          );
        }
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
        O.castShadow = false;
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
        dressBuilding(O, p, t, model);
        if ((b(p, p.r * 1.34), p.age < 0.56)) {
          const D = p.age / 0.56;
          Le *= 1 - (1 - D) ** 2 * Math.cos(8 * D);
        }
        if (p.kind === "hut") {
          for (let D of O.children)
            if (D.isSprite) D.material.opacity = (1 - this.light) * 0.93;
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
      if (E === 3) {
        const stride = Math.sin(
          o * (Q === "bulwark" ? 8.2 : Q === "lancer" ? 13.2 : 10.6) + p.id,
        );
        const motion = (O.userData.pace =
          (O.userData.pace || 0) +
          ((p.walking ? 1 : 0) - (O.userData.pace || 0)) * Math.min(1, 14 * s));
        const stepAngle = motion * stride * (p.rush > 0 ? 0.91 : 0.66);
        O.userData.stepAngle = stepAngle;
        const wind = p.charge > 0 ? 1 - p.charge / p.windup : 0;
        if (Q !== "mortar") {
          ee += stepAngle * 0.095;
          je += 0.051 * motion * Math.abs(stride) - 0.104 * wind;
          Z +=
            stepAngle * 0.081 +
            (Q === "crab" || Q === "bot"
              ? 0.48 * wind - (p.release || 0) * 1.39
              : 0);
        }
        b(p, p.boss ? 1.85 : 1.02);
        if (p.hit > 0) Le *= 1 + 0.61 * p.hit;
      }
      if (
        (E === 4 &&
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
      if (E === 3) {
        O.rotateX(
          p.stun > 0
            ? -0.312
            : p.charge > 0
              ? -0.126
              : p.rush > 0
                ? 0.24
                : (p.release || 0) * 0.97 - (p.hit || 0) * 0.83,
        );
        if (p.hit > 0.073) {
          // Use a brief self-lit finish on the struck unit only.
          if (!O.userData.flash) {
            O.userData.paint = O.material;
            O.userData.flash = O.material.clone();
          }
          O.material = O.userData.flash;
          O.material.emissive.setHex(p.heavy ? 0xffedb6 : 0xff6656);
          O.material.emissiveIntensity = (p.hit - 0.073) * 9.8;
        } else O.material = O.userData.paint || O.material;
      }
      O.scale.setScalar(Le);
      if (E === 0 && p.stretch) O.scale.y *= p.stretch;
      if (E === 3 && Q !== "mortar") {
        O.updateMatrix();
        const foot = this.footPose;
        for (let side = -1; side <= 1; side += 2) {
          foot.position.set(0.163 * side, 0.56, 0);
          foot.rotation.x = side * O.userData.stepAngle;
          foot.updateMatrix();
          foot.matrix.premultiply(O.matrix);
          this.feet.setMatrixAt(feet++, foot.matrix);
        }
      }
      O.userData.original && (O.material = O.userData.original);
      if (
        (E === 0 || E === 2 || (vehicleTypes[Q] && !t.driving)) &&
        H < (sights.length > 1 ? 21 : 10)
      ) {
        const tall = [
          "tree",
          "orchid",
          "fir",
          "palm",
          "car",
          "ship",
          "arch",
          "lodge",
          "idol",
          "pine",
          "amberTree",
          "mossArch",
          "wreck",
        ].includes(Q);
        const width = Math.max((p.r || 0) + 0.42, tall ? 2.45 : 0.65);
        const height = O.geometry.boundingSphere.radius * Le * 1.33 + 0.88;
        const covered = sights.findIndex((q, index) => {
          if (index > 0 && !tall && height < 2.3) return false;
          const front = (U.y - q.y) / this.px;
          return (
            front > (index ? -0.26 : 0) &&
            front < height &&
            Math.abs(U.x - q.x) < this.px * width
          );
        });
        if (covered !== -1) {
          if (!O.userData.glass) {
            O.userData.original = O.material;
            let Pe = (O.userData.glass = O.material.clone());
            Pe.transparent = true;
            Pe.opacity = 0.149;
            Pe.depthWrite = false;
          }
          O.material = O.userData.glass;
          O.material.opacity = covered ? 0.17 : 0.14;
        }
      }
      if (E === 2)
        for (const part of O.children)
          if (part.userData.addition) part.material = O.material;
    };
    for (const u of waystones)
      if (!(t.paths[u.wood] & (1 << (u.id % 3)))) R(u, 8);
    for (const u of flowers) if (!(t.tides[u.id] > t.time)) R(u, 8);
    for (const chest of t.caches) if (!chest.taken) R(chest, 8);
    const range = this.take ? 60 : Math.max(28, this.vw * 0.61 + 5);
    for (const item of t.nearDecor(this.focus, range)) R(item, 0);
    for (const pile of t.nearPiles(this.focus, range)) {
      if (pile.empty) continue;
      R(pile, 6);
      if (distance(pile, this.focus) < 7.1)
        for (const item of t.parts(pile)) if (!item.pull) R(item, 1);
    }
    for (const item of t.pulls) R(item, 1);
    if (!this.take && t.home()) R(t.gate(), 8);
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
        E.userData.flash?.dispose();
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
    if (this.fx.length > 400) this.fx.splice(0, this.fx.length - 400);
    for (let p of this.fx) {
      Object.assign(p, step(p, p.vx * s, p.vz * s));
      p.y += p.vy * s;
      p.vy -= 13 * s;
      p.t -= s;
      p.y < 0.05 && ((p.y = 0.05), (p.vy = Math.abs(p.vy) * 0.35));
      g(p, p.y, p.size * clamp(p.t * 3, 0, 1), p.color);
    }
    this.fx = this.fx.filter((p) => p.t > 0);
    this.feet.count = feet;
    this.feet.visible = feet > 0;
    if (feet) this.feet.instanceMatrix.needsUpdate = true;
    this.vapor.count = v;
    this.vapor.instanceMatrix.needsUpdate = true;
    v && (this.vapor.instanceColor.needsUpdate = true);
    this.dust.count = u;
    this.dust.instanceMatrix.needsUpdate = true;
    u && (this.dust.instanceColor.needsUpdate = true);
    this.shadow.count = d;
    this.shadow.instanceMatrix.needsUpdate = true;
    this.take?.stage(this);
    this.transit?.stage(this);
    this.r.render(this.scene, this.cam);
  }
}
export { WorldView };
