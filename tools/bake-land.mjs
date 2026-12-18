// Rebuild the static terrain textures with Node and @napi-rs/canvas.
// Run from the repository root after editing terrain masks or vegetation.
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { planetRadius, rng } from "../src/planet.js";
import { paintSample } from "../src/landscape.js";
import { generateWorld } from "../src/world.js";
const { createCanvas } = createRequire(import.meta.url)("@napi-rs/canvas");
function canvas(width, height) {
  const image = createCanvas(width, height);
  image.width = width;
  image.height = height;
  return image.getContext("2d");
}
function paintMaps(decor) {
  const w = 3840,
    h = w / 2;
  const main = canvas(w, h),
    aux = canvas(w, h);
  const color = main.createImageData(w, h),
    mask = aux.createImageData(w, h);
  const sx = new Float64Array(w),
    cy = new Float64Array(w);
  for (let i = 0; i < w; i++) {
    const a = ((i + 0.5) / w - 0.5) * Math.PI * 2;
    sx[i] = Math.sin(a);
    cy[i] = Math.cos(a);
  }
  for (let j = 0; j < h; j++) {
    const a = ((j + 0.5) / h - 0.5) * Math.PI;
    const z = planetRadius * Math.sin(a),
      radius = planetRadius * Math.cos(a);
    for (let i = 0; i < w; i++) {
      paintSample(
        sx[i] * radius,
        cy[i] * radius,
        z,
        a * planetRadius,
        color.data,
        mask.data,
        4 * (j * w + i),
      );
    }
  }
  main.putImageData(color, 0, 0);
  aux.putImageData(mask, 0, 0);
  // Feather a little leaf litter and soil into the permanent scenery.
  // Only static landmarks go in this map. Buildings and heaps can move.
  for (const obj of decor) {
    if (!obj.r || obj.kind === "flag") continue;
    const radius = (w * (obj.r + 0.87) * 1.24) / (2 * Math.PI * planetRadius);
    const x = w * (obj.x / (2 * Math.PI * planetRadius) + 0.5);
    const y = h * (obj.z / (Math.PI * planetRadius) + 0.5);
    const aspect = 1 / Math.max(0.1, Math.cos(obj.z / planetRadius));
    // Repeat any footprint that straddles the texture seam.
    const edge = aspect * radius;
    for (
      let center = x + edge > w ? x - w : x;
      center <= w + edge;
      center += w
    ) {
      main.save();
      main.translate(center, y);
      main.scale(aspect, 1);
      const shade = main.createRadialGradient(0, 0, 0, 0, 0, radius);
      shade.addColorStop(0, "#472a36af");
      shade.addColorStop(0.29, "#66472c73");
      shade.addColorStop(0.71, "#8a661a23");
      shade.addColorStop(1, "#99852400");
      main.fillStyle = shade;
      main.fillRect(-radius, -radius, radius * 2, radius * 2);
      main.restore();
    }
  }
  return [main.canvas, aux.canvas];
}

// Tileable hand-shaped strokes. Red holds curved grass blades, green holds
// grit and tiny stones, blue holds the fine variation used to break up contours.
function surfaceStrokes() {
  const n = 512,
    random = rng(72513),
    ctx = canvas(n, n);
  const pixels = ctx.createImageData(n, n);
  for (let i = 0; i < n * n; i++) {
    const value = random();
    pixels.data[4 * i] = 127;
    pixels.data[4 * i + 1] = 127;
    pixels.data[4 * i + 2] = value * 255;
    pixels.data[4 * i + 3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);
  const layer = canvas(n, n);
  function stamp(x, y, angle, draw) {
    x = (x + n) % n;
    y = (y + n) % n;
    for (let u = x > n - 16 ? -n : 0; u <= (x < 16 ? n : 0); u += n) {
      for (let v = y > n - 16 ? -n : 0; v <= (y < 16 ? n : 0); v += n) {
        layer.setTransform(1, 0, 0, 1, x + u, y + v);
        layer.rotate(angle);
        draw();
      }
    }
  }
  for (let pass = 0; pass < 2; pass++) {
    layer.resetTransform();
    layer.fillStyle = "#808080";
    layer.fillRect(0, 0, n, n);
    for (let i = 0; i < (pass ? 1520 : 1350); i++) {
      const x = random() * n,
        y = random() * n,
        dir = Math.sin(y * 0.064) + Math.sin(x * 0.042) * 0.73;
      const count = pass ? 1 : 1 + Math.floor(random() * 4);
      const bright = random() < 0.55;
      for (let j = 0; j < count; j++) {
        const len = 2 + random() ** 2 * 6,
          wide = 0.66 + random() * 0.89;
        const strength = 0.24 + random() * 0.68;
        layer.fillStyle = bright
          ? "rgba(255,255,255," + strength + ")"
          : "rgba(0,0,0," + strength + ")";
        stamp(
          x + j * 2.2,
          y + random() * 3,
          dir + (random() - 0.5) * 1.7,
          () => {
            layer.beginPath();
            if (pass) layer.ellipse(0, 0, len * 0.49, wide, 0, 0, Math.PI * 2);
            else {
              layer.moveTo(0, 0);
              layer.quadraticCurveTo(-wide, -len * 0.67, wide * 1.6, -len);
              layer.quadraticCurveTo(wide, -len * 0.55, wide, 0.1);
            }
            layer.fill();
          },
        );
      }
    }
    const strokes = layer.getImageData(0, 0, n, n).data;
    for (let i = 0; i < strokes.length; i += 4)
      pixels.data[i + pass] = strokes[i];
  }
  ctx.putImageData(pixels, 0, 0);
  return ctx.canvas;
}

const [color, mask] = paintMaps(generateWorld().decor);
writeFileSync("assets/land-v5.webp", color.toBuffer("image/webp", 91));
writeFileSync("assets/shore-v5.png", mask.toBuffer("image/png"));
writeFileSync(
  "assets/strokes-v5.webp",
  surfaceStrokes().toBuffer("image/webp", 94),
);
