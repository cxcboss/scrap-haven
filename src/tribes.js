// Keep the same role colour from above and from behind. Helmets, cloaks
// and hand-held tools use distinct outlines, including in the minimap view.
export function tribeModels({ ball, box, cylinder: drum, rod, gem, curve }) {
  const cylinder = (c, x, y, z, top, h, bottom = top, ...rot) =>
    drum(c, x, y, z, bottom, h, top, ...rot);
  const hide = 0x773e27,
    bark = 0x492738,
    rope = 0xffbb57,
    tusk = 0xffefbd,
    char = 0x302035,
    red = 0xdc3324,
    stone = 0x50475e;
  const signs = [-1, 1],
    half = Math.PI / 2;
  const egg = (c, x, y, z, w, h = w, d = w, r = 0) =>
    ball(c, x, y, z, w, h, d, r, 8);
  function plume(c, x, y, z, a = 0, len = 0.35) {
    egg(c, x, y, z, 0.105, len, 0.074, a);
    egg(
      tusk,
      x - Math.sin(a) * len * 0.72,
      y + Math.cos(a) * len * 0.72,
      z,
      0.071,
      len * 0.32,
      0.045,
      a,
    );
  }
  function pennant(x, y, z, c) {
    rod(bark, [x, 0.22, z], [x, y + 0.12, z], 0.055);
    rod(rope, [x - 0.37, y, z], [x + 0.37, y, z], 0.045);
    box(c, x, y - 0.431, z, 0.63, 0.85, 0.065);
    box(tusk, x, y - 0.38, z, 0.32, 0.32, 0.082, 0, 0, 0, 0.785);
    box(c, x, y - 0.38, z, 0.142, 0.142, 0.093, 0, 0, 0, 0.785);
    for (const i of signs)
      box(rope, x + i * 0.268, y - 0.47, z, 0.045, 0.91, 0.074);
  }
  function leg(x = 0, h = 0) {
    rod(hide, [x, h + 0.02, 0], [x, h - 0.44, 0.022], 0.109, 6);
    cylinder(rope, x, h - 0.273, 0, 0.119, 0.069, 0.132, 0, 0, 7);
    egg(bark, x, h - 0.457, 0.09, 0.161, 0.107, 0.218);
  }
  const paints = {
    crab: 0xff482c,
    bot: 0x68a32c,
    lancer: 0xffa515,
    bulwark: 0x266ad0,
    mortar: 0x933abb,
    welder: 0x16c6b3,
    captain: 0xc22055,
    boss: 0xed5834,
  };
  const chiefs = [
    red,
    0xe48218,
    0xca4aaf,
    0x72a852,
    0x912c35,
    0x3471bc,
    0x9448df,
  ];
  function warrior(kind, variant, complete, zone = 0) {
    const chief = kind === "boss",
      dye = chief ? chiefs[zone] : paints[kind],
      skin = [0xbb6746, 0x92442d, 0xd78e5e][variant],
      tall = kind === "lancer",
      sage = kind === "welder",
      bow = kind === "bot",
      cart = kind === "mortar",
      shield = kind === "bulwark",
      flag = kind === "captain",
      axe = kind === "crab";
    if (complete && !cart) for (const i of signs) leg(0.163 * i, 0.56);
    // Linen tunic, mantle, shoulder wraps and a carved owl face.
    cylinder(hide, 0, 0.759, 0, 0.251, 0.44, 0.364, 0, 0, 9);
    cylinder(dye, 0, 0.578, 0, 0.337, 0.136, 0.407, 0, 0, 10);
    cylinder(bark, 0, 0.771, 0, 0.315, 0.107);
    gem(rope, 0, 0.786, 0.326, 0.104);
    egg(dye, 0, 0.916, -0.231, 0.442, 0.512, 0.229);
    egg(skin, 0, 1.033, 0.037, 0.368, 0.338, 0.294);
    for (const i of signs) {
      const hand = [
        i * (bow || shield ? 0.305 : 0.496),
        0.946 + (i > 0 ? 0.08 : 0),
        i > 0 || bow || shield ? 0.53 : 0.292,
      ];
      rod(skin, [i * 0.278, 1.135, 0], [i * 0.47, 0.89, 0.18], 0.131, 7);
      rod(skin, [i * 0.47, 0.89, 0.18], hand, 0.11, 7);
      egg(
        variant === 2 ? tusk : dye,
        i * 0.34,
        1.147,
        -0.027,
        0.205,
        0.159,
        0.226,
        -i * 0.37,
      );
      egg(hide, ...hand, 0.132);
    }
    egg(bark, 0, 1.477, -0.055, 0.456, 0.439, 0.43);
    egg(skin, 0, 1.413, 0.124, 0.394, 0.361, 0.337);
    egg(dye, 0, 1.644, -0.013, 0.492, 0.369, 0.475);
    cylinder(
      variant === 1 ? bark : rope,
      0,
      1.631,
      0.024,
      0.497,
      0.099,
      0.506,
      0,
      0,
      11,
    );
    for (const i of signs) {
      egg(skin, i * 0.432, 1.443, 0.034, 0.149, 0.099, 0.104, i * 0.39);
      egg(rope, i * 0.46, 1.322, 0.076, 0.052, 0.093, 0.047);
      egg(char, i * 0.163, 1.498, 0.428, 0.158, 0.122, 0.059, i * 0.29);
      egg(tusk, i * 0.141, 1.48, 0.485, 0.066, 0.041, 0.027, i * 0.29);
      box(
        dye,
        i * 0.228,
        1.329,
        0.368,
        0.061,
        0.159,
        0.088,
        0,
        0,
        0,
        -i * 0.39,
      );
    }
    gem(variant === 2 ? rope : tusk, 0, 1.392, 0.458, 0.069, 0.116, 0.109);
    if (variant === 1) egg(dye, 0, 1.934, -0.191, 0.214, 0.239, 0.228);
    if (variant === 2)
      for (const i of signs)
        plume(rope, i * 0.443, 1.782, -0.214, -i * 0.618, 0.231);
    if (axe || chief || shield) {
      for (const i of signs) {
        rod(tusk, [i * 0.338, 1.702, 0], [i * 0.638, 1.857, 0.043], 0.111, 7);
        cylinder(
          tusk,
          i * 0.68,
          1.99,
          0.047,
          0.009,
          0.374,
          0.123,
          0,
          -i * 0.26,
          7,
        );
      }
      if (!shield) {
        rod(hide, [0.478, 0.584, 0.328], [0.55, 1.47, 0.714], 0.063);
        gem(stone, 0.55, 1.506, 0.719, 0.156, 0.291, 0.18);
        box(tusk, 0.55, 1.55, 0.853, 0.149, 0.389, 0.173, 0, 0.25);
        if (axe) plume(red, 0, 2.051, -0.133, 0, 0.32);
      }
      if (shield) {
        for (let i = -2; i <= 2; i++) {
          const h = 1.54 - 0.115 * i * i;
          box(
            i % 2 ? 0x114497 : dye,
            0.287 * i,
            0.994,
            0.712 - i * i * 0.024,
            0.277,
            h,
            0.164,
          );
          box(
            rope,
            0.287 * i,
            0.988 + h * 0.5,
            0.712 - i * i * 0.024,
            0.276,
            0.124,
            0.183,
          );
        }
        for (const i of signs)
          box(
            tusk,
            i * 0.243,
            1.03,
            0.831,
            0.103,
            0.735,
            0.048,
            0,
            0,
            0,
            -i * 0.716,
          );
        cylinder(rope, 0, 1.002, 0.869, 0.227, 0.115, 0.214, half, 0, 8);
        gem(hide, 0, 0.994, 0.945, 0.136);
      }
    }
    if (chief) {
      for (let i = -4; i <= 4; i++)
        plume(
          i % 2 ? dye : rope,
          0.19 * i,
          2.104 - 0.031 * i * i,
          -0.222,
          -i * 0.287,
          0.457,
        );
      for (const i of signs) gem(tusk, i * 0.431, 1.11, 0, 0.281, 0.23, 0.295);
      pennant(-0.52, 2.61, -0.324, dye);
      if (zone === 2 || zone === 3)
        for (let i = -1; i <= 1; i++)
          egg(dye, 0.49 * i, 1.85, -0.35, 0.28, 0.39, 0.29);
      if (zone > 3)
        for (const i of signs)
          plume(tusk, i * 0.706, 2.135, -0.177, -i * 0.84, 0.49);
    }
    if (bow) {
      egg(0x31562c, 0, 1.68, -0.314, 0.486, 0.415, 0.384);
      plume(0xabe538, -0.217, 1.994, -0.179, 0.468, 0.326);
      cylinder(hide, -0.331, 1.101, -0.349, 0.168, 0.789, 0.134);
      for (let i = -1; i <= 1; i++)
        plume(tusk, -0.377 + i * 0.119, 1.569, -0.509, -i * 0.19, 0.245);
      curve(
        0xaf5c27,
        [
          [0.484, 0.342, 0.49],
          [0.473, 0.72, 0.836],
          [0.389, 1.118, 0.939],
          [0.281, 1.639, 0.83],
          [0.172, 1.882, 0.437],
        ],
        0.051,
        8,
      );
      for (const end of [
        [0.484, 0.342, 0.49],
        [0.172, 1.882, 0.437],
      ])
        rod(tusk, [-0.29, 1, 0.452], end, 0.014, 4);
      rod(hide, [-0.302, 1, 0.423], [0.436, 1.138, 1.147], 0.027, 5);
    }
    if (tall) {
      for (const i of signs)
        plume(
          i === 1 ? rope : 0xff7f0c,
          0.134 * i,
          2.113,
          -0.175,
          -i * 0.196,
          0.491,
        );
      rod(hide, [0.556, 0.131, -0.214], [0.489, 1.739, 1.183], 0.074);
      gem(tusk, 0.486, 1.928, 1.365, 0.116, 0.288, 0.207);
      box(red, 0.477, 1.466, 0.957, 0.224, 0.332, 0.105, 0, 0.365);
    }
    if (sage) {
      for (const i of signs) {
        rod(tusk, [i * 0.23, 1.77, 0], [i * 0.641, 2.14, -0.093], 0.076);
        for (let k = 0; k < 2; k++)
          rod(
            tusk,
            [i * (0.42 + k * 0.2), 1.947 + 0.143 * k, -0.048],
            [i * (0.385 + k * 0.28), 2.376 + 0.12 * k, -0.181],
            0.048,
          );
      }
      rod(bark, [0.517, 0.016, 0.427], [0.503, 1.866, 0.628], 0.063);
      for (let j = -1; j <= 1; j++)
        plume(0xabe752, 0.52 + j * 0.145, 1.993, 0.628, -0.697 * j, 0.246);
      egg(0xfb4261, 0.516, 1.826, 0.728, 0.174);
    }
    if (flag) {
      pennant(-0.35, 2.914, -0.37, 0xbd153a);
      for (let i = -2; i <= 2; i++)
        plume(
          i % 2 ? red : tusk,
          0.209 * i,
          2.026 - 0.049 * i * i,
          -0.07,
          -0.39 * i,
          0.354,
        );
      cylinder(hide, 0, 0.804, 0.561, 0.412, 0.506, 0.333);
      cylinder(rope, 0, 1.05, 0.561, 0.446, 0.111);
      cylinder(tusk, 0, 1.118, 0.561, 0.394, 0.039);
      for (const i of signs)
        rod(bark, [i * 0.512, 1.059, 0.353], [i * 0.179, 1.267, 0.604], 0.045);
    }
    if (cart) {
      box(hide, 0, 0.487, 0.289, 1.46, 0.241, 1.822);
      for (const i of signs) {
        for (const z of [-0.284, 0.903]) {
          cylinder(bark, 0.746 * i, 0.351, z, 0.359, 0.176, 0.359, 0, half, 10);
          cylinder(rope, 0.833 * i, 0.351, z, 0.128, 0.204, 0.128, 0, half, 8);
        }
        rod(hide, [i * 0.654, 0.459, 0.677], [i * 0.449, 1.515, 0.828], 0.088);
        rod(rope, [i * 0.451, 1.5, 0.836], [0, 0.886, 1.287], 0.033);
      }
      cylinder(dye, 0, 0.87, 1.12, 0.444, 0.363, 0.294, 0.514);
      gem(stone, 0, 1.223, 1.164, 0.396);
      gem(0x877184, -0.096, 1.37, 1.257, 0.213);
    }
  }
  const output = {
    tribeLeg: () => leg(),
    warArrow() {
      cylinder(hide, 0, 0, 0, 0.028, 0.83, 0.028, half, 0, 6);
      cylinder(0x472237, 0, 0, 0.448, 0.005, 0.228, 0.099, half, 0, 5);
      for (const i of signs)
        box(
          0xffcb79,
          0.056 * i,
          0,
          -0.314,
          0.073,
          0.035,
          0.261,
          0,
          0,
          -i * 0.28,
        );
    },
    slingStone() {
      gem(stone, 0, 0, 0, 0.183, 0.154, 0.184);
      gem(0xc49879, 0.01, 0.083, 0.043, 0.128, 0.086, 0.113);
    },
    lodge() {
      cylinder(hide, 0, 0.863, 0, 1, 1.77, 1.17, 0, 0, 11);
      for (let i = 0; i < 10; i++)
        rod(
          bark,
          [1.116 * Math.sin(i * 0.628), 0, 1.116 * Math.cos(i * 0.628)],
          [0.997 * Math.sin(i * 0.628), 1.79, 0.997 * Math.cos(i * 0.628)],
          0.064,
        );
      for (let i = 0; i < 3; i++)
        cylinder(
          [0xc47026, 0xf29731, 0xffc755][i],
          0,
          1.86 + 0.483 * i,
          0,
          0.927 - 0.431 * i,
          0.76,
          1.571 - 0.442 * i,
          0,
          0,
          11,
        );
      cylinder(bark, 0, 3.313, 0, 0.141, 0.438, 0.157);
      box(bark, 0, 0.614, 1.097, 0.827, 1.359, 0.108);
      for (const i of signs)
        box(red, i * 0.484, 0.95, 1.093, 0.17, 1.55, 0.151);
    },
    arch() {
      for (const i of signs) {
        for (let j = 0; j < 4; j++)
          gem(
            j % 2 ? 0x7d654e : 0x63514b,
            i * (1.51 - j * 0.096),
            j * 0.957,
            0,
            0.795,
            0.838,
            0.887,
            i * 0.231,
          );
        pennant(1.44 * i, 3.57, 0.812, i === 1 ? red : rope);
      }
      gem(0xbf8050, 0, 3.721, 0, 1.822, 0.727, 0.928);
      gem(tusk, 0, 4.07, 0.663, 0.449, 0.487, 0.347);
    },
    idol() {
      cylinder(hide, 0, 1.58, 0, 0.546, 3.47, 0.731, 0, 0, 8);
      for (let j = 0; j < 2; j++) {
        cylinder(
          j ? 0x359899 : red,
          0,
          0.62 + j * 1.55,
          0,
          0.727,
          0.306,
          0.797,
          0,
          0,
          8,
        );
        for (const i of signs) {
          gem(
            tusk,
            i * 0.274,
            1.296 + j * 1.476,
            0.564,
            0.244,
            0.177,
            0.13,
            0.43 * i,
          );
          gem(char, i * 0.266, 1.286 + j * 1.476, 0.69, 0.091);
          gem(0x45b7a5, i * 0.991, 2.911, 0.102, 0.833, 0.241, 0.28, i * 0.48);
        }
        gem(rope, 0, 1.058 + j * 1.458, 0.679, 0.178, 0.32, 0.26);
      }
      for (let i = -1; i <= 1; i++)
        plume(red, i * 0.393, 3.545, 0, -0.525 * i, 0.623);
    },
  };
  for (const k of [
    ...Object.keys(paints),
    ...Array.from({ length: 6 }, (_, i) => "guardian" + (i + 1)),
  ]) {
    const z = Number(k.slice(8)) || 0,
      id = z ? "boss" : k;
    output[k] = () => warrior(id, z % 3, true, z);
    for (let i = 0; i < 3; i++)
      output[k + "Body" + i] = () => warrior(id, i, false, z);
  }
  return output;
}
