// Small assemblies reused across the colony. These are merged with the parent
// geometry once, so panes, rivets and plants don't add scene nodes.
export function workshop({ ball, box, cylinder, rod, torus, leaf, flower }) {
  const ink = 0x273049,
    steel = 0x6785a0,
    glass = 0x176078,
    brass = 0xffb738,
    light = 0x59fdf0,
    ivory = 0xfff4cc;
  const rightAngle = Math.PI / 2,
    sides = [-1, 1];
  function planter(x, y, z, size) {
    cylinder(0xae532e, x, y + size * 0.43, z, 0.78 * size, 0.84 * size, size);
    cylinder(brass, x, y + 0.79 * size, z, 1.05 * size, 0.139 * size);
    cylinder(0x603647, x, y + 0.88 * size, z, 0.88 * size, 0.06 * size);
    for (let j = 0; j < 9; j++) {
      leaf(
        [0x288449, 0x6bbf37, 0x93ce47][j % 3],
        x,
        y + size * 0.89,
        z,
        j * 2.4,
        size * (1.17 - 0.19 * (j % 3)),
        size * 0.31,
        size * (0.33 + (j % 3) * 0.42),
        size * 0.46,
      );
    }
    flower(x - size * 0.12, y + size * 1.78, z, ivory, 0.32 * size);
    flower(
      x + size * 0.58,
      y + size * 1.41,
      z + 0.21 * size,
      0xff7448,
      0.24 * size,
    );
  }
  function vents(x, y, z, number, width) {
    box(ink, x, y, z, width, 0.26, 0.046, 0.019);
    for (let i = 0; i < number; i++)
      box(
        steel,
        x + width * ((i + 0.5) / number - 0.5),
        y,
        z + 0.028,
        (width / number) * 0.3,
        0.18,
        0.036,
        0,
        0,
        0,
        -0.27,
      );
  }
  function signal(x, y, z, r, color = light) {
    cylinder(ink, x, y, z, 1.34 * r, 0.38 * r, 1.34 * r, rightAngle);
    cylinder(
      brass,
      x,
      y,
      z + 0.2 * r,
      1.12 * r,
      0.21 * r,
      1.12 * r,
      rightAngle,
    );
    ball(color, x, y, z + 0.39 * r, r, r, 0.43 * r, 0, 10);
  }
  function hut() {
    // Skylights are normal to the sloping dome.
    for (const side of sides) {
      const x = side * 0.79;
      cylinder(
        ink,
        x,
        2.925,
        1.059,
        0.344,
        0.202,
        0.344,
        0.88,
        -side * 0.42,
        20,
      );
      cylinder(
        brass,
        x,
        2.992,
        1.116,
        0.318,
        0.097,
        0.318,
        0.88,
        -side * 0.42,
        20,
      );
      cylinder(
        glass,
        x,
        3.036,
        1.167,
        0.251,
        0.079,
        0.251,
        0.88,
        -side * 0.42,
        20,
      );
      ball(0x36d3dc, x, 3.137, 1.203, 0.155, 0.053, 0.034, -side * 0.34);
      ball(0xc1fcf7, x - 0.074, 3.163, 1.216, 0.057);
      planter(side * 1.31, 0.014, 1.447, 0.306);
      for (let j = 0; j < 3; j++) {
        cylinder(0xbf783e, side * 1.46, 1.113 + j * 0.29, -0.31, 0.249, 0.046);
      }
      rod(steel, [side * 0.69, 0.66, 2.13], [side * 0.71, 0.86, 1.57], 0.042);
      signal(side * 0.679, 0.55, 2.191, 0.062, 0xffed95);
    }
    torus(0xbf783e, 0, 3.55, 0, 0.329, 0.023, rightAngle);
    for (let i = 0; i < 4; i++)
      cylinder(
        i % 2 ? steel : 0xbf783e,
        0.977,
        3.21 + i * 0.129,
        -0.398,
        0.244,
        0.057,
      );
  }
  function cabin() {
    planter(4.05, 0.012, 0.13, 0.46);
    planter(-2.08, 0.012, -3.07, 0.35);
    for (const side of sides) {
      rod(ink, [0.12 * side, 3.34, -3.52], [1.76 * side, 3.34, -3.53], 0.023);
      for (let i = 0; i < 5; i++) {
        const x = side * (0.235 + i * 0.35),
          l = 0.07 + 0.126 * Math.sin(i * 0.79);
        rod(ink, [x, 3.34, -3.53], [x, 3.34 - l, -3.53], 0.013);
        ball(i % 2 ? light : 0xffed95, x, 3.304 - l, -3.53, 0.076);
      }
    }
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4;
      box(
        i % 2 ? 0xe98748 : ivory,
        0.55 * Math.sin(angle),
        0.062,
        0.712 + 0.55 * Math.cos(angle),
        0.17,
        0.022,
        0.57,
        0,
        0,
        angle,
      );
    }
    cylinder(brass, 0, 0.069, 0.712, 0.24, 0.021);
    // Folded quilt, mug and a roll of blueprints.
    box(0x2c96ba, -3.54, 0.874, -1.46, 1.79, 0.086, 0.48, 0.043);
    box(0x78d7da, -3.54, 0.926, -1.29, 1.78, 0.02, 0.049);
    cylinder(ivory, 0.21, 1.259, -3.02, 0.113, 0.246);
    cylinder(0x6c452c, 0.21, 1.388, -3.02, 0.092, 0.012);
    torus(ivory, 0.33, 1.249, -3.02, 0.071, 0.017);
    cylinder(0x72cddf, 3.63, 1.176, -1.46, 0.071, 0.79, 0.071, 0, rightAngle);
  }
  function mill() {
    // Teeth inside the feed hopper.
    cylinder(ink, 0, 2.423, 0, 0.93, 0.054, 0.93, 0, 0, 16);
    for (let j = 0; j < 12; j++) {
      const a = (j * Math.PI) / 6;
      box(
        steel,
        0.89 * Math.sin(a),
        2.457,
        0.89 * Math.cos(a),
        0.185,
        0.095,
        0.34,
        0.019,
        0,
        a,
      );
    }
    cylinder(0xbc622d, 0, 2.483, 0, 0.31, 0.105, 0.281, 0, 0, 8);
    cylinder(brass, 0, 2.547, 0, 0.18, 0.047, 0.18, 0, 0, 6);
    for (const side of sides) {
      cylinder(ink, 1.137 * side, 1.238, 0.16, 0.198, 1.225);
      cylinder(brass, 1.137 * side, 1.65, 0.16, 0.221, 0.21);
      signal(1.137 * side, 1.069, 0.319, 0.095);
    }
  }
  function tower() {
    for (const side of sides) {
      for (let i = 0; i < 3; i++)
        torus(steel, side * 0.354, 1.877, 0.734 + 0.178 * i, 0.272, 0.036);
      cylinder(
        0x100f29,
        side * 0.354,
        1.877,
        1.684,
        0.119,
        0.046,
        0.118,
        rightAngle,
      );
      cylinder(
        steel,
        side * 0.849,
        1.856,
        0,
        0.283,
        0.169,
        0.283,
        0,
        rightAngle,
      );
      cylinder(
        brass,
        side * 0.941,
        1.856,
        0,
        0.166,
        0.07,
        0.166,
        0,
        rightAngle,
        8,
      );
      box(
        0xffe1a2,
        side * 0.492,
        2.365,
        0.036,
        0.126,
        0.043,
        0.56,
        0.02,
        0,
        0,
        -side * 0.45,
      );
    }
    torus(steel, 0, 0.843, 0, 0.706, 0.065, rightAngle);
    signal(0, 0.74, 0.846, 0.09);
  }
  function farm() {
    for (const i of sides)
      for (const j of sides) {
        for (let k = 0; k < 6; k++)
          leaf(
            k % 2 ? 0x98c52e : 0x46a647,
            i * 0.55,
            0.632,
            j * 0.53,
            2.4 * k,
            0.471,
            0.167,
            0.23 + 0.074 * (k % 3),
            0.179,
          );
        flower(i * 0.364, 0.91, j * 0.74, ivory, 0.084);
        cylinder(steel, i * 1.137, 0.648, j * 1.08, 0.092, 0.155);
      }
    for (let k = 0; k < 4; k++)
      box(0x744537, 0, 0.639, k * 0.48 - 0.74, 1.82, 0.062, 0.142, 0.032);
  }
  function relay() {
    for (const i of sides) {
      rod(steel, [i * 0.81, 0.68, 0], [i * 0.26, 1.85, 0], 0.057);
      signal(i * 0.61, 1.15, 0.612, 0.081);
    }
    for (let i = 0; i < 3; i++)
      torus(ink, 0, 1.31 + i * 0.154, 0, 0.291, 0.042, rightAngle);
  }
  function forge() {
    cylinder(ink, 0, 3.027, 0, 0.426, 0.043);
    cylinder(0xff9143, 0, 3.056, 0, 0.352, 0.039);
    for (const s of sides) {
      for (let i = 0; i < 3; i++)
        cylinder(brass, s * 1.075, 1.66 + 0.32 * i, 0, 0.207, 0.061);
      rod(steel, [s * 1.07, 2.819, 0], [s * 0.446, 2.704, 0], 0.091);
      vents(s * 0.796, 1.371, 1, 4, 0.421);
    }
  }
  function mint() {
    vents(0, 2.94, 0.785, 7, 0.956);
    for (const s of sides)
      for (let i = 0; i < 4; i++)
        cylinder(brass, s * 0.77, 1.64 + 0.222 * i, 0, 0.193, 0.068);
    cylinder(0xb97521, 0, 1.287, 1.205, 0.19, 0.063, 0.19, rightAngle, 6);
  }
  function shuttle() {
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      cylinder(
        i % 2 ? light : brass,
        1.86 * Math.sin(a),
        0.254,
        1.86 * Math.cos(a),
        0.098,
        0.071,
      );
    }
  }
  return {
    hut,
    cabin,
    tower,
    mill,
    farm,
    relay,
    forge,
    mint,
    shuttle,
    signal,
    vents,
  };
}
