const Rt = (e) => 10 ** (e / 20),
  ta = [
    "vac",
    "coin",
    "gravel",
    "motor",
    "hatch",
    "pulse",
    "snap",
    "build",
    "crash",
    "win",
    "creature",
    "alert",
    "enemy",
    "hurt",
    ...["step", "grab", "fire", "clank", "splash"].flatMap((e) => [
      e + "0",
      e + "1",
      e + "2",
    ]),
  ],
  ia = async (e) => {
    const t = await fetch("./audio/" + e + ".mp3");
    if (!t.ok) throw Error(e);
    return t.arrayBuffer();
  };
class Sound {
  constructor(t) {
    this.opts = t;
    this.buffers = {};
    this.last = {};
    this.indices = {};
    this.battle = false;
  }
  start() {
    if (this.ctx) {
      this.ctx.state !== "running" && this.ctx.resume();
      return;
    }
    const t = window.AudioContext || window.webkitAudioContext;
    if (!t) return;
    const s = (this.ctx = new t());
    s.resume();
    const n = s.createDynamicsCompressor();
    n.threshold.value = -8;
    n.ratio.value = 9;
    n.attack.value = 0.004;
    n.release.value = 0.13;
    n.knee.value = 6;
    n.connect(s.destination);
    const r = (a, i) => {
      const c = s.createGain();
      return ((c.gain.value = Rt(i)), c.connect(a), c);
    };
    this.music = r(n, -7);
    this.fx = r(n, -1);
    this.ui = r(n, -3);
    this.duck = r(this.music, 0);
    this.extra = r(this.duck, -88);
    this.mix();
    const o = async (a) =>
      (this.buffers[a] = await s.decodeAudioData(await ia(a)));
    for (const a of ta) o(a).catch(() => {});
    Promise.all(["orbit", "rush"].map(o))
      .then((a) => {
        const i = s.currentTime + 0.135;
        for (let c = 0; c < 2; c++) {
          const d = s.createBufferSource();
          d.buffer = a[c];
          d.loop = true;
          d.connect(c ? this.extra : this.duck);
          d.start(i);
        }
      })
      .catch(() => {});
  }
  mix() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime,
      s = this.opts;
    this.music.gain.setTargetAtTime(
      s.music ? Rt(this.paused ? -15 : this.battle ? -8 : -6) : 0,
      t,
      0.119,
    );
    this.fx.gain.setTargetAtTime(
      s.sound && !this.paused ? Rt(-1.7) : 0,
      t,
      0.022,
    );
    this.ui.gain.setTargetAtTime(s.sound ? Rt(-3) : 0, t, 0.022);
    this.extra.gain.setTargetAtTime(this.battle ? Rt(-1) : 0, t, 0.341);
  }
  punch(kind) {
    if (!this.ctx || !this.opts.sound) return;
    const c = this.ctx,
      t = c.currentTime;
    if (t - (this.last[kind] ?? -1) < 0.074) return;
    this.last[kind] = t;
    const [hi, lo, d, volume] = {
      charge: [123, 947, 0.4, 0.115],
      warp: [1281, 89, 0.65, 0.135],
      arrival: [336, 1008, 0.29, 0.113],
      hit: [176, 56, 0.096, 0.14],
      heavy: [209, 39, 0.19, 0.25],
      bow: [579, 101, 0.123, 0.053],
      mortar: [149, 57, 0.27, 0.22],
      nova: [233, 33, 0.41, 0.31],
      dash: [544, 94, 0.165, 0.091],
      parry: [452, 1256, 0.16, 0.119],
    }[kind];
    const v = c.createGain(),
      tone = c.createOscillator();
    tone.type = kind === "hit" ? "triangle" : "sine";
    tone.frequency.setValueAtTime(hi, t);
    tone.frequency.exponentialRampToValueAtTime(lo, t + d);
    v.gain.setValueAtTime(0.0001, t);
    v.gain.exponentialRampToValueAtTime(volume, t + 0.007);
    v.gain.exponentialRampToValueAtTime(0.0001, t + d);
    tone.connect(v).connect(this.fx);
    tone.start(t);
    tone.stop(t + d + 0.02);
  }
  play(t, s = -4, n = 0) {
    if (!this.ctx || !this.opts.sound) return;
    const r = this.ctx,
      o = r.currentTime;
    if (o - (this.last[t] ?? -1) < (t === "grab" ? 0.042 : 0.071)) return;
    if (
      ((this.last[t] = o),
      ["step", "grab", "fire", "clank", "splash"].includes(t))
    ) {
      let d = (this.indices[t] =
        ((this.indices[t] || 0) + 1 + Math.floor(Math.random() * 2)) % 3);
      t += d;
    }
    if (!this.buffers[t]) return;
    const a = r.createBufferSource();
    a.buffer = this.buffers[t];
    a.playbackRate.value = 0.948 + Math.random() * 0.099;
    const i = r.createGain();
    i.gain.value = Rt(s - Math.random() * 1.5);
    a.connect(i);
    let c = i;
    if (
      (r.createStereoPanner &&
        n &&
        ((c = r.createStereoPanner()), (c.pan.value = n), i.connect(c)),
      c.connect(t === "snap" ? this.ui : this.fx),
      ["win", "build", "pulse", "crash", "alert"].includes(t))
    ) {
      const d = this.duck.gain;
      d.cancelScheduledValues(o);
      d.setTargetAtTime(0.52, o, 0.021);
      d.setTargetAtTime(1, o + 0.137, 0.263);
    }
    a.start();
  }
}
export { Sound };
