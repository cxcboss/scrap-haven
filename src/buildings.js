import { distance, bearing, offset } from "./planet.js";
const plans = {
    hut: {
      r: 2.66,
      cost: [12, 0],
      name: "太空小屋",
      en: "Haven",
      desc: "进屋休息、制造装备和修复通讯",
      tip: "Go inside to rest and craft gear.",
    },
    mill: {
      r: 1.1,
      cost: [16, 1],
      name: "大嘴拆解机",
      en: "Chomper",
      desc: "自动拆附近废品，产量双倍",
      tip: "Eat nearby scrap for double yield.",
      radius: 12,
    },
    tower: {
      r: 0.94,
      cost: [12, 0],
      name: "双管炮塔",
      en: "Twin gun",
      desc: "自动瞄准，守住这片区域",
      tip: "Auto-fire at nearby threats.",
      radius: 10,
    },
    farm: {
      r: 1.2,
      cost: [10, 0],
      name: "烤肉田",
      en: "Meat patch",
      desc: "长出烤肉，供应远征补给",
      tip: "Grow snacks for field healing.",
    },
    wall: {
      r: 1.155,
      cost: [3, 0],
      name: "合金围栏",
      en: "Fence",
      desc: "拦截炮弹，抵挡兽群，战后自修",
      tip: "Stops shots and beasts. Self-repairs.",
    },
    relay: {
      r: 0.97,
      cost: [24, 2],
      name: "招募天线",
      en: "Beacon",
      desc: "呼叫新住客，也会招来追兵",
      tip: "Call survivors. Beware of pursuit!",
    },
    forge: {
      r: 1.32,
      cost: [18, 1],
      name: "精炼炉",
      en: "Refinery",
      desc: "每 20 秒用 4 金属炼 1 芯",
      tip: "4 scrap → 1 core every 20 s",
    },
    mint: {
      r: 1.18,
      cost: [22, 1],
      name: "铸币机",
      en: "Coin press",
      desc: "每 16 秒用 3 金属铸 5 币",
      tip: "3 scrap → 5 coins every 16 s",
    },
    shuttle: {
      r: 2.65,
      cost: [64, 5, 50],
      name: "返航飞船",
      en: "Starship",
      desc: "通讯器和两枚引擎就绪后建造",
      tip: "Needs a radio and two engines",
    },
  },
  levelCosts = [
    [0, 0],
    [18, 1],
    [32, 2],
    [46, 3],
    [65, 4],
    [90, 6],
  ],
  bonuses = [
    null,
    ["移动速度 +20%", "Run speed +20%"],
    ["吸取范围 +1 米", "Reach +1 m"],
    ["最大生命 +40", "Max HP +40"],
    ["炮塔射速 +35%", "Tower rate +35%"],
    ["涡旋冷却 −1 秒", "Burst cooldown −1s"],
    ["炮弹伤害 +50%", "Cannon damage +50%"],
  ],
  crewLimit = 21,
  roles = [
    ["拾荒", "Salvage"],
    ["护卫", "Escort"],
    ["搜芯", "Tinker"],
  ],
  origin = {
    x: 0,
    z: 0,
  },
  moveToward = (e, t, s) => {
    const n = distance(e, t);
    n > 1e-5 && Object.assign(e, offset(e, Math.min(s, n), bearing(e, t)));
  };
function damage(e, t) {
  e.hp = Math.max(0, e.hp - t);
  e.hit = 0.172;
}
function upgradeCost(e) {
  return [Math.round(plans[e.kind].cost[0] * e.level * 0.81), e.level];
}
export {
  plans,
  levelCosts,
  bonuses,
  crewLimit,
  roles,
  origin,
  moveToward,
  damage,
  upgradeCost,
};
