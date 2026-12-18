import { upgrades } from "./fort.js";
import { waystones, completed, progress, routeLabel } from "./routes.js";
import { Transit } from "./transit.js";
import { emptyHands } from "./hands.js";
import { Signals, radar } from "./signals.js";
import { relics, optionsFor } from "./relics.js";
import { troops, linkedGuards, captains } from "./army.js";
import {
  capacity,
  baseCapacity,
  packValue,
  vehicleTypes,
  weapons,
  xpCosts,
} from "./equipment.js";
import { loadoutPanels } from "./loadout.js";
import { Impacts } from "./impact.js";
import {
  clamp,
  distance,
  bearing,
  offset,
  step,
  transport,
  groves,
  zones,
  nearest,
} from "./planet.js";
import { Cinematic } from "./story.js";
import { recipes, stations } from "./recipes.js";
import { climate, objective } from "./objectives.js";
import { drawWeather, drawPickups, drawAtlas } from "./overlay.js";
import { WorldView } from "./view.js";
import { Sound } from "./sound.js";
import { icon } from "./icons.js";
import {
  plans,
  fenceArmor,
  fenceRadius,
  canEnclose,
  onFence,
  bonuses,
  crewLimit,
  roles,
  upgradeCost,
} from "./buildings.js";
import { createGame } from "./game.js";
const impacts = new Impacts();
const signals = new Signals();
let hitStop = 0;
const byId = (e) => document.getElementById(e),
  canvas = byId("world"),
  interfaceRoot = byId("ui"),
  readStore = (e) => {
    try {
      return localStorage.getItem("haven-" + e);
    } catch {
      return null;
    }
  };
function writeStore(e, t) {
  try {
    return (localStorage.setItem("haven-" + e, t), true);
  } catch {
    return false;
  }
}
let options = {
  music: true,
  sound: true,
  shake: !matchMedia("(prefers-reduced-motion: reduce)").matches,
  en: !navigator.language.startsWith("zh"),
};
try {
  Object.assign(options, JSON.parse(readStore("v5-opts")));
} catch {}
const sound = new Sound(options),
  tr = (e, t) => (options.en ? t : e),
  label = (e) => tr(e.name, e.en),
  keycap = (e) => (e ? "<kbd>" + e + "</kbd>" : ""),
  roundButton = (e, t, s, n = "", r = "") =>
    `<button class="round ${n}" aria-label="${r || e}" id="${e}" data-act="${e}">${icon(s)}${keycap(t)}</button>`,
  action = (e, t, s = "gold", n = "") =>
    `<button class="action ${s}" data-act="${e}">${t}${keycap(n)}</button>`,
  counter = (e, t) =>
    `<div class="slab counter ${e === "food" ? "snack" : ""}">${icon(e)}<span id="${e}">${t}</span></div>`,
  numbers = [],
  pickups = [],
  ripples = [],
  transfers = [],
  keys = new Set(),
  thumbnails = {};
let game,
  modal = "",
  selected = null,
  placement = null,
  pointer = null,
  hi = 0,
  di,
  ui,
  dirty = true;
try {
  game = createGame(readStore("v5"), feedback);
} catch {
  game = createGame(null, feedback);
}
const player = game.player;
let view;
try {
  view = new WorldView(canvas, game);
} catch (e) {
  throw (
    (byId("loading").textContent = tr(
      "无法启动 3D 画面，请开启硬件加速并使用支持 WebGL 2 的浏览器",
      "Enable hardware acceleration and try a WebGL 2 browser.",
    )),
    e
  );
}
const save = () => writeStore("v5", game.snapshot()),
  movie = new Cinematic(
    view,
    sound,
    tr,
    () => {
      const returned = game.ending;
      game.storySeen = true;
      game.ending = false;
      interfaceRoot.hidden = false;
      stopInput();
      dirty = true;
      lastFrame = performance.now();
      view.ready = false;
      save();
      if (returned) showLog();
    },
    game,
  );
