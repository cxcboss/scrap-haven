import { clamp, distance, bearing, offset } from "./planet.js";
import { troops, linkedGuards, captains } from "./army.js";
const tau = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
function circle(c, x, y, r, fill) {
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fillStyle = fill;
  c.fill();
}
function line(c, x, y, a, b, ink, w = 2) {
  c.strokeStyle = ink;
  c.lineWidth = w;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(a, b);
  c.stroke();
}
// A small, heading-up scope. Use the same geodesics as movement, so contacts
// do not jump to the opposite side at the edge of the map.
export function radar(canvas, game) {
  const c = canvas.getContext("2d"),
    p = game.player;
  c.clearRect(0, 0, 160, 160);
  c.save();
  c.translate(80, 80);
  circle(c, 0, 0, 80, "#0a2534");
  for (let i = 0; i <= 4; i++) {
    c.strokeStyle = "#a2f5ec33";
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(0, 0, 19 * i, 0, tau);
    c.stroke();
  }
  line(c, -80, 0, 80, 0, "#9be5cd38");
  line(c, 0, -80, 0, 80, "#9be5cd38");
  function draw(q, color, size, range = 24, kind = "dot") {
    const d = distance(q, p);
    if (d > range) return;
    const theta = bearing(p, q) - p.heading,
      r = Math.min(70, d * 3.27),
      x = Math.sin(theta) * r,
      y = Math.cos(theta) * r;
    if (kind === "water") {
      circle(c, x, y, size * 2.36, "#32b5ef44");
      return;
    }
    if (kind === "pin") {
      c.save();
      c.translate(x, y);
      c.rotate(0.785);
      c.fillStyle = color;
      c.fillRect(-size, -size, 2 * size, 2 * size);
      c.restore();
      return;
    }
    circle(c, x, y, size, color);
  }
  for (const o of game.caches) {
    draw(o, "", 5.2, 23, "water");
    if (!o.taken) draw(o, "#53f4ff", 4.4, 23, "pin");
  }
  for (const o of game.piles)
    if (!o.empty && Math.abs(o.z - p.z) < 23) draw(o, "#72bc95", 2.86, 21);
  if (game.home()) draw(game.home(), "#fffac6", 5, Infinity, "pin");
  for (const o of game.enemies)
    draw(o, o.boss ? "#ffa25a" : "#ff5464", o.boss ? 7 : 4.76, 28);
  if (game.raid) {
    if (game.raid.left && game.raid.next < 5) {
      const site = offset(game.home(), 12, game.raid.bearing);
      draw(site, "#ff785daa", 5 + Math.sin(game.time * 8) * 2, Infinity, "pin");
    }
    for (const u of game.enemies)
      if (u.wave && u.kind === "mortar")
        draw(u, "#ed8dff", 4.8, Infinity, "pin");
  }
  if (game.marker && !game.raid)
    draw(game.marker, "#ffd45c", 4.81, Infinity, "pin");
  c.rotate(-p.rot + p.heading + Math.PI);
  c.fillStyle = "white";
  c.beginPath();
  c.moveTo(0, -13);
  c.lineTo(9, 9);
  c.lineTo(0, 5);
  c.lineTo(-9, 9);
  c.closePath();
  c.fill();
  c.restore();
}
export class Signals {
  bits = [];
  add(kind, p, other) {
    const duration = {
      dash: 0.27,
      wake: 0.23,
      hit: 0.18,
      pop: 0.36,
      nova: 0.69,
      parry: 0.55,
      mend: 0.4,
      fuse: 0.28,
      slam: 0.4,
      absorb: 0.53,
    }[kind];
    if (!duration) return;
    this.bits.push({
      kind,
      x: p.x,
      z: p.z,
      y: p.boss ? 1.6 : 0.86,
      heavy: p.heavy,
      t: 0,
      duration,
      angle: typeof other === "number" ? other : p.rot,
      other,
      phase: Math.random() * tau,
    });
    if (this.bits.length > 64) this.bits.shift();
  }
  draw(ctx, v, game, dt, tr) {
    const player = game.player,
      k = v.px;
    const project = (q, h = 0.05) => v.screen(q.x, q.z, h);
    const drawRing = (q, r, col, width, fill) => {
      const a = project(q);
      ctx.beginPath();
      ctx.ellipse(a.x, a.y, r * k, r * k * Math.sin(v.tilt), 0, 0, tau);
      ctx.lineWidth = width;
      ctx.strokeStyle = col;
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      ctx.stroke();
    };
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const u of game.enemies) {
      if (Math.abs(u.z - player.z) > 28) continue;
      const a = project(u);
      if (!a.visible) continue;
      if (u.boss && u.shieldUntil > game.time) {
        const center = project(u, 1.93);
        for (const guard of linkedGuards(game, u)) {
          const source = project(guard, 1.12);
          line(ctx, center.x, center.y, source.x, source.y, "#5f34cbbb", 6);
          line(ctx, center.x, center.y, source.x, source.y, "#f1caff", 2.2);
          drawRing(guard, 1.1, "#f3afff", 2, "#8b32ff55");
          const q = (v.time * 1.36) % 1;
          circle(
            ctx,
            mix(source.x, center.x, q),
            mix(source.y, center.y, q),
            4,
            "#fffafc",
          );
        }
      }
      const marked = game.focusId === u.id && game.time < game.markTime;
      if (marked) {
        const b = project(u, u.boss ? 2.07 : 1.06),
          size = k * (u.boss ? 1.94 : 1.02);
        ctx.strokeStyle = "#ffe670";
        ctx.lineWidth = 3;
        for (let i = 0; i < 4; i++) {
          const r = 0.5 * Math.PI * i + v.time * 1.85;
          ctx.beginPath();
          ctx.arc(b.x, b.y, size, r, r + 0.66);
          ctx.stroke();
        }
        ctx.font = "bold 13px sans-serif";
        ctx.fillStyle = "#fff5c2";
        ctx.textAlign = "center";
        ctx.strokeStyle = "#281933";
        ctx.lineWidth = 4;
        const txt = u.boss
          ? tr(...captains[u.zone])
          : tr(troops[u.kind].name, troops[u.kind].en);
        ctx.strokeText(txt, b.x, b.y - size - 13);
        ctx.fillText(txt, b.x, b.y - size - 13);
      }
      if (u.kind === "captain") drawRing(u, 1.25, "#ff577b", 2, "#d92a4a33");
      if (u.rallied) drawRing(u, 0.48, "#ff805873", 1.5);
      if (u.charge <= 0 || !u.lock) continue;
      const progress = 1 - u.charge / u.windup;
      if (u.kind === "crab" || u.kind === "bulwark") {
        drawRing(
          u,
          u.radius,
          "#ff7155",
          2,
          "rgba(255,47,23," + (0.11 + 0.19 * progress) + ")",
        );
        drawRing(u, u.radius * progress, "#ffdf98", 1.7);
      } else if (u.kind === "lancer") {
        const b = project(u.lock);
        ctx.save();
        ctx.translate(a.x, a.y);
        ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x));
        const len = Math.hypot(a.x - b.x, a.y - b.y),
          w = k * 0.73;
        ctx.fillStyle = "#f61e394f";
        ctx.fillRect(0, -w, len, w * 2);
        ctx.fillStyle = "#ff62266b";
        ctx.fillRect(0, -w, len * progress, w * 2);
        for (const h of [-w, w]) line(ctx, 0, h, len, h, "#ffcc80", 1.7);
        for (let x = (v.time * 67) % 30; x < len - 10; x += 30)
          for (const h of [-1, 1])
            line(ctx, x, h * w * 0.41, x + 8, 0, "#fff1bd", 2.5);
        ctx.restore();
      } else {
        const b = project(u.lock, 0.85),
          c = project(u, 1.07);
        line(ctx, c.x, c.y, b.x, b.y, "#ff294d45", 6);
        ctx.setLineDash([7, 6]);
        line(ctx, c.x, c.y, b.x, b.y, "#ff3754", 2.1);
        ctx.setLineDash([]);
        circle(ctx, b.x, b.y, 4, "#fff8af");
      }
    }
    for (const q of game.hazards) {
      const a = project(q);
      if (!a.visible) continue;
      const t = 1 - q.time / q.lifetime;
      drawRing(q, q.r, "#ffe3a0", 2.5, "#f0253752");
      drawRing(q, q.r * t, "#ff655b", 2, "#fb2b47a9");
      if (q.artillery) {
        const b = project(q.origin, 1.82),
          x = mix(b.x, a.x, t),
          y = mix(b.y, a.y, t) - 4 * k * Math.sin(Math.PI * t);
        circle(ctx, x, y, k * 0.36, "#fe7d5459");
        circle(ctx, x, y, k * 0.207, "#ff476b");
        circle(ctx, x, y, k * 0.113, "#fff2a0");
        const r = k * (1.34 - t * 0.51);
        line(ctx, a.x, a.y - r * 0.43, a.x, a.y + r * 0.12, "#fffadb", 3);
        circle(ctx, a.x, a.y + r * 0.34, 2.1, "#fffadb");
      }
    }
    if (game.mods.shield && player.shieldWait === 0)
      drawRing(player, 1.07, "#8bfaff", 2.6, "#66daff24");
    if (game.raid?.left && game.raid.next < 5) {
      const q = offset(game.home(), 9.86, game.raid.bearing),
        a = project(q, 1.42);
      const x = clamp(a.x, 41, v.w - 41),
        y = clamp(a.y, 110, v.h - 128);
      ctx.fillStyle = "#541934ed";
      ctx.beginPath();
      ctx.roundRect(x - 26, y - 14, 52, 28, 12);
      ctx.fill();
      ctx.font = "900 14px sans-serif";
      ctx.fillStyle = "#ffce84";
      ctx.textAlign = "center";
      ctx.fillText("⚠ " + Math.ceil(game.raid.next), x, y + 5);
    }
    for (const b of this.bits) {
      b.t += dt;
      if (b.t > b.duration) continue;
      const a = project(b, b.y),
        u = b.t / b.duration;
      if (!a.visible) continue;
      ctx.globalAlpha = (1 - u) ** 0.67;
      if (b.kind === "dash" || b.kind === "wake") {
        for (const h of [-1, 1]) {
          const t = project(offset(b, 0.36, b.angle + h * 1.57), 0.64);
          const e = project(offset(player, 0.37, b.angle + h * 1.57), 0.58);
          line(ctx, t.x, t.y, e.x, e.y, "#17dec986", k * 0.32 * (1 - u));
          line(ctx, t.x, t.y, e.x, e.y, "#caffff", k * 0.074 * (1 - u));
        }
      } else if (b.kind === "mend") {
        const dest = project(b.other, 1);
        line(ctx, a.x, a.y, dest.x, dest.y, "#2dff99aa", 6);
        line(ctx, a.x, a.y, dest.x, dest.y, "#eafff4", 2);
        circle(ctx, mix(a.x, dest.x, u), mix(a.y, dest.y, u), 4.5, "#b7ffbe");
      } else if (["nova", "parry", "slam", "fuse", "absorb"].includes(b.kind)) {
        const r =
          { nova: b.other, parry: 3.2, slam: 2.72, fuse: 3, absorb: 1.69 }[
            b.kind
          ] * Math.sqrt(u);
        drawRing(
          b,
          r,
          b.kind === "slam" ? "#ff926a" : "#defff4",
          3 + k * 0.19 * (1 - u),
          "#68fbff44",
        );
        if (b.kind === "nova") drawRing(b, r * 0.83, "#fff385", 5);
      } else {
        const large = b.kind === "pop" || b.heavy;
        for (let i = 0; i < (large ? 13 : 7); i++) {
          const theta = i * 2.4 + b.phase,
            len = k * (large ? 1.53 : 0.81) * (i % 2 ? 0.46 : 1);
          const dx = Math.cos(theta) * len,
            dy = Math.sin(theta) * len;
          const r = 0.34 + u * 0.89;
          line(
            ctx,
            a.x + u * dx,
            a.y + u * dy,
            a.x + r * dx,
            a.y + r * dy,
            b.heavy ? "#99ffff" : i % 2 ? "#ffad3c" : "#fff9ad",
            (large ? 5 : 3) * (1 - u) + 0.56,
          );
        }
        circle(ctx, a.x, a.y, k * (large ? 0.31 : 0.16) * (1 - u), "#fffcce");
      }
    }
    this.bits = this.bits.filter((b) => b.t < b.duration);
    ctx.restore();
  }
}
