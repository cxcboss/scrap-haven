import {
  MeshStandardMaterial,
  Mesh,
  SphereGeometry,
  DodecahedronGeometry,
  Group,
  Scene,
  PerspectiveCamera,
  HemisphereLight,
  DirectionalLight,
  MeshLambertMaterial,
  MeshBasicMaterial,
  PlaneGeometry,
  CanvasTexture,
  SRGBColorSpace,
  Sprite,
  SpriteMaterial,
  AdditiveBlending,
  ShaderMaterial,
} from "./engine.js";
import { model } from "./models.js";
import { Pilot } from "./pilot.js";
import { planetRadius, clamp, rng } from "./planet.js";
const Rs = [
    [
      "01   /   双星航道",
      "01   /   BINARY SYSTEM",
      "我叫阿岚，是地球来的货运飞行员。",
      "I’m Lan, a cargo pilot from Earth.",
      "一块太空废铁击穿了我的引擎。",
      "A piece of orbital junk just tore through my engine.",
    ],
    [
      "02   /   垃圾星 · 坠落谷",
      "02   /   DROP VALLEY",
      "迫降成功。飞船报废，通讯器也烧了。",
      "I survived the crash. The ship and radio didn’t.",
      "这里的垃圾堆里，似乎有什么东西在动……",
      "Something’s moving in those trash heaps…",
    ],
    [
      "03   /   回家的路",
      "03   /   A WAY HOME",
      "先吸几堆废铁，盖间能挡住兽群的小屋。",
      "I’ll salvage scrap and build a shelter against the beasts.",
      "造出通讯器，装好飞船，我就能回地球。",
      "With a new radio and a ship, I can get back to Earth.",
    ],
  ],
  Ls = [
    [
      "04   /   返航信号",
      "04   /   HOMEWARD",
      "双星落下，飞船终于冲出了垃圾星。",
      "The twin suns set as we clear the atmosphere.",
      "耳机里传来一个熟悉的声音。",
      "A familiar voice crackles over the radio.",
    ],
    [
      "05   /   地球轨道",
      "05   /   EARTH ORBIT",
      "“阿岚，地球收到了。欢迎回家。”",
      "“We read you, Lan. Welcome home.”",
      "返航成功  ·  继续探索你的星球",
      "Mission complete  ·  Keep exploring your colony",
    ],
  ];
