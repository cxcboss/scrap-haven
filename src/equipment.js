export const weapons = {
  blade: {
    skill: ["回旋", "Whirl", "环身回旋斩", "360° cleave"],
    name: "弧光刀",
    en: "Sun blade",
    type: 0,
    range: 3.2,
    power: 2.1,
    interval: 0.54,
    price: 0,
    color: "#71ffcd",
    desc: "横扫前方扇区",
    tip: "Sweep a wide arc",
  },
  maul: {
    skill: ["地裂", "Quake", "大范围眩晕", "Wide stun"],
    name: "破阵锤",
    en: "Quake maul",
    type: 0,
    range: 3.5,
    power: 3.4,
    interval: 1.16,
    price: 35,
    color: "#ff9b4a",
    desc: "震地击退周围敌人",
    tip: "Radial knockback",
  },
  gun: {
    skill: ["聚火", "Volley", "三连重弹", "3 heavy rounds"],
    name: "废铁炮",
    en: "Scrap cannon",
    type: 1,
    range: 8.2,
    power: 1,
    interval: 0.44,
    price: 0,
    color: "#ffdc64",
    desc: "消耗拆解弹药增伤",
    tip: "Boosted by recycled ammo",
  },
  buckshot: {
    skill: ["弹幕", "Salvo", "扇形九连射", "9-shot fan"],
    name: "烈火霰弹",
    en: "Firestorm",
    type: 1,
    range: 6.4,
    power: 0.62,
    interval: 0.69,
    price: 50,
    color: "#ff7752",
    desc: "三发散射，近身齐射",
    tip: "Three spreading pellets",
  },
  arc: {
    skill: ["雷暴", "Storm", "七连电击定身", "Stun 7 targets"],
    name: "电弧枪",
    en: "Arc caster",
    type: 2,
    range: 8.8,
    power: 1.24,
    interval: 0.73,
    price: 75,
    color: "#7afaff",
    desc: "闪电连锁四个目标",
    tip: "Chain up to four hits",
  },
  rail: {
    skill: ["贯星", "Lance", "超宽破盾光束", "Wide shield piercer"],
    name: "星轨光束",
    en: "Prism lance",
    type: 2,
    range: 11.5,
    power: 2.45,
    interval: 0.96,
    price: 90,
    color: "#dc98ff",
    desc: "贯穿直线上的敌人",
    tip: "Piercing beam",
  },
};
export const families = [
  ["冷兵器", "Melee"],
  ["热武器", "Firearms"],
  ["高科技", "Tech"],
];
export const vehicleTypes = {
  bike: {
    key: "bike",
    name: "追风摩托",
    en: "Wind bike",
    speed: 15.8,
    r: 0.53,
    penalty: 0.58,
    price: 45,
    wheels: 2,
    desc: "两轮 · 极速穿行",
    tip: "2 wheels · Sprint",
  },
  trike: {
    key: "trike",
    name: "拓荒三轮",
    en: "Hauler",
    speed: 10.5,
    r: 0.92,
    penalty: 0.45,
    price: 70,
    wheels: 3,
    desc: "三轮 · 出库后背包 +16 格",
    tip: "3 wheels · +16 slots deployed",
  },
  rover: {
    key: "car",
    name: "六轮越野车",
    en: "Rover",
    speed: 11.96,
    r: 1.16,
    penalty: 0.12,
    price: 95,
    wheels: 6,
    desc: "六轮 · 水陆两栖",
    tip: "6 wheels · Amphibious",
  },
};
export const materials = {
  sack: ["废料袋", "Bags", 3],
  scrap: ["废铁", "Scrap", 3],
  peel: ["生物质", "Biomass", 1],
  tin: ["铁罐", "Cans", 2],
  rim: ["轮毂", "Rims", 4],
  cell: ["电池", "Cells", 3],
};
export const xpCosts = [0, 30, 65, 105, 165, 240];

export const baseCapacity = (game) => 24 + game.packLevel * 12;
export const capacity = (game) =>
  baseCapacity(game) + (game.vehicle?.kind === "trike" ? 16 : 0);
export const packValue = (bag) =>
  bag.reduce((sum, kind) => sum + materials[kind][2], 0);
export function inventory(game, pay, emit) {
  function recycle(type) {
    const items = game.bag.filter((item) => !type || item === type);
    if (!items.length) return false;
    game.bag = game.bag.filter((item) => type && item !== type);
    const metal = packValue(items),
      cores = items.filter((item) => item === "cell").length;
    game.metal += metal;
    game.cores += cores;
    game.ammo = game.ammo.concat(items).slice(-48);
    emit("recycle", game.player, { metal, cores });
    return true;
  }
  function expand() {
    if (game.packLevel >= 4 || !pay([0, 0, 25 * (1 + game.packLevel)]))
      return false;
    game.packLevel++;
    return true;
  }
  function supply() {
    if (!pay([0, 0, 40])) return false;
    game.metal += 40;
    game.cores += 3;
    return true;
  }
  function equip(id, team = -1) {
    const item = weapons[id];
    if (
      !item ||
      !Number.isInteger(team) ||
      team < -1 ||
      team >= game.teams.length
    )
      return false;
    if (!game.unlocked.includes(id)) {
      if (!pay([0, 0, item.price])) return false;
      game.unlocked.push(id);
    }
    if (team < 0) game.weapon = id;
    else game.teams[team] = id;
    return true;
  }
  return { recycle, expand, supply, equip };
}
