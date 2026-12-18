import {
  Group,
  Vector3,
  TorusGeometry,
  Mesh,
  MeshBasicMaterial,
  ShaderMaterial,
  SphereGeometry,
  PointLight,
  CanvasTexture,
  SRGBColorSpace,
  InstancedMesh,
  Object3D,
  Color,
} from "./engine.js";
import { model } from "./models.js";
import { onSurface, heightAt, place } from "./terrain.js";
import { clamp, rng, planetRadius } from "./planet.js";
import { smooth } from "./landscape.js";

function sky() {
  const image = document.createElement("canvas");
  image.width = 1536;
  image.height = 960;
  const c = image.getContext("2d"),
    rand = rng(81);
  const g = c.createLinearGradient(0, 0, 0, 960);
  for (const [y, tint] of [
    [0, "#122753"],
    [0.31, "#245ea1"],
    [0.62, "#6cd0db"],
    [0.83, "#ffdfa6"],
    [1, "#ec936a"],
  ])
    g.addColorStop(y, tint);
  c.fillStyle = g;
  c.fillRect(0, 0, 1536, 960);
  for (let i = 0; i < 550; i++) {
    const x = rand() * 1536,
      y = rand() * 600,
      r = rand() ** 5 * 2 + 0.6;
    c.globalAlpha = rand() * (1 - y / 670);
    c.fillStyle = "#fffbea";
    c.fillRect(x, y, r, r);
    if (i % 27 === 0) {
      c.fillRect(x - r * 2, y, r * 5, 0.8);
      c.fillRect(x, y - r * 2, 0.8, r * 5);
    }
  }
  c.globalAlpha = 1;
  const tex = new CanvasTexture(image);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}
