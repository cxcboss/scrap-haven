import { waystones, completed } from "./routes.js";
import {
  planetRadius,
  circumference,
  clamp,
  distance,
  bearing,
  offset,
  rng,
} from "./planet.js";
import { clearings } from "./world.js";
const t0 = rng(413),
  ai = Array.from(
    {
      length: 220,
    },
    () => [t0(), t0(), t0(), t0()],
  );
function drawWeather(e, t, s, n) {
  const r = t.time,
    { weather: o } = t.env;
  if ((e.save(), o !== "clear")) {
    const a = o === "rain",
      i = o === "snow";
    e.fillStyle = a ? "#3161a421" : i ? "#a8cdff21" : "#f7341214";
    e.fillRect(0, 0, t.w, t.h);
    e.lineCap = "round";
    e.strokeStyle = "#c4eaff";
    e.fillStyle = i ? "#eefaff" : "#ffbd79";
    for (let c = 0; c < Math.min(ai.length, Math.ceil(t.w * 0.22)); c++) {
      let [d, u, v, k] = ai[c],
        b = (u + r * (a ? 1.43 : 0.14) * (0.67 + v * 0.63)) % 1,
        g =
          ((((d + 1 + (a ? -r * 0.37 : Math.sin(r * 1.5 + k * 6.28) * 0.038)) %
            1) +
            1) %
            1) *
          t.w,
        y = b * t.h;
      e.globalAlpha = 0.27 + v * 0.54;
      e.beginPath();
      a
        ? ((e.lineWidth = 0.77 + k * 0.92),
          b > 0.83
            ? ((y = t.h * (0.12 + 0.88 * k)),
              e.ellipse(
                d * t.w,
                y,
                1 + (b - 0.83) * 30,
                0.6 + (b - 0.83) * 12,
                0,
                0,
                6.29,
              ),
              (e.globalAlpha = (1 - b) * 3))
            : (e.moveTo(g, y), e.lineTo(g + 2 + v * 3, y - 8 - v * 19)),
          e.stroke())
        : (e.arc(g, y, 0.74 + k * 1.96, 0, 6.29), e.fill());
    }
  }
  e.globalAlpha = 1;
  for (let a of s.piles) {
    if (
      a.empty ||
      ![2, 4].includes(a.type) ||
      Math.abs(a.z - t.focus.z) > 17 ||
      distance(t.focus, a) > 17
    )
      continue;
    const i = t.screen(a.x, a.z, 1.39 * a.s);
    if (!i.visible || i.x < 0 || i.x > t.w) continue;
    e.save();
    e.translate(i.x, i.y);
    const c = clamp(t.px / 30, 0.72, 1.56);
    e.scale(c, c);
    e.lineCap = "round";
    e.lineWidth = 3.7;
    for (let d = 0; d < 3; d++) {
      let u = (r * 0.49 + d * 0.333 + a.id * 0.31) % 1;
      e.strokeStyle = "#bddc58";
      e.globalAlpha = Math.sin(u * 3.14) * 0.71;
      let v = (d - 1) * 14 + Math.sin(r * 4 + d),
        k = -u * 28;
      e.beginPath();
      e.moveTo(v, k);
      e.bezierCurveTo(v + 9, k - 8, v - 9, k - 13, v + 1, k - 22);
      e.stroke();
      e.globalAlpha = 0.95;
      e.fillStyle = "#35292b";
      let b = 7 * r + d * 2.61,
        g = Math.sin(b * 0.56) * 28,
        y = -9 + Math.cos(b) * 10 + Math.cos(3 * b) * 3;
      e.beginPath();
      e.ellipse(g, y, 2.2, 1.55, b, 0, 6.29);
      e.fill();
      e.fillStyle = "#fff8bf";
      e.fillRect(g + 1, y - 2, 2.67, 1.26);
    }
    e.restore();
  }
  if (!n && s.pull) {
    let a = s.piles[s.pull.pile],
      i = t.screen(a.x, a.z, 0.74),
      c = t.tip,
      d = c.x - i.x,
      u = c.y - i.y,
      v = Math.hypot(d, u),
      k = r * 3.3;
    e.lineCap = "round";
    for (let b = 0; b < 8; b++) {
      let g = (b * 0.125 + k) % 1;
      e.strokeStyle = b % 2 ? "#e9fffc" : "#8bfcf9";
      e.lineWidth = 1.32 + (1 - g) * 1.41;
      e.globalAlpha = 0.89 * Math.sin(g * Math.PI);
      e.beginPath();
      for (let y = 0; y <= 9; y++) {
        let S = Math.min(1, g + y * 0.021),
          $ = S * 8.71 + b * 1.64 + r * 3.31,
          R = t.px * (1 - S),
          p = i.x + d * S + Math.cos($) * R * 0.94,
          E =
            i.y +
            u * S +
            Math.sin($) * R * 0.62 -
            Math.sin(S * Math.PI) * Math.min(39, 14 + v * 0.18);
        y ? e.lineTo(p, E) : e.moveTo(p, E);
      }
      e.stroke();
    }
    e.globalAlpha = 1;
    e.fillStyle = "#a8fff6";
    e.shadowColor = "#2bfaff";
    e.shadowBlur = 14;
    e.beginPath();
    e.arc(c.x, c.y, 4 + Math.sin(k * 8), 0, 6.29);
    e.fill();
  }
  e.restore();
}
function drawPickups(e, t, s, n) {
  if (!s.length) return;
  const r = {};
  e.save();
  for (let o = s.length - 1; o >= 0; o--) {
    const a = s[o];
    if (((a.u += n * 1.28), a.u >= 1)) {
      s.splice(o, 1);
      continue;
    }
    if (a.u < 0) continue;
    const i = document.getElementById(a.id),
      c = (r[a.id] ??= i.parentElement
        .querySelector("svg")
        .getBoundingClientRect());
    let d = a.u ** 2,
      u = a.u;
    const v = t.screen(a.x, a.z, 1.2),
      k =
        v.x * (1 - d) +
        (c.x + c.width * 0.5) * d +
        a.offset * Math.sin(u * 3.14),
      b =
        v.y * (1 - d) +
        (c.y + c.height * 0.5) * d -
        Math.sin(u * 3.14) * (89 + a.offset * 0.6),
      g = a.id === "coins",
      y = a.id === "core";
    e.save();
    e.translate(k, b);
    e.scale(0.29 + 0.71 * Math.abs(Math.cos(u * 10)), 1);
    e.fillStyle = g ? "#ffc923" : y ? "#41f6ff" : "#e6f5ff";
    e.lineWidth = 2;
    e.strokeStyle = g ? "#993e11" : "#313951";
    e.beginPath();
    let S = g ? 8 : 6;
    if (g) e.arc(0, 0, S, 0, 6.29);
    else
      for (let $ = 0; $ < 6; $++)
        e.lineTo(
          Math.cos($ * 1.047 + d * 8) * S,
          Math.sin($ * 1.047 + d * 8) * S,
        );
    e.closePath();
    e.fill();
    e.stroke();
    e.fillStyle = g ? "#ffee95" : "#2f4d64";
    e.beginPath();
    e.arc(0, 0, g ? 4 : 2.7, 0, 6.29);
    e.fill();
    e.restore();
    u + n * 1.28 >= 1 &&
      i.parentElement.animate(
        [
          {
            filter: "brightness(2.2)",
            scale: 1.12,
          },
          {
            filter: "brightness(1)",
            scale: 1,
          },
        ],
        {
          duration: 240,
        },
      );
  }
  e.restore();
}
let z0;
function Ws(e) {
  if (!z0) {
    const t = document.createElement("canvas");
    t.width = 1024;
    t.height = 512;
    const s = t.getContext("2d");
    s.drawImage(e.ground.material.map.image, 0, 0, 1024, 512);
    const pixels = s.getImageData(0, 0, 1024, 512).data;
    if (e.ground.material.map.image.width < 2) return pixels;
    z0 = pixels;
  }
  return z0;
}
function drawAtlas(e, t, s, n, r) {
  const o = Ws(t),
    a = e.getContext("2d"),
    i = 254,
    c = 270,
    d = s.player,
    u = n ? offset(d, circumference / 2, 0) : d,
    v = n ? 0 : d.heading,
    k = a.createImageData(540, 540);
  for (let y = -i; y <= i; y++)
    for (let S = -i; S <= i; S++) {
      const $ = Math.hypot(y, S) / i;
      if ($ > 1) continue;
      let R = offset(u, Math.asin($) * planetRadius, Math.atan2(S, y) + v),
        p =
          4 *
          (Math.min(511, Math.floor((0.5 + (2 * R.z) / circumference) * 512)) *
            1024 +
            Math.floor((0.5 + R.x / circumference) * 1024)),
        E = 4 * ((y + c) * 540 + S + c),
        H = 0.47 + 0.59 * Math.sqrt(1 - $ * $);
      for (let U = 0; U < 3; U++) k.data[E + U] = o[p + U] * H;
      k.data[E + 3] = 255;
    }
  a.putImageData(k, 0, 0);
  a.translate(c, c);
  const b = (y, S, $, R, p = 1) => {
    a.beginPath();
    a.arc(y, S, $, 0, 6.29);
    a.lineWidth = p;
    a.strokeStyle = R;
    a.stroke();
  };
  b(0, 0, i, "#9afefb", 3);
  b(0, 0, i + 6, "#a9fff640", 4);
  for (let y = 1; y < 4; y++)
    b(0, 0, i * Math.sin((y * Math.PI) / 8), "#fffffa2c", 1.64);
  function g(y, S, $) {
    const R = distance(u, y) / planetRadius;
    if (R > Math.PI / 2) return;
    const p = bearing(u, y) - v,
      E = Math.sin(R) * i,
      H = E * Math.sin(p),
      U = E * Math.cos(p);
    a.beginPath();
    a.arc(H, U, $, 0, 6.29);
    a.fillStyle = S;
    a.fill();
    a.lineWidth = 2.5;
    a.strokeStyle = "#352036";
    a.stroke();
    (y.boss || y.kind === "hut" || y === s.waypoint) &&
      b(H, U, $ + 4, y.boss ? "#ffdda4" : "#fff89d", 2.7);
    y.boss &&
      ((a.fillStyle = "#fff4d8"),
      a.fillRect(H - 5, U - 3, 3, 5),
      a.fillRect(H + 2, U - 3, 3, 5));
  }
  // Project the actual ground boundaries, including the narrowing at the horizon.
  a.save();
  a.setLineDash([7, 4]);
  for (const site of clearings) {
    a.beginPath();
    let drawing = false;
    for (let step = 0; step <= 64; step++) {
      const point = offset(site, site.r, (Math.PI * step) / 32);
      const arc = distance(u, point) / planetRadius;
      if (arc > Math.PI / 2) {
        drawing = false;
        continue;
      }
      const angle = bearing(u, point) - v,
        radius = i * Math.sin(arc);
      const x = Math.sin(angle) * radius,
        y = Math.cos(angle) * radius;
      if (drawing) a.lineTo(x, y);
      else a.moveTo(x, y);
      drawing = true;
    }
    a.lineWidth = 4.4;
    a.strokeStyle = "#432d36aa";
    a.stroke();
    a.lineWidth = 2.65;
    a.strokeStyle = "#fff48b";
    a.stroke();
  }
  a.restore();
  for (const y of s.piles)
    if (!y.empty && distance(y, d) < 60) g(y, "#bbdd70", 2.5);
  for (const site of waystones)
    if (site.id % 3 === 1)
      g(site, completed(s, site.wood) ? "#aeff94" : "#ffb51b", 6.4);
  for (const box of s.caches) if (!box.taken) g(box, "#58fcff", 6.1);
  for (const y of s.enemies) y.boss || g(y, "#ed5048", 4);
  for (const y of s.enemies) y.boss && g(y, "#db4037", 11);
  for (const y of s.buildings)
    g(y, y.kind === "hut" ? "#ffcf39" : "#ffedd7", y.kind === "hut" ? 9 : 4.6);
  s.vehicle && g(s.vehicle, "#fa873d", 7);
  s.waypoint && g(s.waypoint, "#fe8ade", 9);
  g(d, "white", 10);
  g(d, "#4cffff", 6);
  e.onclick = (y) => {
    const S = e.getBoundingClientRect();
    let $ = ((y.clientX - S.x) / S.width) * 540 - c,
      R = ((y.clientY - S.y) / S.height) * 540 - c;
    const p = Math.hypot($, R) / i;
    p <= 1 &&
      r({
        ...offset(u, Math.asin(p) * planetRadius, Math.atan2($, R) + v),
        r: 1,
      });
  };
}
export { drawWeather, drawPickups, drawAtlas };
