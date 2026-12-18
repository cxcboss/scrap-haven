// Each submerged black box supplies a permanent choice, saved even when the
// player banks it during a fight. No random reroll on opening the equipment screen.
export const relics = {
  afterburn: [
    "离子尾焰",
    "Ion wake",
    "冲刺伤害 +7，充能速度 +14%",
    "Dash +7 damage, +14% recharge",
    "dash",
  ],
  splitter: [
    "连锁引爆",
    "Chain fuse",
    "击破敌人时，爆炸波及 3 米内的敌军",
    "Kills blast enemies within 3 m",
    "pulse",
  ],
  shield: [
    "潮汐护盾",
    "Tidal shield",
    "每隔 12 秒抵挡 1 次伤害，升级缩短间隔",
    "Block a hit every 12s. Ranks shorten the wait",
    "core",
  ],
  magnet: [
    "引力井",
    "Gravity well",
    "脉冲范围 +0.8 米，吸取距离 +0.5 米",
    "Pulse +0.8 m, salvage reach +0.5 m",
    "bag",
  ],
  velocity: [
    "疾跑扳机",
    "Run and gun",
    "移动射击伤害 +12%",
    "Deal +12% damage while moving",
    "gun",
  ],
  turret: [
    "哨兵网络",
    "Watchtower",
    "炮塔和护卫伤害 +15%",
    "Turrets and escorts deal +15% damage",
    "crew",
  ],
  tide: [
    "破浪鳍",
    "Hydrofin",
    "游泳速度每级提高基础移速的 5.7%",
    "Swim +5.7% of base speed per rank",
    "dash",
  ],
  fort: [
    "营地装甲",
    "Reinforcement",
    "每场保卫战的护盾上限 +22",
    "Camp shield +22 per raid",
    "core",
  ],
};
export function optionsFor(game) {
  const list = Object.keys(relics),
    n = game.caches.filter((o) => o.taken).length - game.shards;
  return [0, 1, 2, 4, 3, 5, 6, 7]
    .map((i) => list[(n * 3 + i + Math.floor(n / 2)) % list.length])
    .filter((id) => (game.mods[id] || 0) < 4)
    .slice(0, 3);
}
export function install(game, id) {
  if (!game.shards || !optionsFor(game).includes(id)) return false;
  game.mods[id] = (game.mods[id] || 0) + 1;
  game.shards--;
  if (id === "shield") game.player.shieldWait = 0;
  return true;
}
