// A fixed set of silhouettes lets the renderer reuse geometry. Placement,
// fruit, height and lean are varied independently by the world generator.
export function habitat({ ball, box, cylinder: drum, gem, rod }) {
  const cylinder = (c, x, y, z, top, h, bottom = top, ...rot) =>
    drum(c, x, y, z, bottom, h, top, ...rot);
  const plum = 0x5a3a42,
    bark = 0x773d26,
    ivory = 0xfde8bb,
    gold = 0xffb333;
  const puff = (c, x, y, z, w, h, d, a) => ball(c, x, y, z, w, h, d, a, 8);
  const trees = [
    [0x267356, 0x4aa947, 0xb9da37, 0xf2441b], // pears
    [0x9c3855, 0xe15b78, 0xffb593, ivory], // blossom
    [0x376146, 0x578541, 0xd5bb3b, 0xf17921], // umbrella
    [0x205d68, 0x188975, 0x59c889, 0x9ee138], // willow
    [0x8d4123, 0xeb7327, 0xf7cc48, 0xc84216], // bottle
    [0x403a7f, 0x8553b6, 0xe991d1, 0x78edeb], // moon tree
  ];
  function crown(t) {
    const c = trees[t],
      wide = t === 2,
      willow = t === 3,
      bottle = t === 4;
    cylinder(
      t % 2 ? plum : bark,
      0,
      1.108,
      0,
      0.152,
      2.37,
      bottle ? 0.61 : 0.315,
      -0.076,
      0,
      8,
    );
    for (let j = 0; j < 5; j++) {
      const x = Math.cos(j * 2.4 + t),
        z = Math.sin(j * 2.4 + t),
        k = (j < 4 ? 0.87 : 0.25) * (wide ? 1.32 : 1);
      const h = 1.9 + (wide ? 0.154 : 0.329) * j;
      rod(
        t % 2 ? plum : bark,
        [0, 1.29 + j * 0.207, -0.067],
        [x * k, h, z * k],
        0.126,
        6,
      );
      puff(
        c[j % 2],
        x * k,
        h,
        z * k,
        wide ? 1.466 : 1.045,
        wide ? 0.535 : 0.8,
        1.138,
        x * 0.21,
      );
      puff(
        c[2],
        x * k,
        h + (wide ? 0.32 : 0.49),
        z * k,
        0.85,
        wide ? 0.3 : 0.52,
        0.876,
        x * 0.218,
      );
      if (willow)
        for (let i = -1; i <= 1; i++)
          puff(
            c[i + 1],
            x * (k + 0.765) + z * i * 0.33,
            h - 0.432,
            z * (k + 0.765) - x * i * 0.33,
            0.214,
            0.94,
            0.248,
            0.094 * x,
          );
      else
        for (let i = 0; i < 3; i++)
          if (!wide || j % 2 === 0)
            gem(
              c[3],
              x * (k + 0.904) - z * 0.324 * (i - 1),
              h + 0.28 * (i - 1),
              z * (k + 0.904) + x * 0.324 * (i - 1),
              t === 0 ? 0.16 : 0.134,
              t === 0 ? 0.224 : 0.132,
              0.145,
            );
    }
  }
  const out = {
    tideLotus() {
      cylinder(0x2aa771, 0, 0.059, 0, 0.737, 0.086, 0.651, 0, 0, 10);
      for (let i = 0; i < 7; i++) {
        const a = i * 0.898;
        puff(
          i % 2 ? 0x9cfcff : 0xf0fffe,
          0.273 * Math.sin(a),
          0.243,
          0.273 * Math.cos(a),
          0.171,
          0.228,
          0.157,
          -0.88 * Math.sin(a),
        );
      }
      gem(gold, 0, 0.344, 0, 0.206);
    },
    ribCage() {
      for (let j = -2; j <= 2; j++) {
        gem(0xb99a70, 0, 0.324, j * 0.644, 0.291);
        for (const d of [-1, 1]) {
          const y = 1.14 - 0.081 * j * j;
          rod(ivory, [0, 0.137, 0.64 * j], [d * 0.919, y, 0.646 * j], 0.146, 7);
          cylinder(
            ivory,
            d * 0.801,
            1.45 * y,
            0.646 * j,
            0.021,
            1.165 * y,
            0.163,
            0,
            d * 0.26,
            7,
          );
        }
      }
    },
    dugout() {
      puff(bark, 0, 0.25, 0, 0.676, 0.433, 1.918);
      puff(0x351f33, 0, 0.472, 0, 0.515, 0.289, 1.521);
      for (const i of [-1, 1])
        box(0xb8784a, 0, 0.732, i * 0.583, 1.199, 0.108, 0.325);
      rod(plum, [0, 0.48, -0.33], [0, 3, -0.33], 0.067);
      for (let j = 0; j < 4; j++)
        box(
          j % 2 ? ivory : 0xdd4c2c,
          0.14 * j,
          2.584 - 0.33 * j,
          -0.339,
          0.29 + 0.29 * j,
          0.364,
          0.081,
        );
    },
    pearlFan() {
      for (let i = -3; i <= 3; i++) {
        const h = 2.11 - 0.126 * i * i;
        cylinder(
          i % 2 ? 0x9d4577 : 0xe16b83,
          0.419 * i,
          0.5 * h,
          0,
          0.168,
          h,
          0.29,
          0,
          -i * 0.187,
          7,
        );
        puff(0xffc18e, 0.607 * i, 0.961 * h, 0, 0.237, 0.319, 0.235, -i * 0.28);
      }
    },
    waystone() {
      for (let j = 0; j < 3; j++)
        gem(
          [0x5a5152, 0x937552, 0x504052][j],
          0,
          0.173 + j * 0.256,
          0,
          0.628 - j * 0.127,
          0.275,
          0.491 - j * 0.061,
        );
      for (const i of [-1, 1])
        puff(ivory, i * 0.388, 1.334, 0, 0.154, 0.513, 0.086, -i * 0.721);
      gem(gold, 0, 1.416, 0, 0.333, 0.571, 0.309);
    },
    mossArch() {
      for (const i of [-1, 1])
        gem(plum, i * 0.918, 0.716, 0, 0.418, 1.55, 0.769, -i * 0.277);
      puff(0x769634, 0, 1.871, 0, 1.244, 0.443, 0.77);
      puff(0xb6d144, -0.365, 2.13, 0, 0.54, 0.294, 0.518);
    },
  };
  for (let t = 0; t < trees.length; t++) out["canopy" + t] = () => crown(t);
  for (let i = 0; i < 4; i++) {
    out["stack" + i] = () => {
      for (let j = 0; j < 3 + (i % 2); j++) {
        const size = 1 - 0.145 * j;
        gem(
          [0x726382, 0xae6847, 0x456161, 0x5e4988][i],
          0.156 * j,
          0.387 + j * 0.616,
          0,
          size,
          0.637,
          size * 0.78,
          0.264 * j,
        );
        if (i % 2 === 0)
          puff(
            i === 2 ? 0xf1f7ed : 0x9cc338,
            0.156 * j,
            0.798 + j * 0.616,
            0,
            size * 0.863,
            0.29,
            size * 0.766,
          );
      }
    };
    out["cap" + i] = () => {
      for (let j = 0; j < 2 + (i % 3); j++) {
        const x = Math.sin(2.4 * j),
          z = Math.cos(j * 2.4),
          s = 1 - j * 0.202;
        const c = [0xff6944, 0xaf4dd1, 0x18beb8, 0xf4aa3d][i];
        cylinder(
          ivory,
          x,
          1.133 * s,
          z,
          0.24 * s,
          2.26 * s,
          0.366 * s,
          0,
          0,
          8,
        );
        puff(
          c,
          x,
          2.08 * s,
          z,
          1.091 * s,
          s * (0.49 + i * 0.17),
          1.093 * s,
          0.237 * x,
        );
        for (let n = 0; n < 6; n++)
          gem(
            ivory,
            x + 0.791 * s * Math.sin(n * 1.047),
            s * (2.381 + i * 0.105),
            z + 0.791 * s * Math.cos(n * 1.047),
            0.148 * s,
          );
      }
    };
  }
  // Different cargo profiles are still readable as the same material.
  for (const [type, c] of [
    0x2fd3d3, 0xf58624, 0xa0bd37, 0xe05039, 0xefac38,
  ].entries()) {
    for (let v = 0; v < 2; v++)
      out["flotsam" + type + v] = () => {
        for (let i = 0; i < 8; i++) {
          const x = Math.sin(2.4 * i),
            z = Math.cos(2.4 * i);
          gem(
            [plum, bark, 0x4c6061, c][i % 4],
            x * 0.87,
            0.386,
            z * 0.8,
            0.559,
            0.487,
            0.541,
          );
        }
        if (v === 0) {
          box(0x594744, 0, 0.77, 0, 1.57, 0.743, 1.48, 0, 0.165, 0.288, 0.11);
          for (let i = -1; i <= 1; i++)
            box(
              i ? c : ivory,
              0.447 * i,
              1.201,
              0,
              0.375,
              0.163,
              1.542,
              0,
              0.165,
              0.288,
              0.11,
            );
          cylinder(plum, -0.658, 1.28, 0.14, 0.237, 0.571, 0.348, 0, 0.574, 8);
        } else {
          for (let j = -1; j <= 1; j++) {
            cylinder(
              j === 0 ? c : 0x655363,
              0.682 * j,
              0.861,
              0,
              0.424,
              1.319,
              0.428,
              0.84 * j,
              0.243 * j,
              10,
            );
            cylinder(
              ivory,
              0.682 * j,
              0.978,
              0,
              0.443,
              0.154,
              0.454,
              0.84 * j,
              0.243 * j,
              10,
            );
          }
        }
      };
  }
  return out;
}
