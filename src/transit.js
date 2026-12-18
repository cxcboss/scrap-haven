import {
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Scene,
  OrthographicCamera,
  Vector3,
  Color,
} from "./engine.js";
import {
  bearing,
  clamp,
  offset,
  distance,
  rng,
  planetRadius,
} from "./planet.js";
import { orient } from "./terrain.js";
import { planetPoint, smooth } from "./landscape.js";

const tau = Math.PI * 2;
const point = (a, b, u) => a + (b - a) * u;
const phase = (u, a, b) => smooth((u - a) / (b - a));
const arc = (ctx, x, y, r, color, width = 1, ratio = 1, angle = 0) => {
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * ratio, angle, 0, tau);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
};
const dot = (c, x, y, r, color) => {
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fillStyle = color;
  c.fill();
};
const spark = (c, x, y, s, color) => {
  c.beginPath();
  c.moveTo(x - s, y);
  c.lineTo(x, y);
  c.lineTo(x + s, y);
  c.moveTo(x, y - s * 0.62);
  c.lineTo(x, y + s * 0.62);
  c.lineWidth = 1.75;
  c.strokeStyle = color;
  c.stroke();
};
function orbitalMap(map) {
  const scene = new Scene(),
    camera = new OrthographicCamera(-1, 1, 1, -1, 0.01, 12);
  camera.position.set(0, 4, 0);
  camera.up.set(0, 0, -1);
  camera.lookAt(0, 0, 0);
  const geo = new PlaneGeometry(1, 1, 144, 72),
    pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const lon = pos.getX(i) * tau,
      lat = -pos.getY(i) * Math.PI;
    pos.setXYZ(
      i,
      Math.sin(lon) * Math.cos(lat),
      Math.cos(lon) * Math.cos(lat),
      Math.sin(lat),
    );
  }
  const globe = new Mesh(
    geo,
    new ShaderMaterial({
      uniforms: { land: { value: map } },
      vertexShader: `varying vec3 N;varying vec2 coords;
     void main(){coords=uv;N=normalMatrix*position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform sampler2D land; varying vec3 N;varying vec2 coords;
     void main(){
      vec3 n=normalize(N);
      float s=.41+.42*dot(n,normalize(vec3(-.5,.9,.35)));
      vec3 col=texture2D(land,coords).rgb*(.42+s)*vec3(.72,.94,1.08);
      vec2 net=abs(fract(coords*vec2(36.,18.))-.5);
      col+=vec3(.05,.13,.16)*(1.-smoothstep(.0,.019,min(net.x,net.y)));
      col+=vec3(.045,.68,1.)*pow(1.-max(n.z,0.),2.4);
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
     }`,
    }),
  );
  scene.background = new Color(0x081730);
  scene.add(globe);
  return { globe, camera, scene };
}

