const recipes = {
    saw: {
      name: "磁吸钩",
      en: "Magnet",
      cost: [10, 1, 5],
      desc: "吸距 +1.4 米，吸取加快",
      tip: "Faster pull, +1.4 m reach",
      kind: "magnet",
    },
    scatter: {
      name: "霰弹枪",
      en: "Scatter gun",
      cost: [21, 2, 15],
      desc: "每次额外射出两颗弹丸",
      tip: "Two extra pellets per shot",
      kind: "scatter",
    },
    car: {
      name: "六轮越野车",
      en: "Rover",
      cost: [30, 2, 20],
      desc: "停在屋外，速度翻倍，可两栖",
      tip: "Parked outside. Fast & amphibious.",
      kind: "rover",
    },
    radio: {
      name: "深空通讯器",
      en: "Radio",
      cost: [24, 2, 25],
      desc: "接收地球的返航坐标",
      tip: "Receive Earth coordinates",
      kind: "radio",
    },
  },
  stations = {
    door: {
      x: 0,
      z: 3.54,
    },
    bed: {
      x: -3.56,
      z: -0.56,
    },
    desk: {
      x: 0.05,
      z: -2.68,
    },
    radio: {
      x: 3.41,
      z: -1.58,
    },
  };
export { recipes, stations };
