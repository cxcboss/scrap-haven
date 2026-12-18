import { weapons } from "./equipment.js";
import { offset } from "./planet.js";

// Project every sample from the world, keeping sparks and sweeps attached as the camera moves.
export class Impacts {
  effects = [];
  add(from, hit) {
    const duration = hit.special
      ? 0.43
      : weapons[hit.id].type === 0
        ? 0.34
        : hit.id === "arc"
          ? 0.24
          : 0.18;
    const bolt = Array.from({ length: 9 }, () => Math.random() - 0.5);
    this.effects.push({
      ...hit,
      from: { x: from.x, z: from.z },
      life: duration,
      duration,
      bolt,
    });
    if (this.effects.length > 80) this.effects.shift();
  }
  draw(ctx, view, game, dt) {
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const project = (p, height) => view.screen(p.x, p.z, height);
    function stroke(points, color, width, alpha = 1) {
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      for (const p of points) ctx.lineTo(p.x, p.y);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    }
    function glow(points, color, width, opacity) {
      stroke(points, color, width * 3.4, opacity * 0.16);
      stroke(points, color, width * 1.7, opacity * 0.75);
      stroke(points, "#fffced", width * 0.64, opacity);
    }
    for (const effect of this.effects) {
      effect.life -= dt;
      if (effect.life <= 0) continue;
      const { from, to, id, angle, bolt, ally } = effect;
      const item = weapons[id],
        t = 1 - effect.life / effect.duration,
        alpha = 1 - t * t;
      const width =
        (effect.special ? 1.54 : effect.counter ? 1.23 : 1) *
        Math.max(1.7, view.px * (ally ? 0.071 : 0.113));
      const height = ally ? 0.64 : game.driving ? 1.76 : 1.26;
      const origin = project(from, height),
        end = project(to, 0.92);
      if (!origin.visible) continue;
      if (item.type === 0) {
        const points = [];
        for (let i = 0; i <= 36; i++) {
          const u = i / 36;
          const theta =
            id === "blade"
              ? effect.special
                ? angle + 6.283 * (t * 1.34 + u * 0.88)
                : effect.stroke === 2
                  ? angle + (u - 0.5) * 0.41
                  : angle +
                    (effect.stroke === 1 ? -1 : 1) *
                      (-1.55 + 2.97 * (t * 0.48 + u * 0.52))
              : u * 6.283;
          const d =
            (effect.reach || item.range) *
            (id === "maul" ? Math.sqrt(t) : 0.63 + 0.37 * Math.sin(u * 2.7));
          points.push(
            project(
              offset(from, d, theta),
              id === "maul"
                ? 0.12
                : effect.stroke === 2
                  ? 0.12 + (1 - u) * 2.26
                  : effect.stroke === 1
                    ? 1.53 - u
                    : 0.43 + u,
            ),
          );
        }
        glow(points, item.color, width * (2 - t), alpha);
        if (id === "maul")
          for (let i = 0; i < 12; i++) {
            const a = i * 0.524;
            stroke(
              [
                project(
                  offset(from, (effect.reach || item.range) * t * 0.5, a),
                  0.16,
                ),
                project(offset(from, (effect.reach || item.range) * t, a), 0.3),
              ],
              "#ffdc70",
              width * 0.51,
              alpha,
            );
          }
      } else if (item.type === 2) {
        const points = [origin];
        if (id === "arc")
          for (let i = 1; i < 9; i++) {
            const n = i / 9,
              j = bolt[i] * view.px * 0.57 * Math.cos(t * 7);
            points.push({
              x: origin.x + (end.x - origin.x) * n + j,
              y:
                origin.y +
                (end.y - origin.y) * n +
                bolt[i - 1] * view.px * 0.48,
            });
          }
        points.push(end);
        glow(points, item.color, width * (id === "rail" ? 2 : 1), alpha);
        if (id === "rail") {
          const dir = Math.atan2(end.y - origin.y, end.x - origin.x);
          for (const s of [-1, 1]) {
            const x = -Math.sin(dir) * s * width * (2 + t * 3),
              y = Math.cos(dir) * s * width * (2 + t * 3);
            stroke(
              points.map((p) => ({ x: p.x + x, y: p.y + y })),
              item.color,
              1.6,
              alpha,
            );
          }
        }
      } else {
        const muzzle = project(offset(from, 1.09, angle), height);
        for (let i = 0; i < 8; i++) {
          const a = i * 0.785 + t * 0.61,
            radius = width * (i % 2 ? 1.9 : 3.8) * (1.54 - t);
          glow(
            [
              muzzle,
              {
                x: muzzle.x + radius * Math.cos(a),
                y: muzzle.y + radius * Math.sin(a),
              },
            ],
            item.color,
            width * 0.69,
            alpha,
          );
        }
      }
    }
    for (const shot of game.shots) {
      const tail = offset(shot, shot.bad ? 0.52 : 1.06, shot.rot + Math.PI);
      if (shot.bad) {
        ctx.globalAlpha = 1;
        const a = project(tail, shot.y),
          b = project(shot, shot.y);
        ctx.strokeStyle = "#ffce8699";
        ctx.lineWidth = 1.83;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        continue;
      }
      const color = shot.volley
        ? "#ffae29"
        : weapons[shot.weapon]?.color || "#ffc76b";
      glow(
        [project(tail, shot.y), project(shot, shot.y)],
        color,
        view.px * (shot.heavy ? 0.145 : 0.065),
        0.85,
      );
    }
    ctx.restore();
    this.effects = this.effects.filter((e) => e.life > 0);
  }
}
