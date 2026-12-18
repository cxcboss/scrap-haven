import { distance, bearing, offset, step } from "./planet.js";
function findPath(e, t, s, n = 0.415) {
  const r = s.filter((b) => distance(b, e) < distance(e, t) + b.r + 9),
    o = (b, g = n) =>
      !r.some((y) => Math.abs(y.z - b.z) < y.r + g && distance(y, b) < y.r + g);
  function a(b, g) {
    const y = distance(b, g),
      S = bearing(b, g),
      $ = Math.ceil(y / 0.237);
    for (let R = 1; R <= $; R++)
      if (!o(offset(b, (R * y) / $, S))) return false;
    return true;
  }
  if (a(e, t)) return [t];
  let i = {
      ...e,
      g: 0,
      f: 0,
      i: 0,
      j: 0,
    },
    c = i;
  const d = [i],
    u = new Map([[0, 0]]),
    v = 0.672;
  for (let b = 0; d.length && b < 1400; b++) {
    let g = 0;
    for (let $ = 1; $ < d.length; $++) d[$].f < d[g].f && (g = $);
    const y = d.splice(g, 1)[0],
      S = distance(t, y);
    if ((S < distance(t, c) && (c = y), S < 1.14 && a(y, t))) {
      c = {
        ...t,
        prev: y,
      };
      break;
    }
    if (S < 0.49) break;
    for (let $ = -1; $ <= 1; $++)
      for (let R = -1; R <= 1; R++) {
        if (!$ && !R) continue;
        const p = {
            i: y.i + $,
            j: y.j + R,
            g: y.g + ($ * R ? 1.414 : 1) * v,
            prev: y,
          },
          E = p.i * 1e3 + p.j;
        u.get(E) <= p.g ||
          (Object.assign(p, step(e, p.i * v, p.j * v)),
          !(!o(p) || (y !== i && !a(y, p))) &&
            ((p.f = p.g + distance(p, t) * 1.14), d.push(p), u.set(E, p.g)));
      }
  }
  let k = [];
  for (let b = c; b && b.prev;) {
    k.unshift({
      x: b.x,
      z: b.z,
    });
    let g = b.prev;
    for (; g.prev && a(g.prev, b);) g = g.prev;
    b = g;
  }
  return k;
}
export { findPath };
