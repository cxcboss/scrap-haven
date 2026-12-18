import {
  CanvasTexture,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
} from "./engine.js";
import { planetRadius, rng } from "./planet.js";
import { paintSample } from "./landscape.js";

function canvas(width, height) {
  const image = document.createElement("canvas");
  image.width = width;
  image.height = height;
  return image.getContext("2d");
}
function texture(ctx, wrapBoth = false) {
  const map = new CanvasTexture(ctx.canvas);
  map.wrapS = RepeatWrapping;
  if (wrapBoth) map.wrapT = RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

function paintMaps(decor) {
  const w = 2048,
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
  const map = texture(main);
  map.colorSpace = SRGBColorSpace;
  return { map, mask: texture(aux) };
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
  return texture(ctx, true);
}

const groundColor = `
  #include <map_fragment>
  vec3 point=normalize(groundPos)*${planetRadius.toFixed(6)};
  vec3 blend=pow(abs(normalize(groundPos)),vec3(5.));
  blend/=blend.x+blend.y+blend.z;
  vec3 details = texture2D(strokes,point.zy*.108).rgb*blend.x
                +texture2D(strokes,point.xz*.108).rgb*blend.y
                +texture2D(strokes,point.xy*.108).rgb*blend.z;
  details-=.5;
  vec3 fields=texture2D(biomeMask,vMapUv).rgb;
  float bank=(fields.r*255.-128.)/32.;
  float grass=fields.b*(1.-fields.g);
  float detail=mix(details.g*.48,details.r*.67,grass)+.046*details.b;
  diffuseColor.rgb *= 1.+detail;
  diffuseColor.rgb += vec3(.064,.044,.008)*max(0.,details.r)*grass;
  float ledge=(1.-smoothstep(.695,.949,groundGrade))*smoothstep(.57,1.7,bank);
  float elev=length(groundPos)-${planetRadius.toFixed(6)};
  float layers=sin(10.4*elev+.6*sin(point.x*1.6+point.z)+details.g*1.3);
  float strata=.12*layers+.12*smoothstep(.44,.64,layers)+.15*details.b;
  vec3 cliff=mix(vec3(.204,.096,.084),vec3(.56,.305,.153),.43+.27*sin(elev*2.4)+strata);
  cliff=mix(cliff,cliff.bgr*.84,smoothstep(.15,.65,diffuseColor.b-diffuseColor.r+.23));
  diffuseColor.rgb=mix(diffuseColor.rgb,cliff,ledge*.89);
  diffuseColor.rgb*=1.+.065*smoothstep(1.5,4.5,elev);
  float lake = 1.-smoothstep(-.08,.08,bank);
  if(bank<.36){
    vec2 p=vec2(point.x-.47*point.y, point.z+.39*point.y);
    float depth=smoothstep(.0,3.5,-bank);
    vec2 q=p+vec2(.22*sin(p.y*2.1+p.x*.77+tide*.61),.14*cos(p.x*2.8-tide*.72)+.14*sin(p.y*2.31+p.x*.73));
    float wx=sin(q.x*3.7+1.17*sin(q.y*1.9+.42*tide)+tide*.53);
    float wy=sin(q.y*6.2+tide*1.13+1.32*cos(q.x*1.75+tide*.44));
    float threads=1.-smoothstep(.01,.15,abs(.73*wx+.49*wy+sin(q.y*2.5+q.x+tide*.38)));
    float glitter=smoothstep(1.8,1.99,wx+wy)*(.7+.3*sin(tide*.8+q.x));
    float nearView=1.-smoothstep(78.,94.,vViewPosition.z);
    vec3 water=mix(vec3(.084,.79,.67),vec3(.005,.16,.36),depth);
    water+=vec3(.014,.046,.049)*(wx*.56+wy*.47);
    water+=nearView*(vec3(.057,.13,.102)*threads+glitter*vec3(.52,.68,.63));
    float wave=bank+.038*wx+.031*sin(tide*1.6+q.y*3.8);
    float foam=1.-smoothstep(.021,.104,abs(wave+.018));
    float wash=(1.-smoothstep(.009,.043,abs(wave+.26)))*smoothstep(.1,.75,wy);
    float wetSand=1.-smoothstep(.06,.36,bank);
    diffuseColor.rgb=mix(diffuseColor.rgb*(1.-wetSand*.15),water,lake);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,1.,.88),foam*.86+wash*.5);
  }
`;

export function groundMaterial(decor) {
  const { map, mask } = paintMaps(decor);
  const material = new MeshStandardMaterial({ map, roughness: 0.96 });
  const tide = { value: 0 },
    strokes = { value: surfaceStrokes() };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.tide = tide;
    shader.uniforms.strokes = strokes;
    shader.uniforms.biomeMask = { value: mask };
    shader.vertexShader =
      "varying vec3 groundPos; varying float groundGrade;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n groundPos=position; groundGrade=dot(normal,normalize(position));",
      );
    shader.fragmentShader =
      "varying vec3 groundPos; varying float groundGrade; uniform float tide; uniform sampler2D strokes; uniform sampler2D biomeMask;\n" +
      shader.fragmentShader
        .replace("#include <map_fragment>", groundColor)
        .replace(
          "#include <roughnessmap_fragment>",
          "#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.31,lake);",
        );
  };
  return { material, tide };
}
