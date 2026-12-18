import {
  weapons,
  vehicleTypes,
  materials,
  capacity,
  packValue,
  families,
  xpCosts,
} from "./equipment.js";
import { attackPower } from "./combat.js";
import { bonuses } from "./buildings.js";
import { icon } from "./icons.js";

export function loadoutPanels(
  game,
  { panel, tr, label, thumbnail, action, price, stash },
) {
  const units = ["A", "B", "C"];
  const tabs = (current) =>
    '<nav class="kit-tabs">' +
    [
      ["gear", "武器", "Weapons"],
      ["bag", "背包", "Pack"],
      ["garage", "车库", "Garage"],
      ["workers", "小队", "Squad"],
    ]
      .map(
        ([name, zh, en]) =>
          '<button data-act="' +
          name +
          '" aria-pressed="' +
          (name === current) +
          '">' +
          tr(zh, en) +
          "</button>",
      )
      .join("") +
    "</nav>";
  const testButtons = () =>
    game.sandbox && !game.inside && !game.raid
      ? '<div class="row">' +
        action(
          "encounter",
          tr("测试 · 召来敌群", "Test · Spawn enemies"),
          "red",
        ) +
        "</div>"
      : "";
  const teamLabel = (index) => units[index] + tr(" 组", " Team");
  function teamCards() {
    return (
      tabs("workers") +
      '<div class="team-grid">' +
      game.teams
        .map((id, index) => {
          const count = Math.floor((game.jobs[1] + 2 - index) / 3);
          return (
            '<button class="squad-slot" style="--accent:' +
            weapons[id].color +
            '" data-act="team-' +
            index +
            '">' +
            "<strong>" +
            teamLabel(index) +
            " <b>×" +
            count +
            "</b></strong>" +
            icon(id) +
            label(weapons[id]) +
            "<small>" +
            tr("换装", "Change") +
            " ›</small></button>"
          );
        })
        .join("") +
      "</div>"
    );
  }
  function showGear(team = -1) {
    const level = game.level;
    const equipped = team < 0 ? game.weapon : game.teams[team];
    const info =
      team < 0
        ? '<div class="pilot-info">' +
          icon("hero") +
          "<div><strong>" +
          tr("阿岚", "Lan") +
          "　Lv." +
          level +
          "</strong>" +
          "<small>" +
          tr("生命 ", "HP ") +
          game.maxHP() +
          " · " +
          tr("吸距 ", "Reach ") +
          game.reach().toFixed(1) +
          " m</small>" +
          "<b>XP " +
          (game.sandbox ? "∞" : game.xp) +
          (!game.sandbox && level < 6 ? " / " + xpCosts[level] : "") +
          "</b></div>" +
          (level < 6
            ? action(
                "power",
                icon("upgrade") + tr("升级", "Level up"),
                "lime",
                "U",
              )
            : "<b>" + tr("已满级", "Max level") + "</b>") +
          "</div>"
        : '<div class="row">' +
          units
            .map((id, i) =>
              action("team-" + i, teamLabel(i), i === team ? "lime" : ""),
            )
            .join("") +
          "</div>";
    const cards = families
      .map((titles, type) => {
        const list = Object.entries(weapons).filter(
          ([, spec]) => spec.type === type,
        );
        return (
          '<div class="weapon-family"><h3>' +
          tr(...titles) +
          "</h3>" +
          list
            .map(([id, spec]) => {
              const selected = equipped === id,
                owned = game.unlocked.includes(id);
              const status = selected
                ? tr("已装备", "Equipped")
                : owned
                  ? tr("装备", "Equip")
                  : price([0, 0, spec.price]);
              return (
                '<button style="--accent:' +
                spec.color +
                '" class="weapon-card" aria-pressed="' +
                selected +
                '" data-act="equip-' +
                id +
                '">' +
                icon(id) +
                "<div><strong>" +
                label(spec) +
                "</strong><small>" +
                tr(spec.desc, spec.tip) +
                (team < 0
                  ? "</small><small>" +
                    tr(...spec.skill) +
                    " · " +
                    tr(...spec.skill.slice(2))
                  : "") +
                "</small>" +
                "<span>" +
                tr("伤害 ", "DMG ") +
                attackPower(game, id, team >= 0) +
                " · " +
                spec.range +
                " m</span></div><b>" +
                status +
                "</b></button>"
              );
            })
            .join("") +
          "</div>"
        );
      })
      .join("");
    panel(
      "gear",
      team < 0
        ? tr("装备库", "Armory")
        : teamLabel(team) + tr(" · 武器配置", " · Loadout"),
      tabs(team < 0 ? "gear" : "workers") +
        info +
        '<div class="armory">' +
        cards +
        "</div>" +
        "<small>" +
        tr(
          "射程内自动攻击 · 点击敌人或按 J 施放战技 · 冷却 5.4 秒",
          "Auto-fire · Tap an enemy or press J for a skill every 5.4s",
        ) +
        "</small>" +
        (team < 0 && game.cleared.length
          ? "<small>" +
            game.cleared.map((zone) => tr(...bonuses[zone])).join(" · ") +
            "</small>"
          : "") +
        (team < 0
          ? testButtons()
          : action("workers", tr("返回小队", "Back to squad"), "sea")),
    );
  }
  function showBag() {
    const limit = capacity(game),
      count = game.bag.length,
      full = count >= limit;
    const metal = packValue(game.bag),
      cores = game.bag.filter((id) => id === "cell").length;
    const contents = Object.entries(materials)
      .map(([id, [zh, en, value]]) => {
        const amount = game.bag.filter((kind) => kind === id).length;
        return (
          '<button class="pack-cell" data-act="use-' +
          id +
          '" ' +
          (amount ? "" : "disabled") +
          ">" +
          '<img src="' +
          thumbnail(id) +
          '" alt=""><strong>' +
          tr(zh, en) +
          "</strong>" +
          "<b>×" +
          amount +
          "</b><span>" +
          tr("拆解", "Use") +
          " +" +
          value * amount +
          icon("metal") +
          "</span></button>"
        );
      })
      .join("");
    panel(
      "bag",
      tr("拾荒背包", "Salvage pack"),
      tabs("bag") +
        '<div class="pack-info"><span>' +
        tr("容量", "Capacity") +
        " <b>" +
        count +
        " / " +
        limit +
        '</b></span><div><i style="width:' +
        (count * 100) / limit +
        '%"></i></div>' +
        (game.packLevel < 4
          ? action(
              "expand",
              tr("扩容", "Expand") +
                " +12" +
                price([0, 0, 25 * (game.packLevel + 1)]),
              "lime",
            )
          : "") +
        "</div>" +
        '<div class="pack-grid">' +
        contents +
        "</div><small>" +
        (full
          ? tr(
              "背包已满，拆解后继续吸取",
              "Pack full. Recycle to resume collecting.",
            )
          : tr(
              "点物品拆解，也可一键清空 · 废铁炮弹药 ",
              "Tap a stack to recycle · Scrap ammo ",
            ) +
            game.ammo.length +
            "/48") +
        '</small><div class="row">' +
        (count
          ? action(
              "recycle",
              tr("全部拆解", "Recycle all") + price([metal, cores], false),
              "gold",
            )
          : "") +
        action(
          "supply",
          tr("买补给", "Buy supplies") + price([0, 0, 40]),
          "sea",
        ) +
        "</div>" +
        "<small>" +
        tr(
          "补给含 40 金属、3 能量芯",
          "Supplies contain 40 scrap and 3 cores",
        ) +
        "</small>" +
        stash(),
    );
  }
  function showGarage() {
    const list = Object.entries(vehicleTypes)
      .map(([id, v]) => {
        const owned = game.gear[v.key],
          active = game.vehicle?.kind === id;
        const state =
          active && game.driving
            ? tr("驾驶中", "Driving")
            : owned
              ? tr("调车", "Deploy")
              : price([0, 0, v.price]);
        return (
          '<button class="garage-row" aria-pressed="' +
          active +
          '" data-act="deploy-' +
          id +
          '">' +
          '<img src="' +
          thumbnail(id) +
          '" alt=""><div><strong>' +
          label(v) +
          "</strong><small>" +
          tr(v.desc, v.tip) +
          "</small><span>" +
          v.speed.toFixed(1) +
          " m/s</span></div><b>" +
          state +
          "</b></button>"
        );
      })
      .join("");
    panel(
      "garage",
      tr("车库", "Garage"),
      tabs("garage") +
        list +
        stash() +
        "<small>" +
        tr(
          "可用金币购车，或在营地制造。调车会把上一辆送回车库。",
          "Buy here or craft at home. Deploying returns the previous vehicle to storage.",
        ) +
        "</small>" +
        (game.vehicle && !game.inside
          ? '<div class="row">' +
            (game.driving
              ? action("ride", tr("下车", "Get off"), "sea")
              : action(
                  "find-car",
                  tr("找车 / 上车", "Locate / ride"),
                  "gold",
                  "F",
                )) +
            "</div>"
          : ""),
    );
  }
  return { showGear, showBag, showGarage, teamCards, testButtons };
}
