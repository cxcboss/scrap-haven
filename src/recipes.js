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
      name: "废铁炮散射器",
      en: "Cannon splitter",
      cost: [21, 2, 15],
      desc: "废铁炮额外射出两颗弹丸",
      tip: "Two extra scrap cannon rounds",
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
    bike: {
      name: "追风摩托",
      en: "Wind bike",
      kind: "bike",
      cost: [14, 1, 12],
      desc: "两轮轻型高速摩托",
      tip: "Lightweight, high speed",
    },
    trike: {
      name: "拓荒三轮",
      en: "Hauler",
      kind: "trike",
      cost: [22, 1, 18],
      desc: "三轮货斗，背包 +16 格",
      tip: "Cargo bed, +16 slots",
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
