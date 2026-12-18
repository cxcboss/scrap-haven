import { Group, InstancedMesh, Matrix4, Object3D, Vector3 } from "./engine.js";
import { model } from "./models.js";
import { modelMaterial } from "./mesh-kit.js";
import { offset } from "./planet.js";
import { place, onSurface } from "./terrain.js";

// Posts are normal to the sphere. Each rail spans the actual ends of two
// adjacent posts, so the loop stays closed across slopes and the date line.
export class Fence extends Group {
  constructor(preview = false) {
    super();
    const post = model("fencePost"),
      rail = model("fenceRail");
    // Keep the illuminated rails on a built fence. Previews use the placement tint.
    this.surface = preview ? post.material.clone() : modelMaterial();
    this.posts = new InstancedMesh(post.geometry, this.surface, 64);
    this.rails = new InstancedMesh(rail.geometry, this.surface, 64);
    this.add(this.posts, this.rails);
    this.preview = preview;
    this.surface.transparent = preview;
    this.surface.opacity = preview ? 0.74 : 1;
    for (const mesh of this.children) {
      mesh.castShadow = !preview;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
    }
  }
  sync(site) {
    const down = site.armor <= 0;
    this.surface.color.set(
      this.preview
        ? site.ok
          ? 0x90ffcb
          : 0xff5640
        : down
          ? 0x996688
          : 0xffffff,
    );
    const key = [site.x, site.z, site.r, site.rot, down].join(",");
    if (key === this.key) return;
    this.key = key;
    const count = Math.ceil((Math.PI * 2 * site.r) / 1.53),
      post = new Object3D();
    const points = Array.from({ length: count }, (_, i) =>
      offset(site, site.r, site.rot + (2 * Math.PI * i) / count),
    );
    const centers = points.map((p) => onSurface(p.x, p.z, 0.02));
    for (let i = 0; i < count; i++) {
      const p = points[i],
        a = centers[i],
        b = centers[(i + 1) % count];
      place(post, p, 0.02);
      post.scale.set(1, down ? 0.18 : 1, 1);
      post.updateMatrix();
      this.posts.setMatrixAt(i, post.matrix);
      const mid = a.clone().lerp(b, 0.5),
        along = b.clone().sub(a);
      const normal = new Vector3().crossVectors(along, mid).normalize();
      const up = new Vector3().crossVectors(normal, along).normalize();
      const matrix = new Matrix4()
        .makeBasis(along, up.multiplyScalar(down ? 0.18 : 1), normal)
        .setPosition(mid);
      this.rails.setMatrixAt(i, matrix);
    }
    for (const mesh of this.children) {
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  dispose() {
    this.surface.dispose();
    for (const mesh of this.children) mesh.dispose();
  }
}