function orb(parent, tint, x, y, z, size) {
  const sphere = new Mesh(
    new SphereGeometry(1, 32, 22),
    new MeshBasicMaterial({ color: tint, fog: false }),
  );
  parent.add(sphere);
  sphere.position.set(x, y, z);
  sphere.scale.setScalar(size);
  return sphere;
}
// A tilted gas giant. Bands rotate across the curved surface as the ship descends.
function gasGiant() {
  return new Mesh(
    new SphereGeometry(1, 64, 36),
    new ShaderMaterial({
      vertexShader: `
      varying vec3 local, eye;
      void main(){
        local=position;
        eye=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec3 local, eye;
      void main(){
        vec3 n=normalize(eye);
        float y=local.y+.024*sin(9.*local.x+6.*local.z+sin(local.y*22.))+.008*cos(local.z*27.);
        float band=.55+.21*sin(y*17.)+.14*sin(y*31.)+.06*cos(y*96.);
        vec3 c=mix(vec3(.81,.116,.09),vec3(1.,.68,.22),band);
        c+=vec3(.32,.27,.21)*smoothstep(.78,.97,sin(y*24.+1.1));
        float sun=dot(n,normalize(vec3(.91,.72,.25)));
        c=mix(vec3(.20,.073,.18),c,smoothstep(-.74,.12,sun))*(.81+.2*sun);
        c+=vec3(.41,.36,.16)*pow(1.-max(n.z,0.),2.);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
}
function exhaust(ship) {
  const flames = [];
  for (const h of [-1, 1]) {
    const jet = orb(ship, 0x48eaff, h * 1.289, 1.12, -2, 0.36);
    const core = orb(ship, 0xfffae2, h * 1.289, 1.12, -2, 0.24);
    flames.push(jet, core);
  }
  return flames;
}
const tween = (a, b, f) => a + (b - a) * f;
const at = (t, start, end) => smooth((t - start) / (end - start));
export class Cinematic {
  constructor(view, sound, tr, finish, game) {
    this.view = view;
    this.sound = sound;
    this.tr = tr;
    this.finish = finish;
    this.game = game;
    this.node = document.createElement("div");
    this.node.id = "movie";
    this.node.hidden = true;
    document.body.append(this.node);
    this.node.innerHTML =
      '<button id="skip">' +
      tr("跳过", "Skip") +
      '  ❯❯</button><div class="radio-line"></div>';
    this.node.addEventListener("pointerdown", (ev) => {
      this.sound.start();
      if (ev.target.closest("button")) this.stop();
    });
  }
  init() {
    const group = (this.group = new Group());
    this.ship = model("lander");
    this.flames = exhaust(this.ship);
    this.ship.scale.setScalar(1.08);
    this.rocket = model("rocket");
    this.flare = new PointLight(0xff923e, 0, 12, 1.32);
    group.add(this.ship, this.flare, this.rocket);
    this.atmosphere = sky();
    this.particles = new InstancedMesh(
      new SphereGeometry(1, 7, 5),
      new MeshBasicMaterial({ fog: false }),
      220,
    );
    this.particles.frustumCulled = false;
    this.axis = new Object3D();
    group.add(this.particles);
    const random = rng(281);
    this.bits = Array.from({ length: 170 }, (_, i) => ({
      a: random() * 6.28,
      s: random(),
      u: random(),
      v: random(),
      i,
    }));
    this.planet = new Group();
    this.giant = gasGiant();
    this.planet.add(this.giant);
    orb(this.planet, 0xffecae, 1.57, 0.633, -1, 0.127);
    for (const [d, r] of [
      [1.23, 0.011],
      [1.31, 0.048],
      [1.42, 0.016],
    ]) {
      const ring = new Mesh(
        new TorusGeometry(d, r, 8, 92),
        new MeshBasicMaterial({
          color: 0xffdf9f,
          fog: false,
          transparent: true,
          opacity: r < 0.02 ? 0.62 : 0.88,
        }),
      );
      ring.rotation.x = 1.27;
      this.planet.add(ring);
    }
    this.planet.rotation.z = -0.37;
    group.add(this.planet);
  }
  start(end = false) {
    if (!this.group) this.init();
    this.end = end;
    this.active = true;
    this.elapsed = 0;
    this.node.hidden = false;
    this.node.querySelector("button").textContent =
      this.tr("跳过", "Skip") + "  ❯❯";
    this.view.scene.add(this.group);
    this.view.take = this;
    this.ship.visible = !end;
    this.rocket.visible = end;
    this.view.ready = false;
    this.wreck = this.game.decor.find((o) => o.kind === "wreck");
    // Replays run at the landing site even when requested far from home.
    const player = this.game.player;
    this.origin = end
      ? this.game.buildings.find((b) => b.kind === "shuttle") || player
      : { x: 0, z: 0 };
    this.sceneGame = {
      ...this.game,
      inside: null,
      player: {
        ...player,
        x: this.origin.x,
        z: this.origin.z,
        vx: 0,
        vz: 0,
        rot: -0.29,
        heading: 0,
        water: 0,
        boost: 0,
      },
      pulls: [],
      shots: [],
      enemies: [],
      crew: [],
      aim: null,
      pull: null,
      marker: null,
      driving: false,
      vehicle: null,
      dest: null,
      combat: false,
      time: end ? 235 : 0,
      buildings: end
        ? this.game.buildings.filter((b) => b !== this.origin)
        : [],
      fridge: null,
    };
    const world = (p) =>
      onSurface(p.x, p.z, -0.41).add(
        new Vector3(0, -planetRadius - heightAt(0, 0), 0),
      );
    this.ground = world(this.wreck);
    const pose = new Object3D();
    place(pose, this.wreck, -0.41, -1.952);
    pose.rotateZ(-0.33);
    this.landed = pose.quaternion.clone();
    this.sound.play(end ? "pulse" : "motor", -6);
    this.draw(0);
  }
  next() {
    this.stop();
  }
  stop() {
    if (!this.active) return;
    this.active = false;
    this.node.hidden = true;
    this.view.scene.remove(this.group);
    this.view.take = null;
    this.view.elevation = null;
    this.view.ready = false;
    this.view.char.visible = this.view.base.visible = true;
    const wreck = this.view.props.get(this.wreck);
    if (wreck) wreck.visible = true;
    this.finish();
  }
  path(t) {
    const u = clamp(t / 3.5, 0, 1),
      drop = 1 - u;
    return new Vector3(
      this.ground.x + 31 * drop,
      this.ground.y + 14.6 * (1 - u * u),
      this.ground.z + 5.8 * drop - 3.1 * Math.sin(u * Math.PI),
    );
  }
  camera(v) {
    const t = this.elapsed,
      aspect = v.w / v.h;
    const hero = new Vector3(0, 0.94, 0);
    const aim = this.path(t);
    aim.y += 1.12;
    aim.x -= 1.03;
    aim
      .lerp(hero, at(t, 3.6, 5.75))
      .lerp(new Vector3(0, 0, -1.03), at(t, 6.02, 7.73));
    let tilt = 0.188 + 0.32 * at(t, 1.52, 3.85) - 0.097 * at(t, 4.1, 5.92);
    tilt = tween(tilt, v.tilt, at(t, 6.02, 7.73));
    let height =
      (7.96 + 6.31 * at(t, 0.8, 3.66) - 7.19 * at(t, 3.81, 5.79)) /
      Math.min(1, aspect);
    height = tween(height, v.vh, at(t, 6.02, 7.73));
    let swing = -0.38 + 0.48 * at(t, 0.63, 3.47) - 0.1 * at(t, 4.71, 6.39);
    const shake = this.sound.opts.shake
      ? Math.pow(1 - at(t, 3.5, 4.13), 2) * at(t, 3.44, 3.5)
      : 0;
    aim.x += 0.19 * shake * Math.sin(79 * t);
    aim.y += 0.18 * shake * Math.sin(105 * t);
    if (this.end) {
      height = tween(14 / Math.min(1, aspect), 24, at(t, 1, 6));
      tilt = 0.41 - 0.27 * at(t, 0, 5);
      aim.set(0, 2.42 + this.lift * 0.91, 0);
      swing = 0.21 * Math.cos(t);
    }
    const c = v.cam;
    c.left = (-height * aspect) / 2;
    c.right = -c.left;
    c.top = height / 2;
    c.bottom = -c.top;
    c.position
      .set(
        Math.sin(swing) * 72 * Math.cos(tilt),
        72 * Math.sin(tilt),
        Math.cos(swing) * 72 * Math.cos(tilt),
      )
      .add(aim);
    c.lookAt(aim);
    if (!this.end)
      c.rotateZ(0.078 * (1 - at(t, 2.8, 4.48)) * Math.sin(1.8 * t));
    this.skyPos = new Vector3(
      -height * aspect * 0.31 + Math.min(t, 2) * 0.72,
      height * 0.239,
      -12,
    )
      .applyQuaternion(c.quaternion)
      .add(aim);
  }
  stage(v) {
    const t = this.elapsed;
    const pos = this.path(t);
    const intro = !this.end;
    this.planet.visible = intro ? t < 2.31 : t > 3.6;
    if (this.planet.visible) {
      this.planet.position.copy(this.skyPos);
      this.giant.rotation.y = t * 0.12;
      this.planet.scale.setScalar(
        intro ? 1.18 * (1 - at(t, 1.48, 2.31)) : 2.6 * at(t, 3.6, 5.82),
      );
    }
    if (intro ? t < 3.87 : t > 2.45) v.scene.background = this.atmosphere;
    const flash = intro ? at(t, 3.42, 3.51) - at(t, 3.51, 3.81) : 0;
    this.node.style.setProperty("--flash", flash * 0.61);
    if ((intro && t < 4) || !intro)
      for (const light of v.suns) light.visible = false;
    v.sel.visible = v.base.visible = v.dest.visible = false;
    const crash = v.props.get(this.wreck);
    if (crash) crash.visible = this.end || t >= 3.5;
    this.ship.visible = intro && t < 3.5;
    this.ship.position.copy(pos);
    this.ship.rotation.set(
      0.072 + t * 0.099,
      -1.71 - 0.18 * Math.sin(t),
      -0.28 + 0.43 * Math.sin(3.9 * t),
      "YXZ",
    );
    this.ship.quaternion.slerp(this.landed, at(t, 2.91, 3.5));
    this.flames.forEach((f, i) => {
      const len =
        (1.28 + 0.26 * Math.sin(t * 51 + i)) *
        (i % 2 ? 0.57 : 1) *
        (i > 1 ? 1 - 0.88 * at(t, 0.7, 2) : 1);
      f.position.z = -2.01 - len * (i % 2 ? 0.89 : 0.62);
      f.scale.x = f.scale.y = i % 2 ? 0.204 : 0.309;
      f.material.transparent = true;
      f.material.opacity = i % 2 ? 0.98 : 0.73;
      f.scale.z = len;
      if (i < 2) f.material.color.setHex(i ? 0xff9d38 : 0x53edff);
    });
    v.char.visible = intro && t > 3.39;
    if (v.char.visible) {
      const flight = 1 - at(t, 3.38, 5.43);
      const kick = at(t, 3.36, 3.84) * (1 - at(t, 5.36, 5.84));
      const crouch = at(t, 5.31, 5.46) - at(t, 5.46, 5.96);
      for (let i = 0; i < 2; i++) {
        const limb = v.pilot.legs[i];
        limb.hip.rotation.x -= kick * (i ? 0.31 : 1.08) + crouch * 0.94;
        limb.knee.rotation.x += kick * (i ? 1.24 : 0.89) + crouch * 1.56;
        limb.ankle.rotation.x -= crouch * 0.62;
        v.pilot.arms[i].shoulder.rotation.z += (i ? 1 : -1) * kick * 0.83;
      }
      v.pilot.hips.position.y -= crouch * 0.206;
      v.pilot.ponytail.rotation.x += kick * 0.82;
      v.char.position.x -= 6.74 * flight;
      v.char.position.z -= 8.72 * flight;
      v.char.position.y += Math.max(0, 4.46 * (1 - ((t - 4.14) / 1.29) ** 2));
      v.pilot.chest.rotation.x +=
        0.22 * flight + 0.51 * (at(t, 5.37, 5.48) - at(t, 5.52, 5.91));
      v.pilot.root.rotation.y += 0.839 * flight;
      if (t >= 7.5) v.base.visible = true;
    }
    this.rocket.position.y = this.lift;
    this.flare.position.copy(intro ? pos : new Vector3(0, this.lift, 0));
    this.flare.position.y += 1.37;
    this.flare.intensity = intro
      ? 10 + at(t, 3.38, 3.51) * 53 * (1 - at(t, 3.5, 4.27))
      : 59;
    let count = 0;
    const particle = (p, size, color, stretch = 1) => {
      this.axis.position.copy(p);
      this.axis.scale.set(size * stretch, size, size);
      this.axis.updateMatrix();
      this.particles.setMatrixAt(count, this.axis.matrix);
      this.particles.setColorAt(count++, new Color(color));
    };
    for (const b of this.bits) {
      const a = b.a,
        d = t - 3.48;
      if (this.end) {
        let u = (b.u + t * 1.46) % 1;
        particle(
          new Vector3(
            Math.cos(a) * u * 2,
            this.lift - u * 6,
            Math.sin(a) * u * 2,
          ),
          (0.22 + b.s * 0.42) * (1 - u),
          u < 0.42 ? 0xfffde5 : 0xff9131,
        );
      } else if (b.i < 81 && t < 4.41) {
        const phase = (b.u + t * 1.14) % 1;
        if (t < phase * 0.95 || t - phase * 0.95 > 3.48) continue;
        const tail = this.path(t - phase * 0.95);
        tail.x += 2;
        tail.y += 1.1 + Math.sin(a) * (0.14 + phase * 1.74);
        tail.z += 1.16 + Math.cos(a) * phase * 1.34;
        particle(
          tail,
          (0.059 + b.s * 0.305) * (1 - phase * 0.72),
          phase < 0.23
            ? 0xffda59
            : phase < 0.41
              ? 0xff763b
              : phase < 0.69
                ? 0x705161
                : 0xffcc9a,
          1.35,
        );
      } else if (d > 0 && d < 1.67) {
        const r = (3 + 4 * b.s) * Math.min(1, d);
        const y = (4 + b.u * 8) * d - 8.4 * d * d;
        particle(
          this.ground
            .clone()
            .add(new Vector3(r * Math.sin(a), Math.max(0, y), r * Math.cos(a))),
          (0.122 + 0.47 * b.v) * (1 - at(d, 0.62, 1.66)),
          b.u > 0.77 ? 0xffcc51 : b.v > 0.43 ? 0xf6c287 : 0xab6c48,
        );
      } else if (t < 3.22) {
        const s = (b.v + t * 0.84) % 1;
        if (b.i % 2 === 0)
          particle(
            pos
              .clone()
              .add(new Vector3((s - 0.5) * 32, 14 * (b.u - 0.5), b.s * 9)),
            0.004 + b.s * 0.007,
            0xffefd7,
            47,
          );
      }
    }
    this.particles.count = count;
    this.particles.instanceMatrix.needsUpdate = true;
    if (count) this.particles.instanceColor.needsUpdate = true;
  }
  draw(dt) {
    this.elapsed += dt;
    const t = this.elapsed;
    if (t > (this.end ? 6.18 : 7.79)) return this.stop();
    if (!this.end && t >= 3.5 && t - dt < 3.5) this.sound.play("crash", -1);
    if (!this.end && t >= 5.42 && t - dt < 5.42) this.sound.play("gravel", -5);
    this.lift = 1.05 * Math.max(0, t - 1.04) ** 2;
    this.view.draw(this.sceneGame, dt);
    const line = this.end
      ? this.tr(
          "地球收到了。阿岚，欢迎回家。",
          "Earth here. Welcome home, Lan.",
        )
      : t < 3.35
        ? this.tr(
            "右引擎失火！准备迫降。",
            "Starboard engine on fire! Brace for impact.",
          )
        : t < 4.52
          ? ""
          : this.tr(
              "同伴还在轨道上。得先收废铁，搭个营地接应他们。",
              "The crew is still in orbit. I need scrap for a beacon.",
            );
    this.node.querySelector(".radio-line").textContent = line;
    this.node.style.setProperty(
      "--cinema",
      this.end ? 1 : 1 - at(t, 6.77, 7.77),
    );
  }
}
