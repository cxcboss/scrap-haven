import { distance } from "./planet.js";
import { fenceArmor } from "./buildings.js";
export const upgrades = {
  ballista: [
    "营顶重弩",
    "Ballista",
    "每次齐射多锁定 1 人，每发伤害 +4。",
    "One extra target and +4 damage per volley bolt.",
    "tower",
  ],
  timber: [
    "抢修工坊",
    "Wall crew",
    "每批敌人来袭时，营地附近的围栏恢复 25 耐久。",
    "Nearby walls regain 25 durability at each formation.",
    "wall",
  ],
  banner: [
    "守望战旗",
    "Rally banner",
    "每次齐射额外恢复 12 点营地护盾。",
    "Restore 12 camp shield with each volley.",
    "hut",
  ],
};
export function fortification(game, fire, emit) {
  const weapons = () =>
    game.buildings.filter(
      (b) => b.kind === "tower" && distance(b, game.home()) <= 14,
    );
  function upgradeFort(id) {
    const base = game.home();
    if (
      !base ||
      game.raid ||
      game.inside ||
      !Object.hasOwn(upgrades, id) ||
      game.fort[id] >= 2 ||
      !game.plans
    )
      return false;
    game.plans--;
    game.fort[id]++;
    base.age = 0;
    emit("build", base);
    return true;
  }
  function resupply() {
    if (!game.fort.timber) return;
    for (const w of game.buildings)
      if (w.kind === "wall" && distance(w, game.home()) <= 14) {
        w.armor = Math.min(
          fenceArmor(w.level),
          w.armor + game.fort.timber * 25,
        );
        emit("repair", w);
      }
  }
  function volley() {
    const raid = game.raid,
      base = game.home();
    if (!raid || raid.rally < 6 || !base || game.ending) return false;
    const towers = weapons(),
      fort = game.fort;
    const priority = (u) =>
      distance(base, u) -
      (u.id === game.focusId && game.time < game.markTime
        ? 17
        : u.kind === "mortar"
          ? 13
          : 0);
    const targets = game.enemies
      .filter((u) => u.wave && u.hp > 0 && distance(u, base) < 19)
      .sort((a, b) => priority(a) - priority(b))
      .slice(0, 2 + base.level + Math.min(towers.length, 3) + fort.ballista);
    if (!targets.length) return false;
    raid.rally = 0;
    raid.shield = Math.min(game.maxBarrier(), raid.shield + fort.banner * 12);
    const sites = [base, ...towers];
    targets.forEach((u, i) => {
      const source = sites[i % sites.length];
      fire(
        source,
        u,
        12 + 4 * source.level + 4 * fort.ballista,
        false,
        0,
        null,
        true,
      );
      const bolt = game.shots.at(-1);
      bolt.volley = true;
      bolt.life = 1.75;
      bolt.y = source === base ? 5.27 : 2.46;
      source.flash = 0.154;
    });
    emit("volley", base, targets.length);
    return true;
  }
  return { volley, resupply, upgradeFort };
}