function Ts() {
  const e = document.createElement("canvas"),
    t = (e.width = 1024),
    s = (e.height = 512),
    n = e.getContext("2d"),
    r = rng(76758),
    o = n.createLinearGradient(0, 0, 0, s);
  for (let [u, v] of [
    [0, "#bdeaff"],
    [0.163, "#2377bb"],
    [0.57, "#155ba7"],
    [0.805, "#203c88"],
    [1, "#8db2f6"],
  ])
    o.addColorStop(u, v);
  n.fillStyle = o;
  n.fillRect(0, 0, t, s);
  const a = [
    [
      [-17, 35],
      [2, 39],
      [18, 33],
      [33, 32],
      [41, 13],
      [51, 11],
      [42, -4],
      [35, -23],
      [21, -35],
      [14, -31],
      [10, -11],
      [5, -1],
      [9, 5],
      [-14, 6],
      [-18, 14],
      [-10, 26],
    ],
    [
      [-9, 37],
      [-11, 44],
      [7, 49],
      [-3, 55],
      [11, 57],
      [12, 65],
      [31, 71],
      [45, 66],
      [57, 70],
      [69, 67],
      [91, 78],
      [109, 73],
      [141, 72],
      [173, 66],
      [163, 60],
      [144, 58],
      [142, 48],
      [130, 42],
      [120, 26],
      [109, 19],
      [107, 9],
      [99, 14],
      [91, 22],
      [78, 7],
      [71, 20],
      [58, 27],
      [43, 12],
      [36, 29],
      [24, 42],
      [7, 41],
      [3, 44],
    ],
    [
      [113, -21],
      [124, -13],
      [136, -14],
      [143, -10],
      [154, -28],
      [146, -39],
      [132, -31],
      [117, -35],
      [111, -26],
    ],
    [
      [-167, 70],
      [-142, 71],
      [-121, 77],
      [-80, 72],
      [-54, 55],
      [-77, 42],
      [-80, 28],
      [-94, 18],
      [-79, 8],
      [-103, 16],
      [-118, 32],
      [-127, 52],
      [-145, 61],
      [-172, 63],
    ],
    [
      [-80, 8],
      [-65, 12],
      [-49, 2],
      [-34, -6],
      [-48, -25],
      [-58, -43],
      [-69, -56],
      [-77, -12],
    ],
    [
      [-74, 77],
      [-40, 84],
      [-17, 78],
      [-45, 59],
      [-52, 71],
    ],
    [
      [-7, 52],
      [-1, 59],
      [2, 52],
    ],
    [
      [46, -15],
      [50, -12],
      [49, -24],
      [44, -25],
    ],
  ];
  for (const u of a) {
    n.beginPath();
    for (let k = 0; k < u.length; k++) {
      const [b, g] = u[k],
        [y, S] = u[(k + 1) % u.length];
      for (let $ = 0; $ < 5; $++)
        n.lineTo(
          t * (0.5 + (b + ((y - b) * $) / 5) / 360) + r() * 4,
          s * (0.5 - (g + ((S - g) * $) / 5) / 180) + r() * 4,
        );
    }
    n.closePath();
    n.strokeStyle = "#3bcec6";
    n.lineWidth = 5;
    n.stroke();
    const v = n.createLinearGradient(0, 0, 0, s * 0.823);
    for (let [k, b] of [
      [0, "#f1fbff"],
      [0.29, "#398566"],
      [0.41, "#8eb448"],
      [0.468, "#e9b666"],
      [0.546, "#d6ab60"],
      [0.668, "#488f49"],
      [1, "#94a950"],
    ])
      v.addColorStop(k, b);
    n.fillStyle = v;
    n.fill();
  }
  for (let u = 0; u < 180; u++) {
    let v = r() * t,
      k = r() * s;
    n.fillStyle = "#f3ffff";
    n.globalAlpha = 0.27 + 0.46 * r();
    n.beginPath();
    for (let b = 0; b < 8; b++)
      n.ellipse(
        v + b * 6,
        k + 6 * Math.sin(b * 0.29) + r() * 2,
        8 + r() * 11,
        1 + r() * 3,
        0.06,
        0,
        6.29,
      );
    n.fill();
  }
  const i = new CanvasTexture(e);
  i.colorSpace = SRGBColorSpace;
  const c = new Mesh(
      new SphereGeometry(1, 72, 48),
      new MeshStandardMaterial({
        map: i,
        roughness: 0.65,
      }),
    ),
    d = new Mesh(
      c.geometry,
      new ShaderMaterial({
        vertexShader:
          "varying float n;void main(){vec4 w=modelViewMatrix*vec4(position,1.);n=max(0.,dot(normalMatrix*normal,normalize(-w.xyz)));gl_Position=projectionMatrix*w;}",
        fragmentShader:
          "varying float n;void main(){gl_FragColor=vec4(.26,.68,1.,pow(1.-n,3.)*.85);}",
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    );
  return (d.scale.setScalar(1.026), c.add(d), c);
}
function Is() {
  const e = document.createElement("canvas");
  e.width = 1536;
  e.height = 1024;
  const t = e.getContext("2d"),
    s = rng(63012);
  t.fillStyle = "#100f2c";
  t.fillRect(0, 0, e.width, e.height);
  function n(o, a, i, c) {
    let d = t.createRadialGradient(o, a, 0, o, a, i);
    d.addColorStop(0, c);
    d.addColorStop(1, c.slice(0, 7) + "00");
    t.fillStyle = d;
    t.fillRect(o - i, a - i, 2 * i, 2 * i);
  }
  n(390, 170, 889, "#22599cd1");
  n(1220, 750, 716, "#944981cc");
  for (let o = 0; o < 450; o++) {
    let a = s() * 1536;
    n(
      a,
      810 - 0.416 * a + Math.sin(a * 0.007) * 61 + (s() - 0.5) * 211,
      s() * 180 + 36,
      ["#b07cd90e", "#8e92fc18", "#7186b821", "#9933dd12"][o % 4],
    );
  }
  for (let o = 0; o < 1721; o++) {
    let a = s() * 1536,
      i = s() * 1024,
      c = 0.31 + s() ** 7 * 1.85;
    t.fillStyle = ["#ffe7b3", "#fdf9ea", "#b6e2ff"][o % 3];
    t.globalAlpha = 0.45 + s() * 0.55;
    t.beginPath();
    t.arc(a, i, c, 0, 6.29);
    t.fill();
    c > 1.89 &&
      (t.fillRect(a - 4, i - 0.54, 8, 1),
      t.fillRect(a - 0.51, i - 5, 1, 10),
      n(a, i, 12, "#bce5ff88"));
  }
  const r = new CanvasTexture(e);
  return ((r.colorSpace = SRGBColorSpace), r);
}
function gt(e, t) {
  const s = document.createElement("canvas");
  s.width = s.height = 256;
  const n = s.getContext("2d"),
    r = n.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (let [i, c] of [
    [0, "#fffdee"],
    [0.22, "#fffef1"],
    [0.24, t],
    [0.25, t + "aa"],
    [0.36, t + "55"],
    [1, t + "00"],
  ])
    r.addColorStop(i, c);
  n.fillStyle = r;
  n.fillRect(0, 0, 256, 256);
  const o = new CanvasTexture(s);
  o.colorSpace = SRGBColorSpace;
  const a = new Sprite(
    new SpriteMaterial({
      map: o,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
    }),
  );
  return (a.scale.set(e, e, 1), a);
}
function he(e, t, s = 0, n = 0, r = 0, o = 1) {
  return (
    e.add(t),
    t.position.set(s, n, r),
    o !== 1 && t.scale.setScalar(o),
    t
  );
}
function ve(e, t, ...s) {
  return he(e, model(t), ...s);
}
class Cinematic {
  constructor(t, s, n, r) {
    this.view = t;
    this.mixer = s;
    this.tr = n;
    this.finish = r;
    this.node = document.createElement("div");
    this.node.id = "movie";
    this.node.hidden = true;
    document.body.append(this.node);
    this.node.addEventListener("click", (o) => {
      this.mixer.start();
      const a = performance.now();
      if (o.target.closest("button") || a - this.tap < 365) return this.stop();
      this.tap = a;
      this.next();
    });
  }
  init() {
    const t = (this.scene = new Scene());
    this.camera = new PerspectiveCamera(35, 1, 0.15, 220);
    this.sky = t.background = Is();
    t.add(new HemisphereLight(16773855, 15242113, 1.73));
    he(t, new DirectionalLight(16771532, 2.63), -6, 7, 3);
    he(t, new DirectionalLight(10214911, 2.83), 4, 4, -5);
    const s = (this.space = he(t, new Group()));
    this.planet = he(
      s,
      new Mesh(
        new SphereGeometry(planetRadius, 96, 48),
        this.view.ground.material,
      ),
      0,
      -24,
      -12,
      21 / planetRadius,
    );
    this.planet.rotation.x = 0.67;
    this.suns = [
      he(t, gt(11, "#ffad3e"), -4, 5, -13),
      he(t, gt(6, "#38abff"), -0.88, 6, -12),
    ];
    const n = (this.flight = he(s, new Group()));
    this.ship = ve(n, "rocket", 0, -2.48);
    this.flame = he(n, gt(6, "#57edff"), 0, -2.7);
    this.impact = he(s, gt(11, "#ff9433"), 0, 0.8, 1.5);
    this.junk = ve(s, "scrap", 0, 0, 0, 3.3);
    this.rocks = Array.from(
      {
        length: 22,
      },
      (d, u) =>
        ve(
          s,
          ["scrap", "tin", "rim", "rock"][u % 4],
          0,
          0,
          0,
          0.36 + ((u * 53) % 10) * 0.139,
        ),
    );
    const r = (this.ground = he(t, new Group())),
      o = new Mesh(
        new SphereGeometry(22, 80, 40),
        new MeshStandardMaterial({
          color: 7508812,
          flatShading: true,
        }),
      );
    he(r, o, 0, -22, 0);
    this.hero = new Pilot();
    he(r, this.hero.body, -0.27, 0, 1.27, 1.43);
    ve(r, "wreck", -3.4, -0.48, -2.7, 1.64).rotation.set(0, 0.29, -0.83);
    ve(r, "shroom", 4.62, -0.64, -3.86, 1.8);
    ve(r, "tree", -6.3, -1.29, -5.6, 1.053);
    ve(r, "sprout", -2.88, -0.27, 0.18, 1.38);
    ve(r, "heap", 3.38, -0.31, -1.09, 1.68);
    this.crab = ve(r, "crab", 3.06, 0.57, -1.1, 0.92);
    this.radio = ve(r, "radio", 1.4, 0.05, 1.39, 0.655);
    this.radio.rotation.set(0.052, -0.73, 0.23);
    this.arc = he(r, gt(2, "#52bfff"), 1.16, 1.21, 1.5);
    this.smoke = Array.from(
      {
        length: 14,
      },
      (d, u) =>
        he(
          r,
          new Mesh(
            new DodecahedronGeometry(1),
            new MeshLambertMaterial({
              color: u % 2 ? 4799302 : 5851213,
            }),
          ),
        ),
    );
    const i = (this.camp = he(t, new Group()));
    he(i, o.clone(), 0, -22, 0);
    ve(i, "hut", -1.35, -0.07, -1.05, 1.28).rotation.y = 0.44;
    ve(i, "tower", 2.23, -0.04, 1.03, 1.15).rotation.y = -0.6;
    ve(i, "shuttle", 2.68, -0.66, -4.6, 1.37);
    ve(i, "tree", -5.66, -0.911, -2.9);
    ve(i, "wall", -2.94, -0.32, 2.28, 0.94);
    ve(i, "alien2", 0.03, -0.03, 1.5, 0.71);
    ve(i, "sprout", 1.01, 0, 1.8);
    this.beacon = he(i, gt(2, "#ffe38b"), -1.35, 4.5, -1.05);
    const c = new MeshBasicMaterial({
      transparent: true,
      opacity: 0.39,
      depthWrite: false,
      map: this.view.tex,
      color: 2429743,
    });
    for (const d of [r, i])
      for (const u of [...d.children]) {
        if (u.geometry === o.geometry || u.position.y > 0.56) continue;
        let v = u === this.hero.body ? 1 : u === this.radio ? 0.89 : 2.13,
          k = new Mesh(new PlaneGeometry(2 * v, 1.68 * v), c),
          { x: b, z: g } = u.position;
        he(d, k, b + 0.21, 0.054 - (b * b + g * g) / 44, g + 0.06);
        k.rotation.x = -Math.PI / 2;
      }
  }
  start(t = false) {
    if ((this.scene || this.init(), t && !this.earth)) {
      this.arrival = he(this.scene, new Group());
      this.earth = he(this.arrival, Ts(), 0, 1, -5.3, 4.72);
      const s = (this.homebound = he(this.arrival, new Group()));
      ve(s, "rocket", 0, -2.53, 0);
      this.exhaust = he(s, gt(6, "#35aafe"), 0, -2.94);
    }
    this.active = true;
    this.tap = -1e3;
    this.node.hidden = false;
    this.end = t;
    this.lines = t ? Ls : Rs;
    this.index = -1;
    this.next();
  }
  next() {
    if (++this.index >= this.lines.length) return this.stop();
    const t = this.lines[this.index],
      s = this.tr(0, 1);
    this.elapsed = 0;
    this.hit = false;
    this.duration = this.end ? (this.index === 0 ? 3.76 : 5.66) : 4.9;
    this.node.innerHTML = `<button id="skip">${this.tr("跳过", "Skip")} ❯❯</button>
   <div class="shot"><b>${t[s]}</b><div>${t[s + 2]}<br>${t[s + 4]}</div>
   <small>${this.tr("轻触继续　·　双击跳过", "Tap to continue · Double tap to skip")}</small><i></i></div>`;
    this.bar = this.node.querySelector("i");
    this.end
      ? this.mixer.play(this.index === 0 ? "motor" : "win")
      : this.index === 1
        ? this.mixer.play("crash")
        : this.index === 2 && this.mixer.play("build");
  }
  stop() {
    this.active &&
      ((this.active = false), (this.node.hidden = true), this.finish());
  }
  draw(t) {
    if (
      ((this.elapsed += t),
      this.elapsed > this.duration && (this.next(), !this.active))
    )
      return;
    const s = this.elapsed / this.duration,
      n = this.elapsed,
      r = this.view,
      o = this.camera,
      a = (o.aspect = r.w / r.h),
      i = this.index;
    this.bar.style.transform = "scaleX(" + s + ")";
    this.sky.repeat.set(Math.min(1, a / 1.5), Math.min(1, 1.5 / a));
    this.sky.offset.set(
      (1 - this.sky.repeat.x) * (0.45 + 0.09 * s),
      (1 - this.sky.repeat.y) * 0.5,
    );
    const c = this.end && i === 1;
    this.arrival && (this.arrival.visible = c);
    this.space.visible = i === 0;
    this.ground.visible = i === 1 && !c;
    this.camp.visible = i === 2;
    const d = Math.max(1, 0.86 / a);
    o.position.set(0, 0, 16 * d);
    o.lookAt(0, 0, 0);
    const u = this.end;
    if (i === 0) {
      const v = clamp((s - 0.54) / 0.46, 0, 1);
      this.planet.position.y = -25.33 + 2.54 * (u ? 1 - s : v);
      this.planet.rotation.z = 0.09 * n;
      this.flight.position.set(
        -0.74 + s * 1.2,
        0.4 + 1.33 * s + (u ? 9 * s ** 4 : -v * v * 9.28),
        0.68,
      );
      this.flight.rotation.set(
        -0.29 + 0.13 * Math.sin(n * 2),
        0.42 - 0.3 * s + v * 3.2 * (u ? 0 : 1),
        u ? -0.71 + s * 0.48 : -1.054 + 0.15 * s - 1.86 * v,
      );
      this.flame.scale.set(
        4 + Math.sin(n * 27) * 0.5,
        8 + 1.78 * Math.cos(n * 19),
        1,
      );
      this.junk.visible = !u && s < 0.56;
      this.junk.rotation.set(n * 2, 2 * n, 3 * n);
      this.junk.position.set((0.54 - s) * 17, 1.47 + (0.54 - s) * 8, 1.46);
      this.impact.visible = !u;
      this.impact.scale.setScalar(
        19 * Math.max(0, 1 - Math.abs(s - 0.56) * 17),
      );
      !this.hit &&
        s > 0.537 &&
        !u &&
        ((this.hit = true), this.mixer.play("crash"));
      for (let k = 0; k < this.rocks.length; k++) {
        let b = this.rocks[k],
          g = 3.88 * k,
          y = 4 + (k % 8);
        k % 3 === 0 && !u
          ? ((y = v * 13), (b.visible = v > 0))
          : (b.visible = true);
        b.position.set(
          Math.cos(g + n * 0.055) * y,
          Math.sin(g + n * 0.055) * y + 1,
          k % 3 ? -2 - (k % 7) : 1.1,
        );
        b.rotation.set(g + n * 0.41, g + n * 0.28, 0);
      }
    } else
      c
        ? (this.earth.rotation.set(0.17, -1.84 - s * 0.38, -0.23),
          this.earth.scale.setScalar(4.43 + s * 0.64),
          this.homebound.position.set(
            2.29 - s * 3.71,
            -1.7 + 3.81 * s,
            4.74 - s * 4.1,
          ),
          this.homebound.rotation.set(
            -0.84 - 0.52 * s,
            0.03 + s * 0.58,
            0.91 - 0.32 * s,
          ),
          this.homebound.scale.setScalar(0.648 - 0.461 * s),
          this.exhaust.scale.set(3.52, 7.36 + 0.62 * Math.cos(n * 24), 1))
        : i === 1
          ? (o.position.set(2.08 - s * 3, 2.4, 9.8 * d * (1 - 0.126 * s)),
            o.lookAt(0, 0.96, 0),
            this.hero.pose(
              {
                vx: 0,
                vz: 0,
              },
              t,
              n,
              0.4,
              0.74 * Math.cos(2.74 * n),
              false,
            ),
            (this.hero.head.rotation.x += 0.25 + 0.23 * Math.sin(n * 2.5)),
            this.crab.position.set(
              3.19 - s * 1.05,
              0.45 + 0.37 * Math.abs(Math.sin(n * 4)),
              0.5 + s * 0.74,
            ),
            (this.crab.rotation.y = -0.91 + 0.26 * Math.cos(n * 3)),
            this.arc.scale.setScalar(Math.max(0, Math.cos(n * 16) * 2.49)),
            this.smoke.forEach((v, k) => {
              let b = (k / 14 + n * 0.276) % 1;
              v.position.set(
                -1.68 - 0.43 * Math.cos(k * 5.7) - b * b * 1.4,
                2.97 + b * 6.93,
                -1.86 + 0.36 * Math.cos(k),
              );
              v.scale.setScalar(0.23 + 0.723 * Math.sin(b * 3.13));
              v.rotation.z = k + n * 0.45;
            }))
          : (o.position.set(Math.sin(s - 0.36) * 6, 5.74, 15 * d),
            o.lookAt(0, 1.76, 0),
            this.beacon.scale.setScalar(2 + 0.87 * Math.sin(n * 5)));
    o.updateProjectionMatrix();
    for (const [v, k] of this.suns.entries()) {
      k.visible = !c || v === 0;
      const b = o.position.z + 15,
        g = b * 0.315;
      k.position.set(
        g * a * (v ? 0.66 : 0.41),
        o.position.y +
          g * (v ? 0.66 : 0.5) -
          ((o.position.y - (i === 2 ? 1.76 : i === 1 ? 0.96 : 0)) * b) /
            o.position.z,
        -15,
      );
      k.scale.setScalar(g * (v ? 0.416 : 0.794));
      u && !c && (k.position.y -= g * 1.8 * s);
    }
    r.r.render(this.scene, o);
  }
}
export { Cinematic };