const transit = new Transit(view, game, sound);
function playStory(e = false) {
  closePanel();
  interfaceRoot.hidden = true;
  movie.start(e);
}
const overlay = document.createElement("canvas");
overlay.id = "feedback";
const ctx = overlay.getContext("2d");
function resize() {
  view.resize();
  overlay.width = Math.round(canvas.width / view.resolution);
  overlay.height = Math.round(canvas.height / view.resolution);
  ctx.setTransform(
    overlay.width / innerWidth,
    0,
    0,
    overlay.height / innerHeight,
    0,
    0,
  );
}
const {
  showGear: weaponPanel,
  showGarage,
  showBag,
  teamCards,
  testButtons,
} = loadoutPanels(game, { panel, tr, label, thumbnail, action, price, stash });
let targetTeam = -1;
function showGear(team = -1) {
  targetTeam = team;
  weaponPanel(team);
}
function renderHUD() {
  document.documentElement.lang = tr("zh-CN", "en");
  interfaceRoot.innerHTML = `<div id="damage"></div><div id="status">
 <button id="profile" aria-label="${tr("装备", "Gear")}" data-act="gear"><div id="portrait" class="round sea">${icon("hero")}<span id="lvl"></span></div><div id="vital" class="slab"><div class="hp"><i></i><span></span></div></div>${keycap("E")}</button>
 <div id="counts">${counter("metal", 0)}${counter("core", 0)}${counter("coins", 0)}${counter("food", 0)}</div>
 <button id="test-flag" class="slab" data-act="pause"></button><div id="space"></div>${roundButton("map", "M", "map", "lime", tr("地图", "Map"))}${roundButton("pause", "Esc", "pause", "", tr("暂停", "Pause"))}</div>
 <button id="mission" class="row" data-act="goal"></button>
 <div id="field-state"></div>
 <div id="combo" hidden></div><button id="raid-meter" data-act="volley" hidden></button>
 <button data-act="mods" id="mod-alert" hidden></button>
 <div id="clock"><strong id="sector"></strong><div><span id="suns"><i></i><i></i></span><b></b></div><span id="weather"></span></div>
 <div id="cabin" hidden></div><div id="hint"></div><div id="notice" hidden></div><div id="zone" hidden></div>
 <div id="ms"></div>
 <div id="arrow">${icon("go")}<span></span></div>
 <div id="intro" hidden><span></span></div><div id="stick" hidden><div></div></div>
 <div id="controls" class="desktop"><strong>WASD</strong> ${tr("移动　/　鼠标点地或拖动", "Move　/　Click or drag")}</div>
 <div id="left">
 <button id="bag" class="round gold" data-act="bag" aria-label="${tr("背包", "Pack")}">${icon("bag")}<span id="load"></span>${keycap("I")}</button>
 <button id="armory" class="round violet" data-act="gear" aria-label="${tr("武器", "Weapons")}">${icon(game.weapon)}<span></span>${keycap("E")}</button>
 <button id="garage" class="round sea" data-act="garage" aria-label="${tr("车库", "Garage")}">${icon("garage")}<span>${tr("车库", "Garage")}</span>${keycap("V")}</button>
 ${roundButton("workers", "C", "crew", "lime", tr("小队", "Squad"))}
 ${roundButton("return", "H", "home", "", tr("回家", "Recall"))}</div>
 <div id="actions">${roundButton("skill", "J", game.weapon, "violet", tr("战技", "Skill"))}${roundButton("dash", "Shift", "dash", "dash", tr("冲刺闪避", "Dash"))}${roundButton("build", "B", "hammer", "gold", tr("建造", "Build"))}${roundButton("blast", "Space", "pulse", "sea", tr("脉冲爆发", "Vacuum burst"))}</div>
 <div id="plan" hidden></div>
 <div id="veil" hidden><section class="panel"><div id="title" class="action gold"></div>${roundButton("exit", "Esc", "close", "red", tr("关闭", "Close"))}<div id="panelBody"></div></section></div>`;
  interfaceRoot.prepend(overlay);
  byId("map").insertAdjacentHTML(
    "afterbegin",
    '<canvas width="160" height="160" id="scope"></canvas>',
  );
  byId("skill").insertAdjacentHTML(
    "beforeend",
    '<span class="caption"></span>',
  );
  byId("dash").insertAdjacentHTML(
    "beforeend",
    '<span class="caption">' +
      tr("冲刺", "Dash") +
      '</span><span id="cells"><i></i><i></i></span>',
  );
  byId("dash").title = tr(
    "快速穿过敌阵，闪避伤害并反击",
    "Dash through a hit to counter",
  );
  byId("blast").insertAdjacentHTML(
    "beforeend",
    '<span id="power-ring"></span>',
  );
  byId("vital").insertAdjacentHTML("beforeend", '<div id="xpbar"></div>');
  byId("build").insertAdjacentHTML(
    "beforeend",
    '<span class="caption">' + tr("建造", "Build") + "</span>",
  );
  byId("blast").insertAdjacentHTML(
    "beforeend",
    '<span class="caption">' + tr("脉冲", "Pulse") + "</span>",
  );
  byId("workers").insertAdjacentHTML("beforeend", "<span></span>");
  byId("blast").insertAdjacentHTML(
    "beforeend",
    '<span id="cool" hidden></span>',
  );
  byId("map").title = tr("地图 · 标记路线", "Map · Set route");
  byId("blast").title = tr(
    "吸走周围废品，震飞敌人",
    "Collect scrap & repel enemies",
  );
  byId("return").insertAdjacentHTML(
    "beforeend",
    '<span id="home-dist"></span>',
  );
  byId("return").title = tr("返回营地", "Return to haven");
  byId("build").title = tr("自由搭建", "Build anywhere");
  dirty = true;
}
function formatCount(e) {
  return e < 1e3
    ? e
    : e < 1e4
      ? Math.floor(e / 100) / 10 + "k"
      : Math.floor(e / 1e3) + "k";
}
function setText(e, t) {
  let s = byId(e);
  s.textContent !== String(t) && (s.textContent = t);
}
function notice(e, t = 2.2) {
  clearTimeout(di);
  byId("notice").textContent = e;
  byId("notice").hidden = false;
  di = setTimeout(() => (byId("notice").hidden = true), t * 1e3);
}
function banner(e) {
  clearTimeout(ui);
  byId("zone").textContent = e;
  byId("zone").hidden = false;
  ui = setTimeout(() => (byId("zone").hidden = true), 2200);
}
function floatText(e, t, s = "#fff391", n = 0) {
  numbers.push({
    x: e.x + (Math.random() - 0.5) * 0.7,
    z: e.z,
    y: 2.49 + n,
    text: t,
    color: s,
    t: 1,
  });
}
function feedback(e, t, s) {
  const n = distance(player, t),
    r = n < 15,
    o = (d, u = -4) => {
      r &&
        sound.play(d, u - 0.59 * n, clamp((t.x - player.x) * 0.07, -0.7, 0.7));
    },
    a = (d) => {
      options.shake && r && (view.trauma = Math.min(1, view.trauma + d));
    },
    i = (d, u, v) => {
      r && view.emit(t, d, u, v);
    },
    c = (d, u) => {
      if (!r) return;
      if (ripples.length >= 7) ripples.shift();
      ripples.push({
        x: t.x,
        z: t.z,
        t: 1,
        r: u,
        c: d,
      });
    };
  if (r) signals.add(e, t, s);
  switch (((dirty = true), e)) {
    case "volley":
      i(0xffbd49, 42, 8);
      c("#ffe89d", 5.5);
      sound.punch("nova");
      a(0.22);
      floatText(t, tr("齐射", "VOLLEY") + " ×" + s, "#ffe079", 2.56);
      break;
    case "repair":
      c("#a3ffbf", t.r);
      break;
    case "bloom":
      i(0x99fffa, 21, 4);
      c("#aefeff", 1.76);
      sound.play("vac", -5);
      break;
    case "trail":
      i(0xffc454, 31, 4);
      c("#ffe976", 2.22);
      sound.play("build", -4);
      if (completed(game, s.id))
        notice(label(s) + tr(" · 已解锁地图传送", " · Fast travel unlocked"));
      else
        notice(
          label(s) + tr(" · 路标 ", " · Cairns ") + progress(game, s.id) + "/3",
          1.25,
        );
      break;
    case "target":
      sound.play("snap", -9);
      break;
    case "dash":
      o("vac", -4);
      sound.punch("dash");
      i(0x8affff, 13, 3);
      break;
    case "wake":
      i(0x72fff5, 3, 1.67);
      break;
    case "guard":
      o("clank", -12);
      break;
    case "parry":
      a(0.32);
      sound.punch("parry");
      hitStop = 0.071;
      floatText(player, tr("完美闪避", "PERFECT"), "#97ffea", 0.6);
      break;
    case "absorb":
      o("hatch", -5);
      floatText(player, tr("格挡", "BLOCK"), "#97ffea");
      break;
    case "mend":
      floatText(s, "+", "#86ffc1", 0.11);
      break;
    case "wind":
      o("motor", -12);
      break;
    case "mortar":
      sound.punch("mortar");
      break;
    case "charged":
      sound.punch("parry");
      floatText(player, tr("过载就绪", "OVERDRIVE"), "#ffeb85", 0.63);
      break;
    case "nova":
      sound.punch("nova");
      a(0.57);
      hitStop = 0.064;
      i(0x86ffed, 42, 8.5);
      break;
    case "formation":
      sound.play("hatch", -7);
      break;
    case "cache":
      i(0x72fff5, 36, 4.63);
      sound.play("win", -7);
      c("#6cf6ff", 3.2);
      notice(
        tr(
          "回收黑匣子 · 金属 +12  能量芯 +2  金币 +15",
          "Black box · +12 scrap  +2 cores  +15 G",
        ),
        2.4,
      );
      break;
    case "installed":
      sound.play("build", -4);
      notice(tr("改装完成 · ", "Installed · ") + tr(...relics[s]));
      break;
    case "skill":
      sound.punch("parry");
      a(0.27);
      floatText(player, tr(...weapons[s].skill), weapons[s].color, 0.62);
      break;
    case "strike":
      if (r) {
        impacts.add(t, s);
        if (weapons[s.id].type === 0) {
          o(s.id === "blade" ? "snap" : "clank", s.ally ? -10 : -3);
          if (s.id === "maul") {
            a(0.22);
            i(0xff9955, 14, 4);
          }
        }
        if (weapons[s.id].type === 2) o("fire", s.ally ? -16 : -8);
      }
      break;
    case "full":
      notice(
        tr("背包已满 · 打开背包拆解废品", "Pack full · Open pack to recycle"),
        3,
      );
      break;
    case "recycle":
      sound.play("build", -4);
      floatText(player, "+" + s.metal + tr(" 金属", " scrap"), "#ffdf8a");
      if (s.cores) floatText(player, "◆ +" + s.cores, "#79ffed", 0.8);
      break;
    case "ambush":
      notice(tr("部族伏击  × ", "Ambush  × ") + s, 1.2);
      sound.play("alert", -10);
      break;
    case "coin":
      if (r && !game.inside) {
        o("coin", -3);
        i(16762166, 12, 4);
        floatText(t, "+" + s + tr(" 币", " G"), "#ffdb50", 0.62);
        numbers.at(-1).coin = true;
        for (let u = 0; u < 4; u++)
          pickups.push({
            x: t.x,
            z: t.z,
            u: -u * 0.056,
            id: "coins",
            offset: 40 - u * 24,
          });
      }
      break;
    case "clean":
      i(11336162, 27, 6);
      r && c("#e9ff9b", 1.91);
      break;
    case "in":
    case "out":
      byId("notice").hidden = byId("zone").hidden = true;
      impacts.effects.length = 0;
      view.ready = false;
      sound.play("hatch");
      for (let u of [numbers, ripples, transfers, pickups]) u.length = 0;
      break;
    case "rest":
      sound.play("hatch", -8);
      notice(tr("休息了 2 小时 · 体力回满", "Rested 2 hours · HP full"));
      break;
    case "motor":
      o("motor");
      break;
    case "drive":
      o("gravel", -12);
      i(16767129, 3, 1.45);
      break;
    case "splash":
      o("splash", -8);
      c("#b9faff", game.driving ? 1.8 : 0.94);
      i(9627135, 9, 1.7);
      break;
    case "crafted":
      sound.play("build");
      break;
    case "ending":
      save();
      playStory(true);
      break;
    case "collect":
      pickups.push({
        x: player.x,
        z: player.z,
        u: 0,
        id: "load",
        offset: Math.sin(s.chain * 2.4) * 49,
      });
      (s.chain === 5 || s.chain % 10 === 0) && (o("coin", -9), a(0.22));
      o("grab", -5);
      i(16767826, 11);
      const d = numbers.find((u) => u.pickup && u.t > 0.51);
      d
        ? ((d.pickup += s.x),
          (d.text = "+" + d.pickup),
          (d.t = 1),
          (d.x = player.x),
          (d.z = player.z))
        : (floatText(t, "+" + s.x, "#ffdd7a", 0.79),
          (numbers.at(-1).pickup = s.x));

      break;
    case "pull":
      o("vac", -9);
      break;
    case "step":
      o("step", -13);
      view.emit(
        {
          ...player,
          y: 0.086,
        },
        16766874,
        2,
        1.51,
      );
      break;
    case "pulse":
      o("pulse", -1);
      a(0.349);
      c("#94ffff", s);
      i(3468261, 38, 6);
      break;
    case "build":
      o("build", -2);
      i(16703529, 41, 6);
      a(0.412);
      c("#ffde6e", 2.64);
      game.fridge &&
        !game.fridge.landed &&
        notice(
          tr(
            "信标已上线，求救舱正在着陆！",
            "Beacon online. Escape pod inbound!",
          ),
          1.45,
        );
      break;
    case "land":
      o("crash");
      a(0.58);
      i(16768904, 35, 5);
      c("#fff792", 2.3);
      break;
    case "crew":
      o("win", -10);
      i(8711494, 42, 6);
      notice(tr("救出 7 位居民 · 护卫已随行", "7 rescued · Escorts deployed"));
      break;
    case "reinforce":
      o("hatch", -3);
      c("#df97ff", 3.4);
      floatText(
        player,
        tr("击破紫线护卫", "Break guard links"),
        "#f3c1ff",
        0.48,
      );
      break;
    case "siege":
      sound.play("alert", -2);
      banner(tr("首领出现 · 迎上去拦截！", "Boss incoming · Intercept!"));
      break;
    case "alarm":
      banner(
        game.raid.final
          ? tr("发射倒计时 · 守住营地", "Launch sequence · Defend home")
          : tr("信标亮起，部族来袭！", "Signal detected! Defend the camp!"),
      );
      sound.play("alert", -6);
      break;
    case "shoot":
      o("fire", t === player ? -5 : -10);
      break;
    case "loose":
      sound.punch("bow");
      break;
    case "hit":
      o("clank", -12);
      i(16744504, 4, 3.67);
      if (r) {
        sound.punch(t.heavy ? "heavy" : "hit");
        if (t.heavy) {
          a(0.34);
          hitStop = Math.max(hitStop, 0.049);
        } else if (t.hp <= 0) {
          hitStop = Math.max(hitStop, 0.027);
        }
        const recent = numbers.find((v) => v.hit === t.id && v.t > 0.64);
        if (recent) {
          recent.damage += Number(s);
          recent.text = (t.heavy ? "✦ " : "") + recent.damage;
        } else if (
          t.heavy ||
          t.boss ||
          t === game.aim ||
          numbers.filter((v) => v.hit).length < 3
        ) {
          floatText(
            t,
            t.heavy ? "✦ " + s : s,
            t.heavy ? "#78fff0" : "#fff8cd",
            t.boss ? 1.13 : 0,
          );
          Object.assign(numbers.at(-1), { hit: t.id, damage: Number(s) });
        }
      }
      break;
    case "block":
      o("clank");
      i(16755525, 9);
      break;
    case "blast":
      o("crash", -5);
      a(0.371);
      i(16537912, 22, 5);
      c("#ff5943", t.r);
      break;
    case "pop":
    case "crash":
      o("crash", e === "pop" ? -13 : -5);
      a(e === "pop" ? 0.17 : 0.6);
      i(16738855, e === "pop" ? 19 : 54, 6);
      c("#ffb15c", 2.17);
      break;
    case "hurt":
      sound.punch("heavy");
      o("hurt", -13);
      a(0.52);
      floatText(player, "−" + s, "#ff8271", 1.34);
      byId("damage").style.opacity = "1";
      setTimeout(() => (byId("damage").style.opacity = ""), 141);
      break;
    case "revive":
      view.ready = false;
      notice(
        tr("遭到击倒 · 紧急撤离，损失少量金属", "Downed · Recovered at camp"),
      );
      break;
    case "fail":
      banner(tr("护盾破裂 · 可再挑战", "Shield down · Try again"));
      notice(
        tr(
          "升级营地、增建炮塔，再来一局",
          "Upgrade the haven or build more turrets",
        ),
        3.2,
      );
      break;
    case "victory":
      sound.play("win", -3);
      banner(
        s
          ? tr("信号已送达 · 回营修复通讯器", "Signal sent · Repair the radio")
          : tr("守住了！ +3 能量芯", "Safe! +3 cores"),
      );
      break;
    case "cleared":
      sound.play("win", -2);
      banner(
        game.cleared.length === 6
          ? tr("全境解放！", "Planet liberated!")
          : label(zones[s]) + tr(" · 已解放", " · Liberated"),
      );
      notice(tr(...bonuses[s]) + tr(" · 引擎 +1", " · Engine +1"), 2.52);
      break;
    case "zone":
      banner(label(t));
      break;
    case "suck":
      r &&
        transfers.push({
          x: t.x,
          z: t.z,
          to: s,
          t: 1,
        });
      break;
    case "deposit":
      if (r) {
        const u = numbers.find((v) => v.delivery && v.t > 0.31);
        u
          ? ((u.delivery += s), (u.text = "+" + u.delivery), (u.t = 0.91))
          : (floatText(t, "+" + s, "#ffe786", -0.38),
            (numbers.at(-1).delivery = s));
      }
      break;
    case "chip":
      r && floatText(t, "◆ +1", "#75ffea");
      break;
    case "harvest":
      r && floatText(t, "+1", "#ff9484");
      break;
    case "eat":
      o("grab", -10);
      floatText(player, "+29", "#a6ff71", 1);
      break;
    case "drop":
      i(16767895, 8, 3.42);
      break;
    case "rain":
      r &&
        !game.combat &&
        notice(tr("新一批废品落地了", "Fresh scrap just landed"), 1.6);
      break;
  }
}
function drawOverlay(e) {
  if ((ctx.clearRect(0, 0, view.w, view.h), modal)) return;
  if (game.inside) {
    if (view.h > 510)
      for (let a of ["bed", "desk"]) {
        const i = stations[a],
          c = view.screen(i.x, i.z, a === "bed" ? 1.52 : 2.63);
        c.y > 117 &&
          bubble(
            c.x,
            c.y - 8,
            a === "bed" ? tr("休息", "Rest") : tr("工作台", "Craft"),
            "#ffdc85",
            true,
          );
      }
    return;
  }
  drawWeather(ctx, view, game, placement);
  if (!placement) impacts.draw(ctx, view, game, e);
  const t = (a, i, c, d, u) => {
    ctx.fillStyle = "#211930";
    ctx.fillRect(a - c / 2 - 2, i - 2, c + 4, 8);
    ctx.fillStyle = u;
    ctx.fillRect(a - c / 2, i, c * clamp(d, 0, 1), 4);
  };
  if (!placement) signals.draw(ctx, view, game, e, tr);
  for (const u of game.enemies) {
    if (Math.abs(u.z - player.z) > 30) continue;
    const pt = view.screen(
      u.x,
      u.z,
      u.boss ? 4.93 : u.kind === "captain" ? 3.21 : 2.28,
    );
    if (
      pt.visible &&
      pt.x > -20 &&
      pt.x < view.w + 20 &&
      pt.y > 0 &&
      pt.y < view.h
    ) {
      if (
        !u.boss &&
        !(u.barTime > 0) &&
        !(u.id === game.focusId && game.time < game.markTime)
      )
        continue;
      t(pt.x, pt.y, u.boss ? 78 : 31, u.hp / u.max, troops[u.kind].tint);
    }
  }
  for (const a of game.buildings)
    if (a.kind === "wall" && a.armor < fenceArmor(a.level)) {
      const edge = offset(a, a.r, bearing(a, player)),
        i = view.screen(edge.x, edge.z, 1.58);
      i.visible && t(i.x, i.y, 42, a.armor / fenceArmor(a.level), "#ffbd4a");
    }
  if (game.raid) {
    let a = game.home(),
      i = view.screen(a.x, a.z, 4.62);
    i.visible &&
      t(i.x, i.y, 85, game.raid.shield / game.maxBarrier(), "#6bfcff");
  }
  for (const a of [numbers, ripples, transfers])
    for (let i = a.length - 1; i >= 0; i--) {
      const c = a[i];
      if (((c.t -= e * (a === numbers ? 1.36 : 2.46)), c.t <= 0)) {
        a.splice(i, 1);
        continue;
      }
      const d = 1 - c.t,
        u = view.screen(c.x, c.z, c.y || 0.24);
      if (u.visible)
        if (((ctx.globalAlpha = Math.min(1, c.t * 2.6)), a === numbers)) {
          const v = clamp(
              u.x + (c.coin ? -45 : c.pickup ? 32 : 0),
              29,
              view.w - 29,
            ),
            k = u.y - 43 * d - (c.coin ? 21 : 0);
          ctx.font =
            "1000 " +
            Math.round(
              ((c.hit ? 13 : 16) + Math.sin(4 * d) * 3) *
                clamp(view.px / 32, 0.84, 1.22),
            ) +
            "px Arial";
          ctx.textAlign = "center";
          ctx.lineJoin = "round";
          ctx.lineWidth = 4;
          ctx.strokeStyle = "#27192e";
          ctx.strokeText(c.text, v, k);
          ctx.fillStyle = c.color;
          ctx.fillText(c.text, v, k);
        } else if (a === ripples) {
          const v = (1 - c.t ** 2) * c.r * view.px;
          ctx.globalAlpha *= 0.34 + 0.39 * c.t;
          ctx.lineWidth = 1 + 3 * c.t;
          ctx.beginPath();
          ctx.strokeStyle = c.c;
          ctx.ellipse(u.x, u.y, v, v * 0.656, 0, 0, 6.29);
          ctx.stroke();
        } else {
          const v = view.screen(c.to.x, c.to.z, 1.3);
          ctx.fillStyle = "#fff5a1";
          ctx.beginPath();
          ctx.arc(
            u.x * c.t + v.x * d,
            u.y * c.t + v.y * d - Math.sin(d * Math.PI) * 62,
            6,
            0,
            6.29,
          );
          ctx.fill();
        }
    }
  if (
    ((ctx.globalAlpha = 1),
    drawPickups(ctx, view, pickups, e),
    !placement && game.streak >= 3)
  ) {
    const a = view.screen(player.x, player.z, 2.39);
    bubble(
      a.x + Math.min(view.w * 0.178, 89),
      a.y - 9,
      "× " + game.streak,
      "#a4ffef",
      false,
    );
  }
  if (placement || !game.marker || (game.pull && game.marker.kind === "heap"))
    return;
  let s = game.marker,
    n = objective(game);
  if (
    n === "defend" ||
    n === "start" ||
    (game.combat && game.aim && n !== "boss")
  )
    return;
  const r = view.screen(
    s.x,
    s.z,
    ({
      crew: 3.87,
      cache: 3.21,
      collect: 2.62,
      radio: 7.1,
      launch: 8.8,
      boss: 5.92,
    }[n] || 1.6) + (s.y || 0),
  );
  if (
    !r.visible ||
    r.x < 26 ||
    r.x > view.w - 26 ||
    r.y < 143 ||
    r.y > view.h - 135 ||
    (byId("ms").firstChild &&
      r.y > byId("ms").getBoundingClientRect().top - 34 &&
      Math.abs(r.x - view.w / 2) < 122)
  )
    return;
  const o = {
    collect: tr("回收废料", "Salvage"),
    cache: tr("黑匣子", "Black box"),
    crew: tr("救出居民", "Rescue"),
    radio: tr("屋内制造", "Workshop"),
    boss: tr("夺取引擎", "Engine"),
    launch: tr("点火", "Launch"),
    pin: tr("目的地", "Target"),
  }[n];
  o && bubble(r.x, r.y - 10 + Math.sin(view.time * 4) * 3, o, "#ffe679", true);
}
function bubble(e, t, s, n, r) {
  ctx.save();
  ctx.font =
    "900 " +
    Math.round(clamp(view.px * 0.49, 13, 17)) +
    'px "PingFang SC",sans-serif';
  const o = ctx.measureText(s).width + 19;
  e = clamp(e, o / 2 + 7, view.w - o / 2 - 7);
  ctx.translate(e, t);
  ctx.fillStyle = "#251934ec";
  ctx.strokeStyle = n;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-o / 2, -15, o, 29, 9);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = n;
  r &&
    (ctx.beginPath(),
    ctx.moveTo(-7, 14),
    ctx.lineTo(7, 14),
    ctx.lineTo(0, 22),
    ctx.closePath(),
    ctx.fill());
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(s, 0, 0.5);
  ctx.restore();
}
function missionText() {
  const e = game.raid;
  if (game.inside) return tr("营地 · 制造装备", "Haven · Craft gear");
  if (e && distance(player, game.home()) > 14)
    return (
      tr("点此回防", "Recall now") +
      " <b>" +
      Math.round(distance(player, game.home())) +
      " m</b>"
    );
  const t =
    !game.home() || !game.buildings.some((s) => s.kind === "tower") ? 12 : 3;
  return e
    ? tr("守住营地", "Defend") +
        " <b>" +
        Math.max(
          0,
          e.total - e.left - game.enemies.filter((s) => s.wave).length,
        ) +
        " / " +
        e.total +
        "</b>"
    : {
        recycle: tr("打开背包拆解废品", "Recycle your scrap"),
        pin: tr("取消标记", "Clear route"),
        collect:
          tr("回收金属", "Salvage") +
          " <b>" +
          (game.metal + packValue(game.bag)) +
          " / " +
          t +
          "</b>",
        hut: tr("建营地，接应幸存者", "Build a rescue camp"),
        crew: tr("靠近求救舱救人", "Open the escape pod"),
        cache: tr("入水打捞黑匣子", "Salvage a black box"),
        tower: tr("建造防御炮塔", "Build a turret"),
        wall: tr("围住营地", "Build a ring fence"),
        start: tr("发出求救信号", "Send distress signal"),
        radio: tr("回营修复通讯器", "Fix the radio"),
        boss:
          tr("击败首领夺引擎", "Engines") +
          " <b>" +
          game.cleared.length +
          " / 2</b>",
        shuttle: tr("建返航飞船", "Build a ship"),
        launch: tr("点火，守住营地", "Launch ship"),
        free:
          tr("探索星球", "Explore") + " <b>" + game.cleared.length + " / 6</b>",
      }[objective(game)];
}
function inspectable() {
  return (
    game.buildings.find((b) => onFence(player, b, 1.45)) ||
    nearest(player, game.buildings, 3.84, (b) => b.kind !== "wall")
  );
}
function interaction() {
  if (game.inside) return ["work", tr("制造", "Craft")];
  if (game.driving) return ["ride", tr("下车", "Get out")];
  if (game.vehicle && distance(game.vehicle, player) < 3.81)
    return ["ride", tr("上车", "Drive")];
  if (
    nearest(player, game.buildings, 5.7, (n) => n.kind === "shuttle") &&
    !game.raid
  )
    return ["launch", tr("点火", "Launch")];
  if (
    nearest(player, game.buildings, 5.1, (n) => n.kind === "hut") &&
    !game.raid
  )
    return ["enter", tr("进屋", "Enter")];
  const s = inspectable();
  return s ? ["inspect", label(plans[s.kind])] : [];
}
function refreshHUD() {
  const e = climate(game),
    t = objective(game);
  if (!game.inside) radar(byId("scope"), game);
  const placeName = label(routeLabel(game, e.area));
  setText("sector", placeName);
  byId("xpbar").style.setProperty(
    "--xp",
    game.sandbox || game.level === 6
      ? "100%"
      : Math.min(100, (100 * game.xp) / xpCosts[game.level]) + "%",
  );
  const hudFree = !placement && !game.inside;
  const combo = byId("combo");
  combo.hidden = !hudFree || game.combo < 2;
  if (!combo.hidden) {
    setText("combo", game.combo + tr(" 连破", " CHAIN"));
    combo.style.setProperty(
      "--chain",
      ((game.comboUntil - game.time) / 3.35) * 100 + "%",
    );
  }
  const meter = byId("raid-meter");
  meter.hidden = !game.raid || !hudFree;
  if (!meter.hidden) {
    const raid = game.raid;
    const left = raid.left
      ? tr("下一批 ", "Next ") + Math.ceil(raid.next) + "s"
      : tr("最后一批", "Final push");
    const shield = Math.max(
      0,
      Math.ceil((100 * raid.shield) / game.maxBarrier()),
    );
    setText(
      "raid-meter",
      tr("营地 ", "Base ") +
        shield +
        "%   ·   " +
        Math.max(1, raid.stage) +
        "/" +
        raid.groups.length +
        "   ·   " +
        left,
    );
    meter.classList.toggle("primed", raid.rally === 6);
    meter.dataset.volley =
      raid.rally === 6
        ? tr("烽火齐射  T", "Volley  T")
        : tr("齐射  ", "Volley  ") + raid.rally + "/6";
    meter.style.setProperty("--armor", shield + "%");
  }
  const state = byId("field-state");
  const stateLine = player.vantage
    ? tr("高地  +32% 伤害", "Height  +32% DMG")
    : player.water > 0.3
      ? placeName +
        " · " +
        (game.time < player.tideUntil
          ? tr("踏浪加速", "Surf")
          : player.deep > 0.46
            ? tr("深水", "Deep")
            : tr("浅滩", "Shallows"))
      : player.wood != null
        ? placeName +
          " · " +
          (completed(game, player.wood)
            ? tr("已通行", "Open")
            : progress(game, player.wood) + "/3")
        : player.counter > 0
          ? tr("反击就绪", "Counter ready")
          : game.combat && !game.raid
            ? tr("敌袭  ·  ", "Ambush  ·  ") +
              game.enemies.filter((o) => o.roaming || distance(player, o) < 15)
                .length
            : game.mods.shield && !player.shieldWait
              ? tr("潮汐护盾", "Tidal shield")
              : game.home() && distance(player, game.home()) > 12
                ? placeName
                : "";
  state.hidden = !hudFree || !stateLine || !!game.raid;
  setText("field-state", stateLine);
  const earned = game.plans > 0 && !game.raid;
  byId("mod-alert").hidden = !(earned || game.shards) || !hudFree;
  byId("mod-alert").dataset.act = earned ? "fort" : "mods";
  setText(
    "mod-alert",
    earned
      ? tr("营地新图纸", "Fortify") + " ×" + game.plans + "  ›"
      : tr("黑匣子改装", "Mod ready") + " ×" + game.shards + "  ›",
  );
  byId("dash").classList.toggle("spent", player.charges === 0);
  for (const [index, cell] of [...byId("cells").children].entries()) {
    cell.style.setProperty(
      "--fill",
      100 *
        (index < player.charges
          ? 1
          : index === player.charges
            ? player.recharge
            : 0) +
        "%",
    );
  }
  byId("power-ring").style.setProperty("--charge", game.energy + "%");
  byId("blast").classList.toggle("overload", game.energy >= 100);
  byId("blast").querySelector(".caption").textContent =
    game.energy >= 100 ? tr("过载", "Nova") : tr("脉冲", "Pulse");
  setText("metal", formatCount(game.metal));
  setText("core", formatCount(game.cores));
  setText("coins", game.sandbox ? "∞" : formatCount(game.coins));
  setText("load", game.bag.length + "/" + capacity(game));
  byId("bag").classList.toggle(
    "hot",
    game.bag.length >= capacity(game) || t === "recycle",
  );
  byId("test-flag").hidden = !game.sandbox;
  setText("test-flag", tr("测试 · XP ∞", "Test · XP ∞"));
  const actionSkill = byId("skill"),
    skill = weapons[game.weapon].skill;
  actionSkill.hidden = !game.combat && !game.aim;
  actionSkill.classList.toggle("ready", !player.skillCD && !!game.aim);
  actionSkill.classList.toggle("wait", player.skillCD > 0);
  actionSkill.querySelector(".caption").textContent = player.skillCD
    ? Math.ceil(player.skillCD) + "s"
    : tr(...skill);
  const armory = byId("armory");
  if (armory.dataset.id !== game.weapon) {
    actionSkill.querySelector("svg").outerHTML = icon(game.weapon);
    actionSkill.title = tr(...skill) + " · " + tr(...skill.slice(2));
    armory.dataset.id = game.weapon;
    armory.querySelector("svg").outerHTML = icon(game.weapon);
    armory.title = label(weapons[game.weapon]);
    armory.querySelector("span").textContent = tr(armory.title, "Gear");
  }
  setText("food", game.food);
  byId("food").parentNode.hidden = !game.food;
  byId("clock").querySelector("b").textContent =
    tr("第 " + e.day + " 天", "Day " + e.day) + "  " + e.time;
  for (const [c, d] of [...byId("suns").children].entries())
    d.classList.toggle("down", Math.sin(c ? e.b : e.a) <= 0);
  setText(
    "weather",
    game.inside
      ? tr("救援营地", "Haven")
      : (e.night ? tr("夜晚 · ", "Night · ") : "") +
          tr(
            ...{
              rain: ["雨", "Rain"],
              snow: ["雪", "Snow"],
              clear: ["晴", "Clear"],
              ash: ["灰烬", "Ash"],
            }[e.weather],
          ),
  );
  setText("lvl", "Lv." + game.level);
  const s = document.querySelector(".hp");
  s.firstChild.style.width = (player.hp / game.maxHP()) * 100 + "%";
  s.lastChild.textContent = Math.ceil(player.hp) + "/" + game.maxHP();
  const n =
    icon(game.raid ? "go" : "star") +
    "<span>" +
    missionText() +
    "</span><strong>›</strong>" +
    keycap("Q");
  n !== D0 && ((byId("mission").innerHTML = n), (D0 = n));
  byId("mission").classList.toggle("danger", !!game.raid);
  byId("build").classList.toggle(
    "hot",
    ["hut", "tower", "wall", "shuttle"].includes(t),
  );
  byId("workers").querySelector("span").textContent =
    tr("小队", "Squad") + (game.jobs[1] ? " ×" + game.jobs[1] : "");
  if (game.home())
    setText("home-dist", Math.round(distance(player, game.home())) + "m");
  byId("return").hidden = !game.home() || distance(player, game.home()) < 8;
  byId("workers").classList.toggle(
    "hot",
    game.crew.length > 0 && !options.assigned && !game.raid && game.won > 0,
  );
  byId("intro").hidden = true;
  byId("intro").querySelector("span").textContent = matchMedia(
    "(pointer:coarse)",
  ).matches
    ? tr("拖动走近垃圾堆，自动吸取", "Drag near trash to collect it")
    : tr("点击垃圾堆，走近自动吸取", "Click a heap to collect scrap");
  byId("controls").hidden =
    !!placement || !!modal || !!game.inside || game.moved || game.combat;
  byId("actions").hidden = byId("left").hidden = !!placement || !!game.inside;
  byId("map").hidden = !!game.inside;
  byId("mission").hidden = !!placement;
  byId("cool").hidden = player.cool <= 0;
  setText("cool", Math.ceil(player.cool));
  let r = game.inside
    ? tr("休息时机器照常工作", "Machines run while you rest")
    : game.raid
      ? tr("自动攻击 · 脉冲可震开敌人", "Auto-attack · Burst to repel")
      : t === "recycle"
        ? tr("拆成金属和能量芯，腾出背包空间", "Recycle for scrap and cores")
        : t === "boss"
          ? tr("点任务追踪首领 · 可带护卫", "Track a boss · Bring escorts")
          : t === "start"
            ? tr("点上方任务开始防守", "Tap the quest to fight")
            : t === "shuttle" && !game.enough(plans.shuttle.cost)
              ? tr("还需收集材料 · 点任务查看", "Gather parts · Tap for costs")
              : ["hut", "wall", "tower"].includes(t)
                ? tr("点任务直接选址", "Tap the quest to place")
                : "";
  const guardian = nearest(player, game.enemies, 14, (u) => u.boss && u.zone);
  if (game.raid) r = "";
  else if (game.combat)
    r =
      game.energy >= 100
        ? tr("脉冲已过载 · 引爆清场", "Trigger your charged pulse")
        : tr(
            "点敌人放战技 · 冲刺闪避",
            "Tap enemy for skill · Dash through danger",
          );
  else if (t === "cache")
    r = tr("水莲加速 · 湖心有黑匣子", "Lake crystals unlock upgrades");
  else if (t === "start")
    r = tr(
      "击退三批部族战士，取得返航坐标",
      "Survive three attacks to trace home",
    );
  else if (!game.moved && t === "collect")
    r = tr(
      "点废品堆自动走近，吸取后拆解",
      "Tap a heap to collect, then recycle",
    );
  else if (game.shards) r = "";
  if (guardian && !game.raid) {
    const links = linkedGuards(game, guardian);
    r =
      tr(...captains[guardian.zone]) +
      "  " +
      Math.ceil((100 * guardian.hp) / guardian.max) +
      "%  ·  " +
      (links.length
        ? tr("击破紫线护卫", "Break links") + " ×" + links.length
        : tr("避开落点", "Dodge impacts"));
  }
  setText("hint", placement ? "" : r);
  const [o, a] = interaction(),
    i = [
      o,
      a,
      !!placement,
      !!game.inside,
      options.en,
      game.vehicle?.kind,
      game.driving,
    ].join("/");
  i !== O0 &&
    ((byId("ms").innerHTML =
      !placement && o && !game.inside ? action(o, a, "gold", "F") : ""),
    (byId("cabin").hidden = !game.inside),
    game.inside &&
      (byId("cabin").innerHTML =
        action("rest", tr("休息 2h", "Rest 2h"), "sea", "R") +
        action("work", tr("制造", "Craft"), "gold", "F") +
        action("leave", tr("出门", "Leave"), "lime", "H")),
    (O0 = i));
  dirty = false;
}
let D0 = "",
  O0 = 0;
