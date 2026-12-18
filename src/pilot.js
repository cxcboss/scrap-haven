import { Group, Vector3, Quaternion } from "./engine.js";
import { model } from "./models.js";
const joint = (e, t, s, n, r) => {
    const o = new Group();
    return (t && o.add(model(t)), e.add(o), o.position.set(s, n, r), o);
  },
  turnToward = (e, t, s) =>
    e + Math.atan2(Math.sin(t - e), Math.cos(t - e)) * s;
const down = new Vector3(0, -1, 0);
const axis = new Vector3(),
  pole = new Vector3(),
  upper = new Vector3(),
  fore = new Vector3();
const upperQ = new Quaternion(),
  jointQ = new Quaternion();
const palm = new Vector3(),
  grip = new Vector3(),
  tool = new Group();
// Analytic two-link IK in the jacket coordinate system. A pole below and
// outside the torso keeps elbows bent down, including at full extension.
function reach(arm, target, side, weight) {
  const { shoulder, elbow } = arm;
  axis.subVectors(target, shoulder.position);
  const d = Math.min(0.534, Math.max(0.04, axis.length()));
  axis.normalize();
  const a = (0.273 * 0.273 - 0.267 * 0.267 + d * d) / (2 * d);
  pole.set(side * 0.84, -1, -0.38);
  pole.addScaledVector(axis, -axis.dot(pole)).normalize();
  upper
    .copy(axis)
    .multiplyScalar(a)
    .addScaledVector(pole, Math.sqrt(Math.max(0, 0.273 * 0.273 - a * a)));
  fore.copy(axis).multiplyScalar(d).sub(upper);
  upperQ.setFromUnitVectors(down, upper.normalize());
  jointQ.setFromUnitVectors(down, fore.normalize());
  shoulder.quaternion.slerp(upperQ, weight);
  elbow.quaternion.slerp(upperQ.invert().multiply(jointQ), weight);
}
class Pilot {
  constructor() {
    this.body = new Group();
    this.root = joint(this.body, null, 0, 0, 0);
    this.hips = joint(this.root, null, 0, 0.785, 0);
    this.chest = joint(this.hips, "jacket", 0, 0, 0);
    this.head = joint(this.chest, "pilotHead", 0, 0.635, 0);
    this.water = 0;
    this.lean = 0;
    this.dodge = 0;
    this.turn = 0;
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
    this.gun.visible = false;
    this.gun.scale.setScalar(0.522);
    this.impeller = joint(this.gun, "impeller", 0, 0, 1.603);
    this.impeller.visible = false;
    this.hipFire = this.pump = this.suction = 0;
    this.magnet = joint(this.gun, "magnet", 0, -0.048, 0.728);
    this.magnet.rotation.x = Math.PI / 2;
    this.magnet.scale.setScalar(0.31);
    this.double = joint(this.gun, "scatter", 0, -0.654, 0.177);
    this.double.rotation.set(0, -Math.PI / 2, -0.4, "YXZ");
    this.double.scale.setScalar(0.56);
    this.magnet.visible = this.double.visible = false;
    this.muzzle = joint(this.gun, null, 0, 0.02, 1.18);
    this.phase = this.speed = this.aim = this.brace = 0;
    this.facing = -0.31;
    this.gaze = -0.31;
  }
  equip(gear, aiming, weapon = "gun") {
    if (!weapon) {
      this.gun.visible = false;
      this.weapon = null;
      return;
    }
    this.impeller.visible = weapon === "vacuum";
    if (this.weapon !== weapon) {
      const old = this.gun.children[0];
      old.geometry = model(weapon).geometry;
      this.weapon = weapon;
    }
    this.double.visible = weapon === "gun" && !!gear.scatter && aiming;
    this.magnet.visible = weapon === "vacuum" && !!gear.saw;
    this.muzzle.position.z = weapon === "vacuum" ? 1.68 : 1.18;
  }
  pose(t, s, n, r, o = null, a = true, i = 0, c = false, riding = false) {
    const d = (E) => 1 - Math.exp(-s * E),
      u = Math.hypot(t.vx, t.vz),
      v = Math.min(1, u / 4.8);
    this.speed += (v - this.speed) * d(14);
    const hand = t.hand;
    const progress = a ? (hand ? hand.amount : 1) : 0,
      ready = progress * progress * (3 - 2 * progress);
    const collect = hand?.item === "vacuum" ? ready : 0;
    this.suction += ((c ? collect : 0) - this.suction) * d(13);
    this.impeller.rotation.z -= s * (2 + this.suction * 17);
    const free = 1 - ready;
    const draw = Math.sin(Math.PI * progress);
    this.water += ((riding ? 0 : i) - this.water) * d(9);
    this.dodge +=
      ((t.boost > 0 && !riding ? 1 : 0) - this.dodge) *
      d(t.boost > 0 ? 33 : 13);
    this.aim += ((c ? ready : 0) - this.aim) * d(16);
    const swim = this.water * free,
      run = 1 - swim;
    const recoil = (t.recoil || 0) * ready;
    // A short recovery pulls the support hand back along the barrel.
    const pump =
      this.weapon === "buckshot"
        ? Math.sin(Math.PI * Math.min(1, (t.cycle || 0) / 0.34))
        : 0;
    this.pump += (pump - this.pump) * d(27);
    const hip =
      (this.weapon === "gun" && t.swingType === 1) ||
      (this.weapon === "buckshot" && v > 0.61);
    this.hipFire += ((hip ? ready : 0) - this.hipFire) * d(11);
    const breath = Math.sin(n * 2.85);
    const hurt = Math.max(0, t.hit || 0);
    const glance =
      free *
      (1 - this.speed) *
      (0.21 * Math.sin(n * 1.37) + 0.085 * Math.sin(n * 2.21));
    const before = this.facing;
    // Keep the locomotion axis locked to travel. Spine, neck and arm share the aim.
    const k = (this.facing = turnToward(
        this.facing,
        u < 0.2 && !riding ? (o ?? r) : r,
        d(14),
      )),
      b = (this.gaze = turnToward(this.gaze, o ?? r, d(18)));
    let g = Math.atan2(Math.sin(b - k), Math.cos(b - k));
    const turning = Math.atan2(Math.sin(k - before), Math.cos(k - before));
    this.lean +=
      (Math.max(-0.27, Math.min(0.27, (-turning / (s + 0.0001)) * 0.036)) *
        this.speed -
        this.lean) *
      d(9);
    const y = 1 - this.speed;
    const twist = Math.max(-0.9, Math.min(0.9, g * 0.46));
    const neck = Math.max(-1.08, Math.min(1.08, g - twist));
    const S = riding ? 0 : this.speed;
    const swing =
      this.weapon === "blade" || this.weapon === "maul"
        ? Math.min(1, (t.recoil || 0) / 0.38)
        : 0;
    const strokeType = t.swingType || 0;
    const chop = strokeType === 2 || this.weapon === "maul";
    const slash = chop
      ? 0
      : Math.sin(swing * Math.PI * 2) * (strokeType === 1 ? -1 : 1);
    const cut = Math.sin(swing * Math.PI);
    this.ponytail.rotation.set(
      0.12 + S * 0.51 + 0.085 * Math.sin(n * 6),
      0.18 * Math.sin(n * 5) + g * 0.21,
      0.1 * Math.sin(n * 4),
    );
    this.phase +=
      s * (riding ? 0 : (u * 1.87 + S * 1.1) * (1 - 0.31 * this.water));
    const $ = this.phase,
      R = Math.sin($),
      p = Math.cos(2 * $) * -0.5 + 0.5;
    this.root.rotation.y = this.facing;
    this.root.position.y = riding
      ? 0.278
      : -0.56 * this.water + 0.064 * Math.sin(n * 5) * this.water;
    this.root.rotation.z = this.lean * 0.44;
    this.hips.position.y =
      0.789 +
      S * (0.097 * p - 0.059) * run +
      0.022 * breath * y -
      0.13 * this.dodge -
      0.051 * draw -
      0.37 * hurt;
    this.hips.position.x = 0.024 * R * S + 0.021 * y * Math.sin(n * 1.48);
    this.hips.rotation.y = -R * 0.115 * S;
    this.chest.rotation.set(
      (riding ? 0.25 : 0) +
        0.139 * S +
        0.102 * this.aim +
        0.157 * collect +
        0.43 * this.dodge +
        0.26 * swim * S +
        0.079 * draw +
        0.018 * breath * y -
        0.44 * recoil -
        0.67 * hurt,
      twist +
        0.19 * slash +
        (0.227 - 0.11 * ready) * R * S -
        0.33 * draw +
        glance * 0.36,
      -0.075 * S * Math.cos($) + this.lean * 0.67,
      "YXZ",
    );
    this.head.rotation.set(
      -0.187 - 0.087 * y - 0.121 * S + 0.041 * Math.sin(n * 1.73),
      neck - 0.067 * R * S + glance + 0.137 * draw,
      0.055 * Math.sin(n * 1.49) - this.lean * 0.56,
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
      Q.rotation.z = riding ? H * 0.34 : H * (0.027 + 0.15 * this.dodge);
      Q.rotation.x = riding
        ? -1.42
        : -0.058 -
          S * ((0.65 * U + 0.39 * O + 0.072) * run + 0.33 * U * swim) -
          0.57 * this.dodge * H;
      oe.rotation.x = riding
        ? 1.34
        : 0.101 +
          S * (0.17 + 1.04 * O) * run +
          0.49 * this.dodge +
          0.18 * this.water;
      je.rotation.x = riding
        ? 0.15
        : -0.051 + S * (0.22 * U - 0.31 * O) + 0.21 * this.dodge;
      const swingX = riding
        ? -1.05
        : U * S * 0.69 + 0.074 * breath * y + 0.26 * this.dodge;
      const swingBend = riding
        ? -0.53
        : -0.24 - 0.75 * S - 0.14 * O * S - 0.055 * breath;
      const stroke = swim * S;
      Z.rotation.set(
        swingX * (1 - stroke) + stroke * (0.21 - 0.92 * U),
        0,
        H *
          (0.111 +
            0.058 * S +
            0.83 * stroke * (0.76 + 0.24 * Math.cos($)) +
            0.049 * y * breath),
        "YXZ",
      );
      ee.rotation.set(swingBend + 0.55 * stroke, 0, 0);
      if (E) {
        // Reach back, draw at the hip, then swing the forearm up. Reverse
        // exactly the same path when the last shot or pickup finishes.
        Z.rotation.x +=
          (-0.23 -
            0.39 * this.aim +
            S * 0.096 * R +
            0.14 * collect -
            Z.rotation.x) *
            ready +
          0.81 * draw;
        Z.rotation.z += 0.39 * draw + 0.085 * ready;
        ee.rotation.x +=
          (-1.09 +
            0.218 * this.aim -
            recoil +
            0.075 * collect -
            ee.rotation.x) *
            ready -
          0.48 * draw;
        Z.rotation.y = ((g - twist) * 0.66 + slash * 0.63) * ready;
        this.gun.rotation.set(
          -(Z.rotation.x + ee.rotation.x + this.chest.rotation.x) +
            0.12 * (1 - this.aim) +
            0.29 * collect +
            1.04 * draw -
            (this.weapon === "maul" ? 1.2 * Math.sin(Math.PI * swing) : 0),
          ((g - twist) * 0.34 + slash * 0.5) * ready,
          draw * -0.63 + (this.weapon === "blade" ? -0.81 * slash : 0),
          "YXZ",
        );
        this.gun.position.z = 0.046 - recoil * 0.55;
      } else if (collect > 0) {
        Z.rotation.x += (-0.72 - Z.rotation.x) * collect;
        Z.rotation.y = 0.72 * collect;
        ee.rotation.x += (-0.64 - ee.rotation.x) * collect;
        Z.rotation.z -= collect * 0.32;
      }
    }
    const blade = this.weapon === "blade",
      hammer = this.weapon === "maul";
    const release =
      (blade && !chop) ||
      riding ||
      Math.abs(g) > 1.76 ||
      this.dodge > 0.52 ||
      (hand?.item === "gun" &&
        v > 0.67 &&
        t.swingType === 2 &&
        t.cycle > 0.166);
    this.brace += ((release ? 0 : ready) - this.brace) * d(24);
    if (ready > 0.02 && this.weapon) {
      const brace = Math.min(ready, this.brace);
      const hold = 1 - this.aim;
      // Move both hands between low carry, shoulder fire and a downward
      // sweeping collection stance. Recoil drives the grip back into the body.
      const yaw = (g - twist) * 0.84;
      const lift = collect
        ? 0.369 - 0.105 * this.suction + 0.047 * Math.sin(n * 7) * this.suction
        : 0.433 - 0.105 * this.hipFire - 0.131 * hold - 0.043 * this.pump;
      if (blade || hammer) {
        const heavy = chop || strokeType === 3;
        palm.set(
          0.185 + 0.215 * slash,
          heavy ? 0.33 + 0.24 * cut : 0.296 + 0.09 * slash,
          0.296 + 0.064 * cut,
        );
        tool.rotation.set(
          heavy ? -1.05 * cut + 0.65 * slash : -0.25 + 0.39 * slash,
          yaw + 1.24 * slash,
          chop ? -0.17 : 0.79 * (strokeType === 1 ? 1 : -1),
          "YXZ",
        );
        if (strokeType === 3 && !hammer)
          this.chest.rotation.y += Math.PI * 2 * (1 - swing) * swing;
      } else {
        const sweep = this.suction * Math.sin(n * 4.1) * 0.158;
        palm.set(
          0.084 + 0.079 * Math.sin(yaw) + 0.056 * hold + 0.049 * this.hipFire,
          lift + 0.026 * S * R + 0.029 * recoil,
          0.269 - 0.24 * recoil - 0.044 * hold,
        );
        tool.rotation.set(
          -this.chest.rotation.x +
            0.34 * collect +
            0.105 * this.suction +
            0.42 * hold -
            0.73 * recoil -
            0.197 * this.pump,
          yaw + sweep - this.hips.rotation.y,
          -0.07 +
            0.16 * hold -
            0.09 * collect -
            0.162 * this.hipFire +
            0.104 * this.pump,
          "YXZ",
        );
      }
      // The right hand sets the weapon pose. The second hand finds its
      // front grip instead of mirroring the trigger hand.
      const weight = ready * ready;
      reach(this.arms[1], palm, 1, weight);
      grip.set(
        collect ? -0.128 : blade || hammer ? -0.034 : -0.082,
        blade || hammer ? 0 : -0.066,
        blade ? 0.08 : hammer ? 0.17 : 0.16 - 0.089 * this.pump,
      );
      grip.applyQuaternion(tool.quaternion).add(palm);
      reach(this.arms[0], grip, -1, brace * weight);
      const { shoulder, elbow } = this.arms[1];
      jointQ
        .copy(shoulder.quaternion)
        .multiply(elbow.quaternion)
        .invert()
        .multiply(tool.quaternion);
      this.gun.quaternion.slerp(jointQ, weight);
      this.gun.position.set(
        0.027 * (1 - ready),
        -0.283 + 0.016 * ready,
        this.gun.position.z * (1 - ready),
      );
    }
    this.ponytail.rotation.x +=
      0.38 * this.dodge + 0.11 * S * Math.cos($ * 2 - 0.47);
    this.scarf.rotation.z += this.lean * 0.69 + 0.32 * this.dodge;
    if (blade && ready < 1) {
      // Draw the short hilt first, then reveal the blade along the scabbard.
      this.gun.rotateX(-1.47 * draw * (1 - ready));
      this.gun.rotateY(0.51 * draw);
    }
    this.gun.visible = !!this.weapon && progress > 0.045;
    this.gun.scale.setScalar(0.522 * Math.min(1, ready * 1.38));
    if (blade) this.gun.scale.z *= 0.28 + 0.72 * ready;
  }
}
export { Pilot };
