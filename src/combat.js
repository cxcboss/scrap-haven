import { bearing, distance, offset, nearest } from "./planet.js";
import { weapons, vehicleTypes } from "./equipment.js";
import { moveToward } from "./buildings.js";

export function attackPower(game, weapon, escort = false) {
  const base = 8 + game.level * 3;
  return Math.round(
    base *
      weapons[weapon].power *
      (escort ? 0.54 : 1) *
      (game.cleared.includes(6) ? 1.5 : 1),
  );
}

export function combat(game, emit, hit, fire) {
  const { player } = game;
  function strike(actor, target, id) {
    const item = weapons[id],
      ally = actor !== player;
    const power = attackPower(game, id, ally),
      angle = bearing(actor, target);
    const event = (from, to) =>
      emit("strike", from, { id, angle, to: { x: to.x, z: to.z }, ally });
    const live = game.enemies.filter((e) => e.hp > 0);
    actor.recoil = item.type === 0 ? 0.38 : 0.19;
    if (item.type === 1) {
      fire(actor, target, power, false, 0, id);
      if (id === "buckshot" || (!ally && game.gear.scatter)) {
        const extra = live.filter(
          (e) => e !== target && distance(e, actor) < item.range,
        );
        for (const side of [-1, 1])
          fire(
            actor,
            extra[side === 1 ? 1 : 0] || target,
            id === "gun" ? Math.ceil(power * 0.57) : power,
            false,
            side * 0.39,
            id,
          );
      }
      event(actor, target);
    } else if (id === "arc") {
      let from = actor,
        next = target;
      const touched = new Set();
      for (let n = 0; next && n < 4; n++) {
        touched.add(next);
        event(from, next);
        hit(next, Math.ceil(power * 0.84 ** n), from, 0.17);
        from = next;
        next = nearest(from, live, 4.4, (e) => !touched.has(e));
      }
    } else {
      event(actor, id === "rail" ? offset(actor, item.range, angle) : target);
      for (const enemy of live) {
        const d = distance(actor, enemy);
        if (d > item.range) continue;
        const delta = bearing(actor, enemy) - angle;
        if (
          id === "rail" &&
          (Math.cos(delta) < 0 ||
            Math.abs(d * Math.sin(delta)) > (enemy.boss ? 1.25 : 0.76))
        )
          continue;
        if (id === "blade" && Math.cos(delta) < 0.14) continue;
        hit(
          enemy,
          power,
          actor,
          id === "maul" ? 2.1 : id === "blade" ? 0.59 : 0.16,
        );
      }
    }
    return (
      item.interval *
      (1 - game.level * 0.045) *
      (ally ? 1.55 + Math.max(0, game.jobs[1] - 3) * 0.12 : 1)
    );
  }
  function playerAttack(dt) {
    const item = weapons[game.weapon];
    game.aim = nearest(player, game.enemies, item.range, (e) => e.hp > 0);
    game.reload = (game.reload || 0) - dt;
    if (game.aim && game.reload <= 0)
      game.reload = strike(player, game.aim, game.weapon);
  }
  function escort(member, dt) {
    const index = member.slot,
      team = index % 3,
      row = Math.floor(index / 3);
    const id = game.teams[team],
      item = weapons[id];
    const slot = offset(
      player,
      2.05 + row * 1.12 + (game.driving ? 1 : 0),
      player.rot + Math.PI + [0.93, 0, -0.93][team] + 0.15 * (row % 2),
    );
    if (distance(member, player) > 15) Object.assign(member, slot);
    const melee = item.type === 0;
    const target = nearest(
      member,
      game.enemies,
      melee ? 9 : item.range,
      (e) => e.hp > 0 && distance(player, e) < 12,
    );
    const goal =
      melee && target ? offset(target, 1.35, bearing(target, member)) : slot;
    member.walk = distance(member, goal) > 0.27;
    member.recoil = Math.max(0, (member.recoil || 0) - dt * 1.8);
    if (member.walk)
      moveToward(
        member,
        goal,
        dt * (game.driving ? vehicleTypes[game.vehicle.kind].speed + 2 : 8.9),
      );
    member.rot = target
      ? bearing(member, target)
      : member.walk
        ? bearing(member, goal)
        : player.rot;
    if (target && member.cool <= 0 && distance(member, target) <= item.range)
      member.cool = strike(member, target, id);
  }
  return { playerAttack, escort };
}
