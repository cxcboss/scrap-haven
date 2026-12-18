import { Group } from "./engine.js";
import { model } from "./models.js";
const joint = (e, t, s, n, r) => {
    const o = new Group();
    return (t && o.add(model(t)), e.add(o), o.position.set(s, n, r), o);
  },
  turnToward = (e, t, s) =>
    e + Math.atan2(Math.sin(t - e), Math.cos(t - e)) * s;
class Pilot {
  constructor() {
    this.body = new Group();
    this.root = joint(this.body, null, 0, 0, 0);
    this.hips = joint(this.root, null, 0, 0.785, 0);
    this.chest = joint(this.hips, "jacket", 0, 0, 0);
    this.head = joint(this.chest, "pilotHead", 0, 0.635, 0);
    this.ponytail = joint(this.head, "ponytail", 0, 0.61, -0.27);
    this.scarf = joint(this.chest, "scarf", -0.12, 0.581, -0.15);
    this.scarf.scale.setScalar(0.423);
    this.arms = [];
    this.legs = [];
    for (let t of [-1, 1]) {
      const s = joint(this.chest, "upper", t * 0.236, 0.527, 0),
        n = joint(s, "fore", 0, -0.273, 0);
      this.arms.push({
        shoulder: s,
        elbow: n,
      });
      const r = joint(this.hips, "thigh", t * 0.135, 0, 0),
        o = joint(r, "shin", 0, -0.346, 0),
        a = joint(o, "shoe", 0, -0.353, 0);
      this.legs.push({
        hip: r,
        knee: o,
        ankle: a,
      });
    }
    this.gun = joint(this.arms[1].elbow, "gun", 0.027, -0.283, 0.04);
    this.gun.scale.setScalar(0.522);
    this.magnet = joint(this.gun, "magnet", 0, -0.048, 0.728);
    this.magnet.rotation.x = Math.PI / 2;
    this.magnet.scale.setScalar(0.31);
    this.double = joint(this.gun, "scatter", 0, -0.654, 0.177);
    this.double.rotation.set(0, -Math.PI / 2, -0.4, "YXZ");
    this.double.scale.setScalar(0.56);
    this.magnet.visible = this.double.visible = false;
    this.muzzle = joint(this.gun, null, 0, 0.02, 1.18);
    this.phase = this.speed = this.aim = 0;
    this.facing = -0.31;
    this.gaze = -0.31;
  }
  equip(gear, aiming, weapon = "gun") {
    if (this.weapon !== weapon) {
      const old = this.gun.children[0];
      old.geometry = model(weapon).geometry;
      this.weapon = weapon;
    }
    this.double.visible = weapon === "gun" && !!gear.scatter && aiming;
    this.magnet.visible =
      weapon === "gun" && !!gear.saw && !this.double.visible;
  }
  pose(t, s, n, r, o = null, a = true, i = 0, c = false, riding = false) {
    const d = (E) => 1 - Math.exp(-s * E),
      u = Math.hypot(t.vx, t.vz),
      v = Math.min(1, u / 4.8);
    this.speed += (v - this.speed) * d(14);
    this.aim += ((c ? 1 : 0) - this.aim) * d(16);
    // Keep the locomotion axis locked to travel. Spine, neck and arm share the aim.
    const k = (this.facing = turnToward(
        this.facing,
        u < 0.2 && !riding ? (o ?? r) : r,
        d(14),
      )),
      b = (this.gaze = turnToward(this.gaze, o ?? r, d(18)));
    let g = Math.atan2(Math.sin(b - k), Math.cos(b - k));
    const y = 1 - this.speed;
    const twist = Math.max(-0.9, Math.min(0.9, g * 0.46));
    const neck = Math.max(-1.08, Math.min(1.08, g - twist));
    const S = riding ? 0 : this.speed;
    const swing =
      this.weapon === "blade" || this.weapon === "maul"
        ? Math.min(1, (t.recoil || 0) / 0.38)
        : 0;
    const slash = Math.sin(swing * Math.PI) * Math.cos(swing * Math.PI) * 2;
    this.ponytail.rotation.set(
      0.12 + S * 0.51 + 0.085 * Math.sin(n * 6),
      0.18 * Math.sin(n * 5) + g * 0.21,
      0.1 * Math.sin(n * 4),
    );
    this.phase += s * (u * 2.37 + S * 1.4);
    const $ = this.phase,
      R = Math.sin($),
      p = Math.cos(2 * $) * -0.5 + 0.5;
    this.root.rotation.y = this.facing;
    this.root.position.y = riding ? 0.278 : -0.61 * i;
    this.hips.position.y =
      0.789 + S * (0.09 * p - 0.067) + Math.sin(n * 3) * 0.012 * y;
    this.hips.rotation.y = -R * 0.115 * S;
    this.chest.rotation.set(
      (riding ? 0.25 : 0) +
        0.139 * S +
        0.145 * this.aim -
        (t.recoil || 0) * 0.44,
      twist + 0.19 * slash + 0.175 * R * S,
      -0.068 * S * Math.cos($),
      "YXZ",
    );
    this.head.rotation.set(
      -0.187 - 0.087 * y - 0.121 * S + 0.041 * Math.sin(n * 1.73),
      neck - 0.067 * R * S,
      0.045 * Math.sin(n * 1.49),
    );
    this.scarf.rotation.set(
      0.1 * Math.cos(n * 9),
      -0.96 - 0.51 * S + 0.154 * Math.cos(n * 6),
      0.29 * y + 0.112 * Math.sin(n * 10),
    );
    for (let E = 0; E < 2; E++) {
      const H = E ? 1 : -1,
        U = R * H,
        O = Math.max(0, H * Math.cos($)),
        { hip: Q, knee: oe, ankle: je } = this.legs[E],
        { shoulder: Z, elbow: ee } = this.arms[E];
      Q.rotation.z = riding ? H * 0.34 : 0;
      Q.rotation.x = -0.077 - S * (0.572 * U + 0.35 * O + 0.053);
      oe.rotation.x = 0.135 + S * (0.16 + 0.943 * O);
      je.rotation.x = -0.051 + S * (0.22 * U - 0.31 * O);
      Z.rotation.z = H * (0.122 + S * 0.044);
      Z.rotation.x = U * S * 0.548 + 0.117;
      ee.rotation.x = -0.396 - 0.631 * S;
      E &&
        a &&
        ((Z.rotation.x = -0.203 - 0.39 * this.aim + S * 0.137 * R),
        (ee.rotation.x = -1.048 + 0.218 * this.aim - (t.recoil || 0)),
        (this.gun.rotation.x =
          -(Z.rotation.x + ee.rotation.x + this.chest.rotation.x) +
          0.141 * (1 - this.aim)),
        (this.gun.position.z = 0.046 - (t.recoil || 0) * 0.61));
      if (riding) {
        Q.rotation.x = -1.42;
        oe.rotation.x = 1.34;
        je.rotation.x = 0.15;
        if (!E || !c) {
          Z.rotation.x = -1.05;
          ee.rotation.x = -0.53;
        }
      }
      if (E && a) {
        Z.rotation.order = "YXZ";
        Z.rotation.y = (g - twist) * 0.65 + slash * 0.6;
        this.gun.rotation.order = "YXZ";
        this.gun.rotation.y = (g - twist) * 0.35 + slash * 0.51;
        this.gun.rotation.z = this.weapon === "blade" ? -0.81 * slash : 0;
        if (this.weapon === "maul")
          this.gun.rotation.x -= 1.2 * Math.sin(Math.PI * swing);
      }
    }
    this.gun.visible = a && (!riding || c);
  }
}
export { Pilot };