function updateArrow() {
  const e = game.marker,
    t = byId("arrow");
  if (!e || placement || modal || game.inside) {
    t.hidden = true;
    return;
  }
  const s = view.screen(e.x, e.z, 1),
    n = bearing(player, e) - player.heading,
    r = !s.visible || distance(player, e) > 27,
    o = r ? Math.sin(n) * view.w * 4 : s.x - view.w / 2,
    a = r ? Math.cos(n) * view.w * 4 : s.y - view.h / 2;
  let i = view.h / 2 - (a < 0 ? 177 : 144);
  if (a > 0 && byId("ms").firstChild) {
    const d = byId("ms").getBoundingClientRect(),
      u = d.top - view.h / 2 - 47;
    Math.abs((u * o) / a) < d.width / 2 + 43 && (i = Math.min(i, u));
  }
  const c = Math.min(
    1,
    (view.w / 2 - 34) / Math.abs(o),
    Math.max(37, i) / Math.abs(a),
  );
  t.hidden = c >= 1;
  c < 1 &&
    ((t.style.left = view.w / 2 + o * c + "px"),
    (t.style.top = view.h / 2 + a * c + "px"),
    (t.firstChild.style.rotate = Math.atan2(o, -a) + "rad"),
    (t.lastChild.textContent = Math.round(distance(e, player)) + " m"));
}
function stopInput() {
  keys.clear();
  pointer = null;
  game.dest = null;
  game.inside && (game.inside.dest = null);
  byId("stick").hidden = true;
}
function pauseAudio() {
  sound.paused = !!(modal || placement);
  sound.mix();
}
function closePanel() {
  modal = "";
  byId("veil").hidden = true;
  stopInput();
  dirty = true;
  pauseAudio();
}
function price(e, cost = true) {
  return (
    '<span class="price">' +
    e
      .map((t, s) =>
        t
          ? icon(["metal", "core", "coins"][s]) +
            '<span class="' +
            (cost &&
            [game.metal, game.cores, game.sandbox ? Infinity : game.coins][s] <
              t
              ? "lack"
              : "") +
            '">' +
            t +
            "</span>"
          : "",
      )
      .join("") +
    "</span>"
  );
}
function stash() {
  return (
    '<div class="row stash">' +
    price(
      [game.metal, game.cores, game.sandbox ? "∞" : game.coins].map(
        (e) => e || "0",
      ),
    ) +
    "</div>"
  );
}
function thumbnail(e) {
  return thumbnails[e] ?? (thumbnails[e] = view.icon(e));
}
function panel(e, t, s) {
  const body = byId("panelBody");
  const lastPosition =
    modal === e && ["workers", "bag", "gear"].includes(e) ? body.scrollTop : 0;
  modal = e;
  byId("veil").dataset.panel = e;
  stopInput();
  pauseAudio();
  numbers.length = 0;
  ctx.clearRect(0, 0, view.w, view.h);
  byId("title").textContent = t;
  byId("veil").hidden = false;
  body.innerHTML = s;
  body.scrollTop = lastPosition;
  byId("notice").hidden = true;
  dirty = true;
}
function showBuild() {
  let e = Object.entries(plans)
    .map(([t, s], n) => {
      let r =
        (!game.home() && n > 0) ||
        (t === "shuttle" && (!game.gear.radio || game.cleared.length < 2));
      return `<button data-act="pick-${t}" class="card ${r ? "locked" : game.enough(s.cost) ? "ready" : ""} ${objective(game) === t ? "recommended" : ""}" title="${tr(s.desc, s.tip)}">${keycap(n + 1)}<img src="${thumbnail(t)}" alt="">${label(s)}${price(s.cost)}</button>`;
    })
    .join("");
  panel(
    "build",
    tr("自由建造", "Build"),
    stash() +
      '<div id="cards">' +
      e +
      "</div><small>" +
      (game.home()
        ? tr(
            "点建筑可移动、升级或回收",
            "Tap a building to move, upgrade or salvage",
          )
        : tr(
            "先盖一座营地，解锁其他建筑",
            "Start with a haven to unlock the other plans",
          )) +
      "</small>",
  );
}
function showWorkshop() {
  if (!game.inside) return;
  let e = Object.entries(recipes)
    .map(([t, s], n) => {
      const r = game.gear[t];
      return `<button data-act="make-${t}" class="craft ${r ? "done" : ""}"><img src="${thumbnail(s.kind)}" alt=""><span>${label(s)}<small>${tr(s.desc, s.tip)}</small></span><div>${r ? icon("check") : price(s.cost)}</div>${keycap(n + 1)}</button>`;
    })
    .join("");
  panel(
    "work",
    tr("营地工作台", "Workbench"),
    stash() +
      e +
      "<small>" +
      tr(
        "点配方制造 · 装备自动穿戴",
        "Tap to craft · Gear equips automatically",
      ) +
      "</small>",
  );
}
function craft(e) {
  if (!(!game.inside || !recipes[e])) {
    if (game.gear[e]) return notice(tr("已经制成", "Already crafted"));
    if (!game.craft(e))
      return notice(
        tr(
          "材料不足 · 清垃圾堆、击败敌人能赚金币",
          "Need parts? Clear heaps and hunt for coins.",
        ),
      );
    closePanel();
    save();
    banner(label(recipes[e]) + tr(" · 完成", " · Ready"));
    vehicleTypes[recipes[e].kind] &&
      notice(
        tr("车停在屋外，靠近可上车", "Walk up to your vehicle outside"),
        2.7,
      );
    e === "radio" &&
      notice(
        tr(
          "收到地球坐标 · 击败任意两位首领取引擎",
          "Earth located · Beat two bosses for engines",
        ),
        2.7,
      );
  }
}
function endPlacement() {
  placement = null;
  byId("plan").hidden = true;
  stopInput();
  dirty = true;
  pauseAudio();
}
function beginPlacement(e, t) {
  const s = plans[e];
  if (e !== "hut" && !game.home())
    return notice(tr("先搭建营地", "Build a haven first"));
  if (e === "shuttle" && (!game.gear.radio || game.cleared.length < 2))
    return notice(
      tr(
        "先造通讯器，再击败两位首领",
        "Craft a radio and defeat two bosses first",
      ),
    );
  if (!t && !game.enough(s.cost))
    return notice(tr(s.desc, s.tip) + " · " + tr("材料不足", "Short on parts"));
  if (t && t === game.home() && game.raid)
    return notice(tr("防守中不能搬家", "Cannot move during a raid"));
  if (t && game.launchPending === t.id)
    return notice(tr("发射中", "Launch in progress"));
  let n = t;
  if (!t && e === "wall") {
    const hut = nearest(player, game.buildings, 14, (b) => b.kind === "hut");
    n = hut || player;
  }
  if (
    !t &&
    e === "hut" &&
    !game.home() &&
    distance(player, { x: 1, z: 0 }) < 10
  ) {
    const centre = { x: 1, z: 0 };
    if (game.valid({ ...centre, r: s.r, kind: e })) n = centre;
  }
  if (!n) {
    const r =
        ["tower", "wall"].includes(e) && distance(player, game.home()) < 10
          ? game.home()
          : player,
      o = r === player ? s.r + 1.85 : s.r + r.r + (e === "wall" ? 1.75 : 0.54);
    for (let a = 0; a < 64; a++) {
      const i = offset(
        r,
        o + Math.floor(a / 16) * 0.79,
        player.heading +
          2.59 +
          (a % 2 ? -1 : 1) * Math.ceil((a % 16) * 0.5) * 0.397,
      );
      if (
        game.valid({
          ...i,
          r: s.r,
        })
      ) {
        n = i;
        break;
      }
    }
    n || (n = game.free(player, s.r, s.r + 1.52));
  }
  placement = {
    kind: e,
    r: t?.r ?? s.r,
    radius: s.radius,
    x: n.x,
    z: n.z,
    moving: t,
    rot: t?.rot ?? player.heading - 0.32,
    focus: {
      x: e === "wall" ? n.x : player.x,
      z: e === "wall" ? n.z : player.z,
      heading: player.heading,
    },
  };
  closePanel();
  byId("plan").hidden = false;
  byId("notice").hidden = byId("zone").hidden = true;
  byId("plan").innerHTML =
    `<small>${tr(s.desc, s.tip)}</small><div class="slab"><span id="placement"></span>${t ? "" : price(s.cost)}</div><div class="row">${roundButton("cancel", "Esc", "close", "red")}${roundButton("turn", "R", "rotate")}${action("confirm", icon("check") + tr("放置", "Place"), "lime", "Enter")}</div>`;
  validatePlacement();
}
function validatePlacement() {
  placement.ok = game.valid(placement);
  const e = placement.ok
    ? tr("拖动选址", "Drag to place")
    : game.steep(placement)
      ? tr("坡面太陡，移到平地", "Find level ground")
      : tr("这里放不下", "Blocked");
  setText(
    "placement",
    e +
      (placement.kind === "wall"
        ? " · " + tr("半径 ", "Radius ") + placement.r + " m"
        : ""),
  );
  byId("placement").style.color = placement.ok ? "#d3ffa8" : "#ff9674";
}
function showBuilding(e) {
  if (!e) return;
  selected = e;
  const t = plans[e.kind],
    n =
      e.level === 3
        ? ""
        : action(
            "up",
            (e.kind === "wall"
              ? tr("扩建至 ", "Expand to ") + fenceRadius(e.level + 1) + " m"
              : tr("升级", "Upgrade")) + price(upgradeCost(e)),
            "lime",
            "U",
          ),
    r =
      e.kind === "hut" && !game.raid
        ? action("go-in", tr("进入营地", "Go inside"), "gold")
        : e.kind === "shuttle" && !game.raid
          ? action("go-launch", tr("准备点火", "Ignition"), "gold")
          : "",
    o =
      e.kind === "relay" && !game.raid
        ? action(
            "raid",
            icon("crew") +
              tr("呼叫住客 · 防守第", "Signal · Wave ") +
              (game.won + 1) +
              tr(" 波", ""),
            "red",
          )
        : "",
    a =
      e.kind !== "hut" ||
      game.buildings.filter((i) => i.kind === "hut").length > 1
        ? action("sell", tr("回收", "Refund"), "red")
        : "";
  panel(
    "detail",
    label(t) + "  Lv." + e.level,
    `<img width="113" src="${thumbnail(e.kind)}"><br>${tr(t.desc, t.tip)}
 <p>${tr(
   ...{
     hut: [
       "升级增加 36 点护盾和 1 个齐射目标，提升治疗速度",
       "Upgrade for 36 shield, 1 extra volley target and faster healing",
     ],
     mill: ["升级加快拆解", "Salvage faster"],
     tower: [
       "升级提升射速与火力。营地 14 米内可协同齐射",
       "Upgrade firepower. Join volleys within 14 m of camp",
     ],
     farm: ["升级加快生长", "Grow food faster"],
     wall: [
       "半径 " +
         e.r +
         " m · 耐久 " +
         Math.ceil(e.armor) +
         " / " +
         fenceArmor(e.level),
       "Radius " +
         e.r +
         " m · Armor " +
         Math.ceil(e.armor) +
         " / " +
         fenceArmor(e.level),
     ],
     relay: ["每波获胜增加 3 位居民", "Win to gain 3 crew"],
     forge: ["库存至少 16 金属时开工", "Runs with 16+ scrap"],
     mint: ["库存至少 16 金属时开工", "Runs with 16+ scrap"],
     shuttle: ["击退最后一波后起飞", "Survive the final wave to fly home"],
   }[e.kind],
 )}</p>
 <div class="row">${r}${["relay", "shuttle"].includes(e.kind) ? "" : n}${o}</div><div class="row">${action("move", tr("移动", "Move"), "sea", "G")}${a}</div>`,
  );
}
function showLog() {
  const rows = [
    [tr("解放区域", "Zones"), game.cleared.length + " / 6"],
    [tr("救援人数", "Crew"), game.crew.length],
    [
      tr("找回黑匣子", "Black boxes"),
      game.caches.filter((c) => c.taken).length + " / " + game.caches.length,
    ],
    [tr("营地守卫成功", "Defenses"), game.won],
    [tr("击破敌军", "Eliminations"), game.kills],
    [tr("最佳连破", "Best chain"), game.record],
    [tr("紧急撤离", "Recoveries"), game.downs],
    [
      tr("行动时间", "Elapsed"),
      Math.floor(game.time / 60) + "m " + Math.floor(game.time % 60) + "s",
    ],
  ];
  panel(
    "log",
    game.returned
      ? tr("返航成功", "Welcome home")
      : tr("远征记录", "Field log"),
    '<img class="log-ship" src="' +
      thumbnail(game.returned ? "rocket" : "lander") +
      '">' +
      "<p>" +
      (game.returned
        ? tr(
            "全员安全返航。可以继续探索废星，解放余下的区域。",
            "Crew safely home. You can return to finish exploring.",
          )
        : tr(
            "回收两枚引擎，建造飞船，护送幸存者返航。",
            "Collect two engines and launch the rescue ship.",
          )) +
      "</p>" +
      '<div class="log-stats">' +
      rows
        .map(
          ([text, n]) =>
            "<div><small>" + text + "</small><strong>" + n + "</strong></div>",
        )
        .join("") +
      "</div>" +
      '<div class="row">' +
      action("map", tr("查看地图", "Map"), "sea") +
      action("exit", tr("继续探索", "Explore")) +
      "</div>",
  );
}
function showPause() {
  const e = (t, s, n) =>
    `<div class="prefs">${tr(s, n)}<button role="switch" aria-label="${tr(s, n)}" aria-checked="${options[t]}" class="switch ${options[t] ? "" : "off"}" data-act="toggle-${t}">${options[t] ? tr("开", "ON") : tr("关", "OFF")}</button></div>`;
  panel(
    "pause",
    tr("中场休息", "Paused"),
    e("music", "配乐", "Music") +
      e("sound", "音效", "Sound") +
      e("shake", "镜头震动", "Camera shake") +
      `<div class="prefs">${tr("测试 · 无限金币和经验", "Test · Unlimited coins & XP")}<button role="switch" aria-label="${tr("无限金币和经验", "Unlimited coins and XP")}" aria-checked="${game.sandbox}" class="switch ${game.sandbox ? "" : "off"}" data-act="sandbox">${game.sandbox ? tr("开", "ON") : tr("关", "OFF")}</button></div>` +
      `<div class="prefs">语言 / Language${action("language", tr("中文", "English"), "sea")}</div>
 <div class="row">${action("log", tr("远征记录", "Field log"), "lime")}${action("replay", tr("重看序章", "Replay intro"), "sea")}</div>
 <div class="row">${action("reset", tr("重新开始", "New game"), "red")}${action("close", tr("继续游戏", "Resume"), "lime")}</div>
 <small>${save() ? tr("进度已保存在这台设备上", "Saved on this device") : tr("此浏览器无法存档", "Storage unavailable")}</small>`,
  );
}
function showCrew() {
  if (!game.crew.length)
    return panel(
      "workers",
      tr("出战小队", "Field squad"),
      teamCards() +
        "<p>" +
        tr(
          "建起营地，靠近落地的求救舱，接应幸存者。",
          "Build a rescue camp and approach the escape pod.",
        ) +
        "</p>" +
        (game.sandbox && !game.inside
          ? action(
              "recruit",
              tr("测试 · 招募 3 名护卫", "Test · Recruit 3 escorts"),
              "lime",
            )
          : "") +
        testButtons(),
    );
  const e = [
    tr("带回附近的废品", "Bring scrap home"),
    tr("跟你出门战斗", "Follow and fight"),
    tr("5 金属换 1 芯 / 24 秒", "5 scrap → 1 core / 24s"),
  ];
  panel(
    "workers",
    tr("小队与分工", "Crew") + "　" + game.crew.length + "/" + crewLimit,
    teamCards() +
      `<small>${tr("用 ＋ 调入护卫，按 A、B、C 顺序编组", "Use + for escorts. Squads fill in A, B, C order.")}</small>` +
      roles
        .map(
          ([t, s], n) =>
            `<div class="job"><div class="role">${tr(t, s)}<small>${e[n]}</small></div><button class="round" data-act="minus-${n}">−</button><b>${game.jobs[n]}</b><button class="round lime" data-act="plus-${n}">+</button></div>`,
        )
        .join("") +
      testButtons() +
      (game.won && !game.raid
        ? '<div class="row">' +
          action("next", tr("召集下一波", "Call survivors"), "gold") +
          "</div>"
        : ""),
  );
}
function showMap(e = false) {
  const destinations = groves.filter((w) => completed(game, w.id));
  const target = nearest(
    player,
    waystones,
    Infinity,
    (w) => !(game.paths[w.wood] & (1 << (w.id % 3))),
  );
  const routes =
    (target
      ? '<div class="row">' +
        action(
          "seek-stone",
          tr("追踪路标", "Track cairn") + " · " + label(groves[target.wood]),
          "sea",
        ) +
        "</div>"
      : "") +
    (destinations.length
      ? '<div class="jump-links">' +
        destinations
          .map((w) => action("jump-" + w.id, label(w), "gold"))
          .join("") +
        "</div>"
      : "");
  game.inside ||
    (panel(
      "map",
      tr("双星系 · 垃圾星", "Binary system"),
      `
 <div class="row">${action("flip", e ? tr("回到正面", "Near side") : tr("查看背面", "Far side"), "sea")}</div>
 <canvas id="atlas" width="540" height="540"></canvas>
 <small>${label(routeLabel(game, climate(game).area))}　${tr("黄圈建造区 · 蓝点黑匣子 · 红圈首领", "Gold clearings · Blue caches · Red bosses")}</small>
 <small>${tr("集齐一条林道的 3 块路标，解锁该地传送。金点为林道，绿点为已开通。", "Find 3 cairns on a gold trail to unlock fast travel. Open trails turn green.")}</small>
 ${routes}
 <div class="row">${action("mods", tr("黑匣子改装", "Black box mods"), "violet", "R")}</div>
 ${game.vehicle && !game.driving ? '<div class="row">' + action("find-car", tr("找车", "Locate vehicle"), "sea") + "</div>" : ""}
 <div class="row">${action("unmark", tr("取消标记", "Clear pin"), "sea")}${game.home() ? action("return", icon("home") + tr("回家", "Recall"), "gold", "H") : ""}</div>`,
    ),
    (byId("atlas").dataset.flip = +e),
    drawAtlas(byId("atlas"), view, game, e, (t) => {
      game.waypoint = t;
      closePanel();
    }));
}
function travelTo(point, heading, animate) {
  if (!point || transit.active || game.inside) return;
  closePanel();
  stopInput();
  if (game.driving) game.ride();
  const dest = { x: point.x, z: point.z };
  const arrive = () => {
    Object.assign(player, dest, {
      vx: 0,
      vz: 0,
      heading,
      boost: 0,
      water: 0,
      lake: null,
      wood: null,
      windUntil: 0,
      tideUntil: 0,
      trail: 1,
      deep: 0,
      hand: emptyHands(),
      rot: heading - 0.26,
    });
    for (const u of game.pulls) delete u.pull;
    game.pulls.length = 0;
    game.pull = null;
    game.aim = game.dest = game.waypoint = null;
    game.focusId = 0;
    game.shots = game.shots.filter((s) => !s.bad || distance(s, dest) > 1);
    view.ready = false;
    view.pilot.facing = view.pilot.gaze = player.rot;
    view.pilot.aim = view.pilot.speed = 0;
  };
  if (
    !animate ||
    matchMedia("(prefers-reduced-motion: reduce)").matches ||
    distance(player, dest) < 1
  ) {
    arrive();
    view.emit(player, 0x78fdda, 28);
    sound.play("vac");
    return;
  }
  numbers.length =
    pickups.length =
    signals.bits.length =
    impacts.effects.length =
    transfers.length =
    ripples.length =
      0;
  interfaceRoot.hidden = true;
  transit.start(dest, heading, arrive, () => {
    interfaceRoot.hidden = false;
    stopInput();
    dirty = true;
    lastFrame = performance.now();
    save();
  });
}
function recall(animate = false) {
  const base = game.home();
  if (base) travelTo(game.gate(), base.rot + 0.32, animate);
}
function showFort() {
  panel(
    "fort",
    tr("守城奖赏 · 加固营地", "Defense reward"),
    "<p>" +
      tr(
        "每次胜利可选一项永久加固，最多获得六张图纸。",
        "Earn a permanent improvement for each of your first six defenses.",
      ) +
      "</p>" +
      Object.entries(upgrades)
        .map(
          ([id, [cn, en, desc, tip, model]]) =>
            '<button class="craft fort-card" data-act="fort-' +
            id +
            '" ' +
            (game.fort[id] >= 2 ? "disabled" : "") +
            '><img src="' +
            thumbnail(model) +
            '"><span>' +
            tr(cn, en) +
            "　" +
            game.fort[id] +
            "/2<small>" +
            tr(desc, tip) +
            "</small></span></button>",
        )
        .join(""),
  );
}
function briefRaid() {
  const squad = ["lancer", "bulwark", "mortar", "welder"];
  const desc = [
    tr("横向闪过冲锋", "Dodge across the charge lane"),
    tr("绕到背后，或用脉冲破防", "Flank it or use a pulse"),
    tr("避开落石，先攻后排", "Leave the circle and hunt it down"),
    tr("点选施放战技，打断治疗", "Focus it to stop healing"),
  ];
  panel(
    "brief",
    tr("营地保卫战", "Hold the beacon"),
    '<p class="briefing">' +
      tr(
        "信标的光惊动了山谷部族。守住营地，给飞船争取定位时间。点按护盾条或按 T 齐射，优先打击投石车。每击退 6 人再充满一次。",
        "Keep the beacon alive through three attacks to trace a way home. Tap the shield or press T for a volley. Repel six to recharge.",
      ) +
      "</p>" +
      '<div class="intel">' +
      squad
        .map(
          (id, i) =>
            '<div><img src="' +
            thumbnail(id) +
            '"><strong>' +
            label(troops[id]) +
            "</strong><small>" +
            desc[i] +
            "</small></div>",
        )
        .join("") +
      "</div>" +
      '<div class="row">' +
      action("exit", tr("继续备战", "Prepare"), "sea") +
      action("signal", tr("发送信号", "Broadcast")) +
      "</div>",
  );
}
function showMods() {
  const pending = optionsFor(game);
  const purchased = Object.entries(game.mods)
    .map(([id, n]) => tr(...relics[id]) + " ×" + n)
    .join("　");
  panel(
    "mods",
    tr("黑匣子改装", "Black box mods"),
    "<p>" +
      tr(
        "每片湖的浮标能打捞一次。选一项永久改装，最多叠加四层。",
        "One buoy per lake. Pick a permanent upgrade. Each stacks four times.",
      ) +
      "</p>" +
      (game.shards
        ? '<div class="mod-list">' +
          pending
            .map((id) => {
              const mod = relics[id];
              return (
                '<button data-act="mod-' +
                id +
                '">' +
                icon(mod[4]) +
                "<div><strong>" +
                tr(...mod) +
                "</strong><small>" +
                tr(mod[2], mod[3]) +
                "</small></div><b>Lv." +
                ((game.mods[id] || 0) + 1) +
                "</b></button>"
              );
            })
            .join("") +
          "</div>"
        : '<div class="row">' +
          action("seek-cache", tr("追踪下一处浮标", "Track buoy"), "sea") +
          "</div>") +
      "<p>" +
      tr("已打捞 ", "Salvaged ") +
      game.caches.filter((o) => o.taken).length +
      " / " +
      game.caches.length +
      "</p><small>" +
      purchased +
      "</small>",
  );
}
function callRaid() {
  if (game.raid || !game.home() || !game.crew.length) return;
  const e = game.buildings.find((t) => t.kind === "relay");
  if (!e && game.won) return beginPlacement("relay");
  game.call(e || game.home(), !game.won) && (closePanel(), recall());
}
function enterHut(e = game.home(), t = false) {
  if (!e || game.raid)
    return notice(tr("守住营地再进去", "Finish the raid first"));
  if ((closePanel(), distance(player, e) > e.r + 2.45))
    if (e === game.home()) recall();
    else {
      game.dest = offset(e, e.r + 1.16, bearing(e, player));
      return;
    }
  game.enter(e) && t && showWorkshop();
}
function launch(e) {
  if ((closePanel(), e && distance(player, e) > 5.7)) {
    game.dest = offset(e, 4.09, bearing(e, player));
    return;
  }
  game.launch() && game.raid && recall();
}
function followQuest() {
  if (game.inside) return showWorkshop();
  let e = objective(game);
  if (e === "cache" && game.marker) {
    game.dest = { x: game.marker.x, z: game.marker.z };
    return;
  }
  if (e === "recycle") return showBag();
  if (e === "pin") game.waypoint = null;
  else if (e === "defend") recall(true);
  else if (e === "start") briefRaid();
  else if (["hut", "tower", "wall", "shuttle"].includes(e)) {
    if (!game.enough(plans[e].cost)) return showBuild();
    if (
      ["tower", "wall"].includes(e) &&
      game.home() &&
      distance(player, game.home()) > 8
    )
      recall();
    beginPlacement(e);
  } else
    e === "radio"
      ? enterHut(game.home(), true)
      : e === "launch"
        ? launch(game.marker)
        : e === "boss" && game.marker
          ? ((game.waypoint = {
              x: game.marker.x,
              z: game.marker.z,
              r: 1.28,
              boss: game.marker.zone,
            }),
            notice(
              tr(
                "按箭头追踪首领 · 靠近自动开火",
                "Follow the arrow · Auto-fire in range",
              ),
            ))
          : e === "free"
            ? showMap()
            : e === "collect"
              ? game.approach(game.marker)
              : game.marker &&
                (game.dest = {
                  x: game.marker.x,
                  z: game.marker.z,
                });
}
function dispatch(e) {
  if (
    e &&
    (sound.start(),
    sound.play("snap", -7),
    !(placement && !["turn", "cancel", "confirm"].includes(e)))
  ) {
    if (e.startsWith("mod-")) {
      if (game.install(e.slice(4))) {
        closePanel();
        save();
      }
      return;
    }
    if (e === "fort") return showFort();
    if (e.startsWith("fort-")) {
      if (game.upgradeFort(e.slice(5))) {
        closePanel();
        save();
        notice(
          tr("营地已加固 · ", "Camp upgraded · ") + tr(...upgrades[e.slice(5)]),
        );
      }
      return;
    }
    if (e === "volley") {
      if (game.raid && !game.volley())
        notice(
          game.raid.rally < 6
            ? tr("再击退 ", "Repel ") +
                (6 - game.raid.rally) +
                tr(" 人即可齐射", " more to rally")
            : tr("等待敌军进入射程", "Wait for attackers"),
          1,
        );
      return;
    }
    if (e === "mods") return showMods();
    if (e === "seek-stone") {
      const u = nearest(
        player,
        waystones,
        Infinity,
        (w) => !(game.paths[w.wood] & (1 << (w.id % 3))),
      );
      if (u) game.waypoint = { x: u.x, z: u.z };
      closePanel();
      return;
    }
    if (e.startsWith("jump-")) {
      const id = Number(e.slice(5));
      if (game.combat || game.raid)
        return notice(tr("脱离战斗后可传送", "Leave combat to travel"));
      if (completed(game, id)) {
        const site = waystones[id * 3 + 1];
        const point = game.blocked(site, 0.49)
          ? game.free(site, 0.49, 2)
          : site;
        travelTo(point, 0, true);
      }
      return;
    }
    if (e === "seek-cache") {
      const buoy = nearest(player, game.caches, Infinity, (o) => !o.taken);
      if (buoy) {
        game.waypoint = { x: buoy.x, z: buoy.z };
        closePanel();
      } else notice(tr("所有浮标已回收", "All boxes recovered"));
      return;
    }
    if (e === "signal") return callRaid();
    if (e.startsWith("team-")) return showGear(Number(e.slice(5)));
    if (e.startsWith("equip-")) {
      const id = e.slice(6);
      if (!game.equip(id, targetTeam))
        return notice(tr("金币不足", "Not enough coins"));
      save();
      if (targetTeam >= 0) showCrew();
      else {
        closePanel();
        notice(label(weapons[id]) + tr(" · 已装备", " equipped"), 1.25);
      }
      return;
    }
    if (e.startsWith("use-") || e === "recycle") {
      if (game.recycle(e === "recycle" ? null : e.slice(4))) {
        save();
        if (e === "recycle") closePanel();
        else showBag();
      }
      return;
    }
    if (e.startsWith("deploy-")) {
      if (game.inside) return notice(tr("出门后再调车", "Step outside first"));
      if (game.driving) return notice(tr("请先下车", "Get off first"));
      if (
        game.bag.length + game.pulls.length > baseCapacity(game) &&
        e !== "deploy-trike"
      )
        return notice(
          tr("先拆解三轮车里的额外物品", "Recycle the extra cargo first"),
        );
      const kind = e.slice(7);
      if (!game.deploy(kind))
        return notice(
          tr("金币不足或附近没有空位", "Need coins or a clear spot"),
        );
      closePanel();
      save();
      notice(
        label(vehicleTypes[kind]) + tr(" · 靠近上车", " · Approach to ride"),
      );
      return;
    }
    if (e.startsWith("make-")) return craft(e.slice(5));
    if (e.startsWith("pick-")) return beginPlacement(e.slice(5));
    if (e.startsWith("toggle-")) {
      const t = e.slice(7);
      options[t] = !options[t];
      writeStore("v5-opts", JSON.stringify(options));
      showPause();
      return;
    }
    if (e.startsWith("plus-") || e.startsWith("minus-")) {
      const t = +e.split("-")[1],
        s = e.startsWith("plus"),
        n = [0, 1, 2]
          .filter((r) => t !== r)
          .sort((r, o) =>
            s ? game.jobs[o] - game.jobs[r] : game.jobs[r] - game.jobs[o],
          )[0];
      game.assign(s ? n : t, s ? t : n);
      options.assigned = true;
      writeStore("v5-opts", JSON.stringify(options));
      showCrew();
      return;
    }
    switch (e) {
      case "bag":
        return showBag();
      case "garage":
        return showGarage();
      case "sandbox":
        game.sandbox = !game.sandbox;
        save();
        showPause();
        return;
      case "recruit":
        if (game.testSquad()) {
          save();
          closePanel();
          notice(tr("护卫已出战", "Escorts deployed"));
        }
        return;
      case "encounter":
        if (game.sandbox && game.encounter()) closePanel();
        else notice(tr("当前敌群已达上限", "Enemy limit reached"));
        return;
      case "expand":
      case "supply":
        if (!game[e]()) return notice(tr("金币不足", "Not enough coins"));
        save();
        showBag();
        if (e === "supply")
          notice(
            tr(
              "补给到达 · +40 金属 +3 能量芯",
              "Supplies · +40 scrap +3 cores",
            ),
            1.2,
          );
        return;
      case "flip":
        return showMap(
          !byId("atlas").dataset.flip || byId("atlas").dataset.flip === "0",
        );
      case "replay":
        playStory();
        break;
      case "work":
        showWorkshop();
        break;
      case "rest":
        game.rest();
        save();
        break;
      case "enter":
        enterHut(
          nearest(player, game.buildings, 5.12, (t) => t.kind === "hut"),
        );
        break;
      case "go-in":
        enterHut(selected);
        break;
      case "leave":
        game.leave();
        break;
      case "ride":
        if (modal) closePanel();
        game.ride();
        break;
      case "go-launch":
        launch(selected);
        break;
      case "launch":
        launch();
        break;
      case "log":
        showLog();
        break;
      case "skill":
        if (!game.skill() && !player.skillCD)
          notice(tr("靠近敌人再释放战技", "Move closer to use a skill"), 1);
        break;
      case "dash": {
        const held = (a, b) => +(keys.has("Key" + a) || keys.has("Arrow" + b));
        game.dash(
          pointer?.drag ? pointer.u : held("D", "Right") - held("A", "Left"),
          pointer?.drag ? pointer.w : held("S", "Down") - held("W", "Up"),
        );
        break;
      }
      case "blast":
        if (game.inside) return;
        game.pulse();
        game.moved = true;
        break;
      case "map":
        showMap();
        break;
      case "build":
        showBuild();
        break;
      case "pause":
        showPause();
        break;
      case "language":
        options.en = !options.en;
        writeStore("v5-opts", JSON.stringify(options));
        D0 = "";
        O0 = 0;
        renderHUD();
        showPause();
        break;
      case "reset":
        panel(
          "reset",
          tr("重开存档", "New game"),
          "<p>" +
            tr(
              "将清除本机当前星球的进度。",
              "Replace the current save on this device?",
            ) +
            '</p><div class="row">' +
            action("pause", tr("取消", "Back"), "sea") +
            action("erase", tr("清除重开", "Replace"), "red") +
            "</div>",
        );
        break;
      case "erase":
        if (!writeStore("v5", createGame().snapshot()))
          return notice(tr("存档写入失败", "Cannot write save"));
        erasing = true;
        location.reload();
        break;
      case "cancel":
        endPlacement();
        break;
      case "turn":
        placement.rot += Math.PI / 4;
        break;
      case "confirm":
        game.build(placement)
          ? (endPlacement(), save())
          : notice(tr("换块空地试试", "Find a clear spot"));
        break;
      case "move":
        beginPlacement(selected.kind, selected);
        break;
      case "sell":
        game.remove(selected) && closePanel();
        break;
      case "power":
        if (!game.upgrade(player))
          return notice(
            tr(
              "经验不足 · 拾荒或击败敌人",
              "Gain XP from salvaging and combat",
            ),
          );
        save();
        showGear();
        return;
      case "up":
        if (
          selected.kind === "wall" &&
          !canEnclose(
            {
              ...selected,
              r: fenceRadius(selected.level + 1),
              moving: selected,
            },
            game.buildings,
          )
        )
          return notice(
            tr(
              "扩建路径上有建筑，先移动建筑或围栏",
              "Move the building or fence to clear the new perimeter",
            ),
          );
        if (game.upgrade(selected)) {
          save();
          closePanel();
        } else notice(tr("材料还不够", "Need more parts"));
        break;
      case "find-car":
        closePanel();
        game.vehicle && distance(player, game.vehicle) > 3.81
          ? ((game.waypoint = {
              x: game.vehicle.x,
              z: game.vehicle.z,
              r: 1.7,
            }),
            notice(tr("已标记载具位置", "Vehicle marked on the map")))
          : game.driving || game.ride();
        break;
      case "inspect":
        showBuilding(inspectable());
        break;
      case "workers":
        showCrew();
        break;
      case "gear":
        showGear();
        break;
      case "return":
        recall(true);
        break;
      case "next":
      case "raid":
        callRaid();
        break;
      case "goal":
        followQuest();
        break;
      case "unmark":
        game.waypoint = null;
        closePanel();
        break;
      case "exit":
      case "close":
        closePanel();
        break;
    }
    dirty = true;
  }
}
function dragPlan(e) {
  const t = view.point(e.clientX, e.clientY),
    s = offset(t, pointer.len, pointer.bearing + placement.focus.heading);
  placement.rot += transport(placement, s);
  Object.assign(placement, s);
  validatePlacement();
}
function focusAt(e) {
  let target = null,
    best = Infinity;
  for (const unit of game.enemies) {
    if (unit.hp <= 0) continue;
    const q = view.screen(unit.x, unit.z, unit.boss ? 1.89 : 0.8);
    if (!q.visible) continue;
    const d = Math.hypot(e.clientX - q.x, e.clientY - q.y);
    if (d < best && d < Math.max(23, view.px * (unit.boss ? 1.98 : 1.07))) {
      best = d;
      target = unit;
    }
  }
  if (target) game.target(target);
  return !!target;
}
canvas.addEventListener("pointerdown", (e) => {
  if (modal || e.button > 0) return;
  if (pointer) {
    if (
      !placement &&
      !game.inside &&
      pointer.drag &&
      pointer.id !== e.pointerId
    )
      focusAt(e);
    return;
  }
  sound.start();
  canvas.setPointerCapture(e.pointerId);
  const t = e.clientX,
    s = e.clientY;
  if (
    ((pointer = {
      id: e.pointerId,
      x: t,
      y: s,
      u: 0,
      w: 0,
      drag: false,
      t: performance.now(),
    }),
    placement)
  ) {
    const n = view.point(t, s),
      r = distance(n, placement) < placement.r + 1.38;
    pointer.len = r ? distance(n, placement) : 0;
    pointer.bearing = bearing(n, placement) - placement.focus.heading;
    r || dragPlan(e);
  } else game.dest = null;
});
canvas.addEventListener("pointermove", (e) => {
  if (!pointer || pointer.id !== e.pointerId) return;
  if (placement) {
    dragPlan(e);
    return;
  }
  const t = e.clientX - pointer.x,
    s = e.clientY - pointer.y,
    n = Math.hypot(t, s);
  if (n < 6 && !pointer.drag) return;
  pointer.drag = true;
  const r = Math.max(n, 39);
  pointer.u = t / r;
  pointer.w = s / r;
  const o = byId("stick");
  o.hidden = false;
  o.style.left = pointer.x + "px";
  o.style.top = pointer.y + "px";
  o.firstChild.style.transform =
    "translate(" + pointer.u * 36 + "px," + pointer.w * 36 + "px)";
});
function pointerUp(e) {
  if (pointer?.id === e.pointerId) {
    if (!pointer.drag && !modal && !placement && e.type === "pointerup") {
      if (!game.inside && focusAt(e)) {
        pointer = null;
        return;
      }
      let t = performance.now();
      if (t - hi < 345 && (!byId("notice").hidden || !byId("zone").hidden)) {
        byId("notice").hidden = byId("zone").hidden = true;
        impacts.effects.length = 0;
        pointer = null;
        return;
      }
      hi = t;
      const s = view.point(e.clientX, e.clientY);
      if (game.inside) {
        pointer = null;
        for (const [r, o] of Object.entries(stations)) {
          const a = view.screen(
            o.x,
            o.z,
            r === "door" ? 0 : r === "desk" ? 1.96 : 1.39,
          );
          if (
            Math.hypot(e.clientX - a.x, e.clientY - a.y) <
            view.px * (r === "desk" ? 1.91 : 1.43)
          )
            return dispatch(
              r === "door" ? "leave" : r === "bed" ? "rest" : "work",
            );
        }
        game.inside.dest = {
          x: clamp(s.x, -3.92, 3.92),
          z: clamp(s.z, -2.17, 3.27),
        };
        return;
      }
      const tapped = (entity, h, r) => {
        const screen = view.screen(entity.x, entity.z, h);
        return (
          screen.visible &&
          Math.hypot(e.clientX - screen.x, e.clientY - screen.y) <
            Math.max(19, view.px * r)
        );
      };
      const box = game.caches.find((u) => !u.taken && tapped(u, 1, 1.36));
      if (box) {
        game.dest = { x: box.x, z: box.z };
        pointer = null;
        return;
      }
      if (
        game.marker &&
        ["heap", "fridge", "blackBox"].includes(game.marker.kind)
      ) {
        const r = game.marker,
          o = view.screen(
            r.x,
            r.z,
            r.kind === "heap" ? 2.62 : 3.87 + (r.y || 0),
          );
        if (
          o.visible &&
          Math.abs(o.x - e.clientX) < 55 &&
          Math.abs(o.y - e.clientY - 10) < 23
        )
          return ((pointer = null), followQuest());
      }
      if (game.vehicle && !game.driving && distance(game.vehicle, s) < 2.16) {
        if (((pointer = null), distance(game.vehicle, player) < 3.81))
          return dispatch("ride");
        game.dest = {
          x: game.vehicle.x,
          z: game.vehicle.z,
        };
        return;
      }
      const n = game.buildings.find((r) => {
        if (r.kind === "wall") {
          const edge = offset(r, r.r, bearing(r, s));
          const screen = view.screen(edge.x, edge.z, 0.55);
          return (
            screen.visible &&
            Math.hypot(screen.x - e.clientX, screen.y - e.clientY) <
              Math.max(16, view.px * 0.77)
          );
        }
        const o = view.screen(r.x, r.z, 1.23);
        return (
          o.visible &&
          Math.hypot(o.x - e.clientX, o.y - e.clientY) < (r.r + 0.35) * view.px
        );
      });
      if (n) showBuilding(n);
      else if (game.fridge && distance(game.fridge, s) < 3.19)
        game.dest = {
          x: game.fridge.x,
          z: game.fridge.z,
        };
      else {
        let r = nearest(
          s,
          game.nearPiles(s, 4),
          2.95,
          (o) => !o.empty && distance(s, o) < o.r + 0.78,
        );
        r ? game.approach(r) : (game.dest = s);
      }
    }
    pointer = null;
    byId("stick").hidden = true;
  }
}
for (const e of ["pointercancel", "pointerup", "lostpointercapture"])
  canvas.addEventListener(e, pointerUp);
