import { bearing, nearest } from "./planet.js";

// A single holster track owns both tools. The mesh may change only at zero
// extension. Brief gaps between targets or pieces do not restart a draw.
export function emptyHands() {
  return {
    item: null,
    amount: 0,
    demand: null,
    busyUntil: 0,
    angle: null,
    stance: "free",
  };
}
export function updateHands(game, dt) {
  const p = game.player,
    h = p.hand,
    now = game.time;
  if (game.inside || game.ending) {
    p.hand = emptyHands();
    return false;
  }
  const threat = game.aim || nearest(p, game.enemies, 10.6, (u) => u.hp > 0);
  if (threat || p.recoil > 0.09) {
    h.demand = game.weapon;
    h.busyUntil = now + 0.97;
    if (threat) h.angle = bearing(p, threat);
  } else if (game.pull && (h.demand === "vacuum" || now > h.busyUntil - 0.57)) {
    h.demand = "vacuum";
    h.busyUntil = now + 0.51;
    // All pieces in one pile share an aim point to prevent wrist jitter.
    h.angle = bearing(p, game.piles[game.pull.pile] || game.pull);
  } else if (now >= h.busyUntil) {
    h.demand = null;
  } else if (h.demand && h.demand !== "vacuum") {
    h.demand = game.weapon;
  }
  if (h.item && h.item !== h.demand) {
    h.stance = "stow";
    h.amount = Math.max(0, h.amount - dt / (h.demand ? 0.133 : 0.24));
    if (h.amount > 0) return false;
    h.item = null;
  }
  if (!h.demand) {
    h.angle = null;
    h.stance = "free";
    return false;
  }
  if (!h.item) h.item = h.demand;
  h.amount = Math.min(1, h.amount + dt / (h.item === "vacuum" ? 0.235 : 0.178));
  h.stance = h.amount < 1 ? "draw" : h.item === "vacuum" ? "collect" : "combat";
  return h.item === game.weapon && h.amount >= 0.68;
}
