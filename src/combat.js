import { updateHands } from "./hands.js";
import { heightAt } from "./terrain.js";
import { bearing, distance, offset, nearest } from "./planet.js";
import { weapons, vehicleTypes } from "./equipment.js";
import { moveToward } from "./buildings.js";

export function attackPower(game, weapon, escort = false) {
  const base = 8 + game.level * 2;
  return Math.round(
    base *
      weapons[weapon].power *
      (escort ? 0.44 * (1 + 0.15 * (game.mods.turret || 0)) : 1) *
      (game.cleared.includes(6) ? 1.5 : 1),
  );
}

export function combat(game, emit, hit, fire) {
  const { player } = game;
  function strike(actor, target, id) {
    const item = weapons[id],
      ally = actor !== player;
    const counter = !ally && player.counter > 0;
    const moving = !ally && Math.hypot(player.vx, player.vz) > 2.1;
    const vantage =
      !ally && player.altitude > heightAt(target.x, target.z) + 1.45;
    const power = Math.round(
        attackPower(game, id, ally) *
          (counter ? 2.45 : 1) *
          (vantage ? 1.32 : 1) *
          (moving ? 1.14 + 0.12 * (game.mods.velocity || 0) : 1),
      ),
      angle = bearing(actor, target);
    if (!ally) {
      player.swingIndex = (player.swingIndex ?? -1) + 1;
      player.swingType = player.swingIndex % 3;
      player.cycle = item.type === 1 ? 0.34 : 0;
      player.empowered = counter;
      if (counter) player.counter = 0;
    }
    const event = (from, to) =>
      emit("strike", from, {
        id,
        angle,
        to: { x: to.x, z: to.z },
        ally,
        counter,
        stroke: ally ? 0 : player.swingType,
      });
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
      event(
        actor,
        id === "rail"
          ? offset(actor, item.range + (vantage ? 1.65 : 0), angle)
          : target,
      );
      for (const enemy of live) {
        const d = distance(actor, enemy);
        if (d > item.range + (id === "rail" && vantage ? 1.65 : 0)) continue;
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
    if (!ally) player.empowered = false;
    return (
      item.interval *
      (1 - game.level * 0.027) *
      (ally ? 1.72 + Math.max(0, game.jobs[1] - 3) * 0.38 : 1)
    );
  }
  // Shared cooldown across weapon swaps. No charge is spent on a missed input.
  function skill(selected) {
    if (game.inside || game.ending || player.skillCD > 0) return false;
    const id = game.weapon,
      item = weapons[id],
      reach = item.range + (id === "rail" ? 3 : id === "gun" ? 2.45 : 1.45);
    const live = game.enemies.filter(
      (u) => u.hp > 0 && distance(player, u) <= reach,
    );
    const lock =
      game.markTime > game.time && live.find((u) => u.id === game.focusId);
    const target = selected || lock || nearest(player, live);
    if (!live.includes(target)) return false;
    const angle = bearing(player, target),
      power = attackPower(game, id);
    // Keep an automatic attack from interrupting the longer skill follow-through.
    game.reload = Math.max(game.reload || 0, 0.37);
    player.swingType = 3;
    player.skillCD = 5.4;
    player.recoil = 0.48;
    game.aim = target;
    player.hand.angle = angle;
    if (!player.hand.item) {
      player.hand.item = player.hand.demand = id;
      player.hand.amount = 0.37;
      player.hand.stance = "draw";
    }
    player.hand.busyUntil = game.time + 0.97;
    game.moved = true;
    emit("skill", player, id);
    const trace = (from, to) =>
      emit("strike", from, {
        id,
        angle,
        to: { x: to.x, z: to.z },
        special: true,
        reach,
      });
    const interrupt = (enemy, seconds) => {
      if (!enemy.boss) {
        enemy.rush = enemy.charge = 0;
        enemy.stun = Math.max(enemy.stun || 0, seconds);
      }
    };
    if (id === "arc") {
      const seen = new Set();
      let next = target,
        from = player;
      while (next && seen.size < 7) {
        seen.add(next);
        trace(from, next);
        interrupt(next, 1.03);
        hit(next, Math.round(power * 1.52), from, 0.27, true);
        from = next;
        next = nearest(
          from,
          game.enemies,
          5.6,
          (u) => u.hp > 0 && !seen.has(u),
        );
      }
    } else if (item.type === 1) {
      trace(player, target);
      const cone = [
        target,
        ...live.filter(
          (u) => u !== target && Math.cos(bearing(player, u) - angle) > 0.69,
        ),
      ];
      const count = id === "gun" ? 3 : 9;
      for (let i = 0; i < count; i++) {
        const delta = (i - (count - 1) / 2) * (id === "gun" ? 0.29 : 0.16);
        fire(
          player,
          id === "gun" ? target : cone[i % cone.length],
          Math.round(power * (id === "gun" ? 1.44 : 1.13)),
          false,
          delta,
          id,
          true,
        );
      }
    } else {
      trace(player, id === "rail" ? offset(player, reach, angle) : target);
      for (const u of live) {
        const delta = bearing(player, u) - angle;
        if (
          id === "rail" &&
          (Math.cos(delta) < 0 ||
            Math.abs(Math.sin(delta)) * distance(player, u) > 1.83)
        )
          continue;
        interrupt(u, id === "maul" ? 1.6 : 0.49);
        hit(
          u,
          Math.round(power * (id === "maul" ? 1.15 : 1.88)),
          player,
          id === "maul" ? 2.32 : 0.72,
          true,
        );
      }
    }
    return true;
  }
  function playerAttack(dt) {
    const item = weapons[game.weapon];
    const inReach = (e) =>
      e.hp > 0 &&
      distance(player, e) <=
        item.range +
          (item.type !== 0 && player.altitude > heightAt(e.x, e.z) + 1.45
            ? 1.65
            : 0);
    const marked =
      game.markTime > game.time &&
      game.enemies.find((u) => u.id === game.focusId && inReach(u));
    const threat =
      game.raid &&
      nearest(
        player,
        game.enemies,
        item.range + 1.66,
        (u) => u.wave && inReach(u),
      );
    game.aim =
      marked ||
      threat ||
      nearest(player, game.enemies, item.range + 1.66, inReach);
    player.vantage =
      !!game.aim && player.altitude > heightAt(game.aim.x, game.aim.z) + 1.45;
    game.reload = (game.reload || 0) - dt;
    const drawn = updateHands(game, dt);
    if (drawn && game.aim && game.reload <= 0)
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
    const marked =
      game.time < game.markTime &&
      game.enemies.find(
        (u) =>
          u.hp > 0 &&
          u.id === game.focusId &&
          distance(u, member) < (melee ? 9 : item.range),
      );
    const target =
      marked ||
      nearest(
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
  return { playerAttack, escort, skill };
}