// Touch browsers only synthesize a click for the first finger. Fire combat
// actions on press so the left thumb can keep steering with pointer capture.
const directActions = new Set(["skill", "dash", "blast", "volley"]);
interfaceRoot.addEventListener("pointerdown", (e) => {
  const id = e.target.closest("[data-act]")?.dataset.act;
  if (
    e.button === 0 &&
    directActions.has(id) &&
    !modal &&
    !placement &&
    !movie.active
  ) {
    e.preventDefault();
    dispatch(id);
  }
});
interfaceRoot.addEventListener("click", (e) => {
  if (e.target === byId("veil")) return closePanel();
  const t = e.target.closest("[data-act]");
  if (t && (!e.detail || !directActions.has(t.dataset.act)))
    dispatch(t.dataset.act);
});
window.addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
  const t = e.code;
  if (transit.active) {
    e.preventDefault();
    if (["Space", "Escape"].includes(t)) transit.finish();
    return;
  }
  if (
    (["Space", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(t) &&
      e.preventDefault(),
    sound.start(),
    movie.active)
  ) {
    t === "Enter" && e.preventDefault();
    t === "Escape" || t === "Space"
      ? movie.stop()
      : t === "Enter" && movie.next();
    return;
  }
  if (placement) {
    t === "Enter" && e.preventDefault();
    const n = {
      Escape: "cancel",
      KeyR: "turn",
      Enter: "confirm",
    }[t];
    if (n) return dispatch(n);
    keys.add(t);
    return;
  }
  if (modal) {
    if (
      t === "Escape" ||
      {
        KeyB: "build",
        KeyE: "gear",
        KeyV: "garage",
        KeyI: "bag",
        KeyM: "map",
        KeyC: "workers",
        KeyF: "detail",
      }[t] === modal
    )
      return closePanel();
    if (modal === "garage" && t === "KeyF" && game.vehicle && !game.inside)
      return dispatch(game.driving ? "ride" : "find-car");
    if (modal === "work" && /^Digit[1-6]$/.test(t))
      return craft(Object.keys(recipes)[+t[5] - 1]);
    if (modal === "work" && ["KeyB", "KeyF"].includes(t)) return closePanel();
    modal === "build" &&
      /^Digit[1-9]$/.test(t) &&
      dispatch("pick-" + Object.keys(plans)[+t[5] - 1]);
    modal === "gear" &&
      targetTeam < 0 &&
      t === "KeyU" &&
      game.level < 6 &&
      dispatch("power");
    modal === "map" && t === "KeyH" && dispatch("return");
    modal === "detail" &&
      (t === "KeyG" && dispatch("move"),
      t === "KeyU" &&
        !["relay", "shuttle"].includes(selected.kind) &&
        selected.level < 3 &&
        dispatch("up"));
    return;
  }
  if (game.inside) {
    const n = {
      KeyH: "leave",
      KeyR: "rest",
      KeyF: "work",
      KeyQ: "work",
      KeyB: "work",
      KeyE: "gear",
      KeyV: "garage",
      KeyI: "bag",
      Escape: "pause",
    }[t];
    if (n) return dispatch(n);
    keys.add(t);
    return;
  }
  const s = {
    KeyT: "volley",
    KeyJ: "skill",
    ShiftLeft: "dash",
    ShiftRight: "dash",
    KeyR: "mods",
    Space: "blast",
    KeyQ: "goal",
    KeyB: "build",
    KeyC: "workers",
    KeyM: "map",
    Escape: "pause",
    KeyE: "gear",
    KeyV: "garage",
    KeyI: "bag",
    KeyF: interaction()[0],
    KeyH: "return",
  }[t];
  if (s) return dispatch(s);
  keys.add(t);
});
window.addEventListener("keyup", (e) => keys.delete(e.code));
window.addEventListener("resize", resize);
window.addEventListener("blur", stopInput);
let erasing = false;
window.addEventListener("pagehide", () => {
  erasing || save();
});
document.addEventListener("visibilitychange", () => {
  document.hidden
    ? (stopInput(), erasing || save(), sound.ctx?.suspend())
    : ((lastFrame = performance.now()), sound.ctx?.resume());
});
renderHUD();
resize();
let lastFrame = performance.now(),
  lastSave = 0,
  lastHUD = 0;
