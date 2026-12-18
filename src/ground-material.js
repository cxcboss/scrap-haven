import {
  CanvasTexture,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
} from "./engine.js";
import { planetRadius } from "./planet.js";

function texture(file, wrapBoth = false) {
  // A valid single pixel keeps slow connections from uploading an empty image.
  const placeholder = document.createElement("canvas");
  placeholder.width = placeholder.height = 1;
  const ctx = placeholder.getContext("2d");
  ctx.fillStyle = wrapBoth ? "#808080" : "#a8b26e";
  ctx.fillRect(0, 0, 1, 1);
  const image = new Image(),
    map = new CanvasTexture(placeholder);
  image.onload = () => {
    map.image = image;
    map.needsUpdate = true;
  };
  image.src = file;
  map.wrapS = RepeatWrapping;
  if (wrapBoth) map.wrapT = RepeatWrapping;
  return map;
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
  float layers=sin(6.9*elev+1.21*sin(point.x*1.6+point.z)+details.g*1.3);
  float strata=.084*layers+.036*smoothstep(.44,.64,layers)+.29*details.b;
  vec3 cliff=mix(vec3(.204,.096,.084),vec3(.56,.305,.153),.43+.27*sin(elev*2.4)+strata);
  cliff=mix(cliff,cliff.bgr*.84,smoothstep(.15,.65,diffuseColor.b-diffuseColor.r+.23));
  diffuseColor.rgb=mix(diffuseColor.rgb,cliff,ledge*.69);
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

export function groundMaterial() {
  const map = texture("./assets/land-v5.webp"),
    mask = texture("./assets/shore-v5.png");
  map.colorSpace = SRGBColorSpace;
  const material = new MeshStandardMaterial({ map, roughness: 0.96 });
  const tide = { value: 0 },
    strokes = { value: texture("./assets/strokes-v5.webp", true) };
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
