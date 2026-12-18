// Additions are separate, cached meshes so a level-up never duplicates the
// base geometry, or resets its lights, shadow or current turret heading.
export function battlements({ box, rod, cylinder, gem }) {
  const iron = 0x253550,
    copper = 0xe87a29,
    rope = 0xffbe41,
    teal = 0x118e91,
    ivory = 0xffecb0,
    wood = 0x774539,
    leaf = 0x85b848;
  function pennant(x, h, z, dye) {
    rod(iron, [x, 1.89, z], [x, h, z], 0.052);
    gem(rope, x, h, z, 0.108);
    box(dye, x + 0.39, h - 0.363, z, 0.78, 0.494, 0.061);
    for (const d of [-1, 1])
      box(
        ivory,
        x + 0.325 + 0.114 * d,
        h - 0.34,
        z,
        0.077,
        0.33,
        0.073,
        0,
        0,
        0,
        -0.91 * d,
      );
    box(rope, x + 0.748, h - 0.364, z, 0.067, 0.516, 0.067);
  }
  function crossbow(x, y, z) {
    box(wood, x, y, z, 0.274, 0.173, 1.393);
    box(iron, x, y + 0.094, z, 0.114, 0.1, 1.687);
    for (const i of [-1, 1]) {
      rod(rope, [x, y, z + 0.456], [x + 0.586 * i, y, z + 0.066], 0.072);
      rod(
        ivory,
        [x + 0.586 * i, y, z + 0.066],
        [x, y + 0.045, z - 0.545],
        0.022,
      );
    }
    gem(iron, x, y + 0.083, z + 0.889, 0.123, 0.141, 0.288);
  }
  return {
    parapet() {
      for (let j = 0; j <= 9; j++) {
        const a = j * 0.369 - 0.094,
          x = 1.69 * Math.cos(a),
          z = -1.69 * Math.sin(a);
        cylinder(wood, x, 1.15, z, 0.147, 2.441, 0.136, 0, 0, 8);
        cylinder(rope, x, 2.204, z, 0.153, 0.152, 0.155, 0, 0, 8);
        box(wood, x, 1.84, z, 0.309, 0.471, 0.714, 0, a);
        box(teal, x, 1.963, z, 0.323, 0.167, 0.623, 0, a);
      }
    },
    canopyHut() {
      for (const i of [-1, 1]) {
        rod(wood, [1.114 * i, 0.192, 1.372], [1.114 * i, 2.308, 1.372], 0.091);
        gem(rope, 1.114 * i, 2.37, 1.372, 0.153);
        pennant(1.438 * i, 3.491, -0.059, teal);
      }
      for (let i = -3; i <= 3; i++)
        box(
          i % 2 ? teal : ivory,
          i * 0.318,
          2.262,
          1.674,
          0.319,
          0.14,
          0.911,
          0,
          0.242,
        );
    },
    timber() {
      for (const i of [-1, 1]) {
        for (let j = 0; j < 3; j++)
          cylinder(
            j === 1 ? copper : wood,
            i * (1.61 + j * 0.027),
            0.28 + j * 0.267,
            0.37,
            0.16,
            1.316,
            0.161,
            1.571,
            0,
            8,
          );
        for (let j = 0; j < 2; j++)
          gem(
            leaf,
            i * (1.704 + j * 0.089),
            0.641,
            0.92 + j * 0.154,
            0.251,
            0.346,
            0.24,
          );
      }
    },
    banner() {
      pennant(-0.846, 4.73, 0.076, 0xc03541);
    },
    ballista() {
      for (const i of [-1, 1]) {
        const x = i * 1.23;
        cylinder(wood, x, 2.46, 0.48, 0.178, 0.965, 0.148);
        cylinder(iron, x, 2.846, 0.48, 0.297, 0.286, 0.272);
        crossbow(x, 3.076, 0.48);
      }
    },
    turretWings() {
      for (const i of [-1, 1]) {
        cylinder(iron, i * 0.919, 1.94, 0.414, 0.153, 1.135, 0.169, 1.571);
        cylinder(copper, i * 0.919, 1.94, 0.923, 0.191, 0.227, 0.191, 1.571);
        box(
          ivory,
          0.891 * i,
          1.898,
          -0.317,
          0.296,
          0.81,
          0.639,
          0,
          0,
          0,
          -0.212 * i,
        );
      }
    },
    turretCrest() {
      cylinder(iron, 0, 2.521, -0.025, 0.629, 0.132, 0.584);
      for (let i = -1; i <= 1; i++) {
        box(copper, i * 0.365, 2.687, 0, 0.281, 0.382, 0.821);
        box(rope, i * 0.365, 2.719, 0.433, 0.204, 0.154, 0.051);
      }
    },
  };
}
export function dressBuilding(mesh, site, game, model) {
  const hut = site.kind === "hut";
  if (!hut && site.kind !== "tower") return;
  const { timber, banner, ballista } = game.fort;
  const state =
    site.level +
    (hut && site === game.home()
      ? timber * 10 + banner * 100 + ballista * 1000
      : 0);
  if (mesh.userData.stage === state) return;
  mesh.userData.stage = state;
  for (const m of mesh.children.slice())
    if (m.userData.addition) mesh.remove(m);
  const add = (id) => {
    const m = model(id);
    m.userData.addition = true;
    mesh.add(m);
  };
  if (site.level >= 2) add(hut ? "parapet" : "turretWings");
  if (site.level >= 3) add(hut ? "canopyHut" : "turretCrest");
  if (hut && site === game.home()) {
    if (timber) add("timber");
    if (ballista) add("ballista");
    if (banner) add("banner");
  }
}