// Keep the text and radar crisp while adapting just the 3D render target.
// Long windows avoid reallocating buffers for isolated frame spikes.
let slow = 0,
  fast = 0;
function frame(e) {
  const elapsed = clamp((e - lastFrame) / 1e3, 0, 0.45),
    realTime = Math.min(0.085, elapsed);
  const t =
    hitStop > 0 && !movie.active && !modal
      ? Math.max(realTime * 0.18, realTime - hitStop)
      : realTime;
  hitStop = Math.max(0, hitStop - realTime);
  if (((lastFrame = e), movie.active)) {
    document.hidden || movie.draw(elapsed);
    requestAnimationFrame(frame);
    return;
  }
  if (transit.active) {
    if (!document.hidden) transit.draw(elapsed);
    requestAnimationFrame(frame);
    return;
  }
  if (!modal && !placement && !document.hidden) {
    slow = elapsed > 0.038 ? slow + 1 : Math.max(0, slow - 1);
    fast = elapsed < 0.021 ? fast + 1 : 0;
    if (
      (slow >= 42 && view.resolution > 0.7) ||
      (fast >= 240 && view.resolution < 1)
    ) {
      view.resolution = clamp(
        view.resolution + (slow >= 42 ? -0.15 : 0.15),
        0.7,
        1,
      );
      view.resize();
      fast = slow = 0;
    }
  }
  const s = (o, a) => +(keys.has("Key" + o) || keys.has("Arrow" + a));
  let n = s("D", "Right") - s("A", "Left"),
    r = s("S", "Down") - s("W", "Up");
  if (placement) {
    if (pointer) {
      let o = view.screen(placement.x, placement.z);
      n = +(o.x > view.w - 44) - (o.x < 44);
      r = +(o.y > view.h - 85) - (o.y < 70);
    }
    if (n || r) {
      for (const o of [placement, placement.focus]) {
        const a = step(o, n * t * 7, r * t * 7, placement.focus.heading);
        o === placement
          ? (placement.rot += transport(o, a))
          : (o.heading += transport(o, a));
        Object.assign(o, a);
      }
      validatePlacement();
    }
  }
  if (!placement && !modal) {
    if (
      (game.tick(
        t,
        pointer?.drag ? pointer.u : n,
        pointer?.drag ? pointer.w : r,
      ),
      movie.active)
    ) {
      requestAnimationFrame(frame);
      return;
    }
    sound.battle !== game.combat && ((sound.battle = game.combat), sound.mix());
  }
  (dirty || e - lastHUD > 99) && (refreshHUD(), (lastHUD = e));
  (!modal || e - lastHUD < 1) &&
    (view.draw(game, modal ? 0 : t, placement),
    drawOverlay(modal ? 0 : t),
    updateArrow());
  e - lastSave > 4e3 &&
    !erasing &&
    !modal &&
    !placement &&
    (save(), (lastSave = e));
  requestAnimationFrame(frame);
}
game.tick(0);
if (!game.storySeen && matchMedia("(prefers-reduced-motion: reduce)").matches)
  game.storySeen = true;
(!game.storySeen || game.ending) && playStory(!!game.ending);
frame(lastFrame);
byId("loading").hidden = true;