// All phases share one clock and one destination. The simulation is frozen
// until materialization, so enemies cannot attack an invisible player.
export class Transit {
  constructor(view, game, sound) {
    this.view = view;
    this.game = game;
    this.sound = sound;
    const canvas = document.createElement("canvas");
    canvas.id = "transit";
    canvas.hidden = true;
    document.body.append(canvas);
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    const roll = rng(98);
    this.particles = Array.from({ length: 148 }, () => [
      roll(),
      roll(),
      roll(),
      roll(),
    ]);
    canvas.addEventListener("pointerdown", () => this.finish());
  }
  start(to, heading, arrive, done) {
    if (this.active) return;
    const p = this.game.player;
    this.from = { x: p.x, z: p.z, heading: p.heading };
    this.to = { ...to, heading };
    this.arrive = arrive;
    this.done = done;
    this.dist = distance(this.from, to);
    this.a = bearing(this.from, to);
    this.far = this.dist > 54;
    this.duration = this.game.raid ? 0.86 : this.far ? 2.08 : 1.58;
    this.elapsed = 0;
    this.active = true;
    this.landed = false;
    this.focus = this.from;
    this.canvas.hidden = false;
    this.view.transit = this;
    this.sound.play("vac", -5);
    this.sound.punch("charge");
    if (this.far) {
      this.space ??= orbitalMap(this.view.ground.material.map);
      const middle = this.track(0.5);
      orient(
        this.space.globe.quaternion,
        middle,
        bearing(middle, to) - Math.PI / 2,
      ).invert();
    }
    this.draw(0);
  }
  track(t) {
    return offset(this.from, this.dist * t, this.a);
  }
  land() {
    if (this.landed) return;
    this.landed = true;
    this.arrive();
    this.view.ready = false;
    this.view.elevation = null;
    this.sound.punch("arrival");
    this.sound.play("hatch", -10);
  }
  finish() {
    if (!this.active) return;
    this.land();
    this.active = false;
    this.canvas.hidden = true;
    this.view.transit = null;
    this.view.char.visible = true;
    this.view.ready = false;
    this.view.emit(this.to, 0x60fff1, 34);
    this.done();
  }
  // Called after the normal articulated pose. Shrink toward the chest,
  // not toward the feet, and spin out in the opposite direction on arrival.
  stage(v) {
    const size = this.size;
    v.base.visible = v.sel.visible = v.dest.visible = false;
    v.char.visible = size > 0.015;
    v.char.translateY((1 - size) * 1.48);
    v.char.rotateY((this.landed ? -1 : 1) * tau * (1 - size));
    v.char.scale.multiplyScalar(size);
  }
  orbit(u, t) {
    const { scene, camera, globe } = this.space,
      v = this.view,
      w = v.w,
      h = v.h;
    const span = Math.sin((this.dist / planetRadius) * 0.5);
    const scale = (0.36 * Math.min(w, h * 1.12)) / Math.max(0.21, span);
    const pan = scale * span * 0.58 * (2 * t - 1);
    camera.left = (pan - w / 2) / scale;
    camera.right = (pan + w / 2) / scale;
    camera.top = h / 2 / scale;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    v.r.render(scene, camera);
    const c = this.ctx;
    for (const [x, y, s] of this.particles) {
      if (Math.hypot(x * w - w / 2 + pan, y * h - h / 2) > scale)
        dot(c, x * w, y * h, 1.35 * s, "#b4eafe");
    }
    const project = (k) => {
      const q = this.track(k),
        pt = new Vector3(...planetPoint(q.x, q.z))
          .applyQuaternion(globe.quaternion)
          .divideScalar(planetRadius);
      return {
        x: w / 2 + pt.x * scale - pan,
        y: h / 2 + pt.z * scale - Math.sin(Math.PI * k) * Math.min(w, h) * 0.19,
      };
    };
    c.lineWidth = 1.7;
    c.strokeStyle = "#cdffffbd";
    c.setLineDash([4, 7]);
    c.beginPath();
    for (let i = 0; i <= 40; i++) {
      const p = project(i / 40);
      c.lineTo(p.x, p.y);
    }
    c.stroke();
    c.setLineDash([]);
    for (const k of [0, 1]) {
      const p = project(k);
      arc(c, p.x, p.y, 14 + 4 * Math.cos(u * 44), k ? "#ffd758" : "#87ffee", 2);
      dot(c, p.x, p.y, 5, k ? "#ffcf66" : "#fff");
    }
    return project;
  }
  draw(dt) {
    this.elapsed += Math.min(0.17, dt);
    const u = clamp(this.elapsed / this.duration, 0, 1);
    if (u >= 1) return this.finish();
    const v = this.view,
      c = this.ctx,
      w = v.w,
      h = v.h;
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    c.clearRect(0, 0, w, h);
    const flying = u >= 0.28 && u <= 0.72,
      t = phase(u, 0.28, 0.72);
    const collapse = phase(u, 0.025, 0.26),
      expand = phase(u, 0.738, 0.964);
    this.size = 1 - collapse + expand;
    if (u > 0.72) this.land();
    if (u > 0.25 && !this.burst) {
      this.sound.punch("warp");
      this.burst = true;
    }
    if (u < 0.1) this.burst = false;
    const angleDelta = this.to.heading - this.from.heading;
    this.focus = {
      ...this.track(t),
      heading:
        this.from.heading +
        Math.atan2(Math.sin(angleDelta), Math.cos(angleDelta)) * t,
    };
    let project;
    if (flying && this.far) project = this.orbit(u, t);
    else {
      v.draw(this.game, dt);
      project = (k) => {
        const p = this.track(k);
        return v.screen(p.x, p.z, 1.48 + Math.sin(k * Math.PI) * 3.8);
      };
    }
    const p = project(t),
      x = p.x,
      y = p.y;
    const phaseSize = 1 - this.size;
    const color = this.landed ? "#ffd478" : "#66fff2";
    c.save();
    c.globalCompositeOperation = "lighter";
    if (!flying) {
      const a = (this.landed ? 1 - u : u) / 0.28;
      const ground = v.screen(this.focus.x, this.focus.z, 0.15);
      for (let i = 0; i < 3; i++) {
        c.globalAlpha = Math.min(1, a * 3);
        arc(
          c,
          ground.x,
          point(ground.y, y - 36, (Math.min(1, a) * i) / 3),
          4 + (1 - a) * v.px * (1.7 + i * 0.45),
          i === 1 ? "#ffca52" : color,
          2.3,
          0.48,
          0.093 * (i - 1),
        );
      }
    }
    const tail = this.far ? 0.4 : Math.min(0.5, 13 / (this.dist + 1));
    if (flying) {
      for (let j = 35; j >= 1; j--) {
        const k = Math.max(0, t - (tail * j) / 35),
          b = project(k),
          e = project(Math.max(0, t - (tail * (j - 1)) / 35));
        const strength = 1 - j / 36;
        for (const side of [-1, 0, 1]) {
          const dy = side * strength * Math.sin(j * 0.21) * 11;
          c.beginPath();
          c.moveTo(b.x, b.y + dy);
          c.lineTo(e.x, e.y + dy);
          c.strokeStyle = side ? (side < 0 ? "#a883ff" : "#ffc666") : "#6ffdff";
          c.globalAlpha = strength * 0.88;
          c.lineWidth = side ? 2 : 2 + strength * 6;
          c.stroke();
        }
      }
    }
    for (const [a, b, d, f] of this.particles) {
      const spread = flying
        ? 1
        : this.landed
          ? 1 - phaseSize
          : 1 - phaseSize * 0.88;
      const theta = a * tau + u * 11;
      const radius = spread * (18 + b * 108);
      const q = flying ? project(Math.max(0, t - tail * a)) : p;
      const sx = q.x + radius * Math.cos(theta) * (flying ? 0.09 : 1),
        sy = q.y + radius * Math.sin(theta) * (flying ? 0.24 : 0.8);
      c.globalAlpha =
        (flying ? 1 - a : Math.sin(Math.min(1, phaseSize + 0.09) * 2.84)) * d;
      if (f > 0.92) spark(c, sx, sy, 5, d > 0.5 ? "#ffd674" : "#a0faff");
      else dot(c, sx, sy, 1 + f * 1.8, d > 0.5 ? color : "#fff6c5");
    }
    c.globalAlpha = phaseSize;
    const glow = c.createRadialGradient(x, y, 0, x, y, 53);
    glow.addColorStop(0, "#fff");
    glow.addColorStop(0.17, color);
    glow.addColorStop(1, "#029fff00");
    dot(c, x, y, 53, glow);
    dot(c, x, y, 7, "#fff");
    spark(c, x, y, 27, "#ffffff");
    const flash = Math.max(
      0,
      1 - Math.min(Math.abs(u - 0.28), Math.abs(u - 0.72)) / 0.063,
    );
    if (flash > 0) {
      c.globalAlpha = flash * 0.77;
      c.fillStyle = "#a4fdfa";
      c.fillRect(0, 0, w, h);
      arc(c, x, y, 17 + (1 - flash) * 118, color, 5, 1);
    }
    c.restore();
  }
}
