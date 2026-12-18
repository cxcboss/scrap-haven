const icons = {
    dash: '<path fill="#a5fcef" d="m8 11 19 21L8 53h16l18-21-18-21Z"/><path fill="#f9fff5" d="m27 7 19 25-19 25h14l19-25L41 7Z"/><path stroke="#fff" d="M5 24h7M3 32h14M6 40h6"/>',
    metal:
      '<g transform="rotate(24 32 32)"><path fill="#627699" d="M10 18h44v34l-13 8H21l-11-8z"/><path fill="#c1d4e2" d="M21 6h22l12 12v23L43 52H21L9 41V18z"/><path fill="#fafce6" stroke="none" d="M12 20L23 9h18l10 9H34L13 35z"/><path fill="#43526c" d="M25 18h14l5 6v11l-5 6H25l-5-6V24z"/><path d="M22 33l7-7h8l6 7M21 52v6m22-6v6" fill="none"/></g>',
    core: '<path fill="#2474bb" d="M8 25L23 5h18l15 20-8 22-16 13-16-13z"/><path fill="#75fffa" d="M8 25L23 5h18l15 20-24 21z"/><path fill="#2abde6" stroke-width="2" d="M23 6l-3 17 12 23 12-23-3-17z"/><path fill="#e4ffff" stroke="none" d="M22 22l10-13 10 13-10 11z"/><path stroke="#f2ffff" d="M16 11l-3 6M9 6v10m-5-5h10"/>',
    food: '<path fill="#fff0d8" d="M18 37l-7 7C1 41-2 53 8 54c1 10 13 7 11-2l10-8z"/><ellipse transform="rotate(-41 36 28)" cx="36" cy="28" rx="26" ry="19" fill="#df492e"/><ellipse transform="rotate(-41 42 22)" cx="42" cy="22" rx="19" ry="15" fill="#ff9961"/><circle cx="43" cy="21" r="7" fill="#fff3ce"/>',
    coins:
      '<circle cx="32" cy="34" r="27" fill="#cc6c25"/><circle cx="32" cy="29" r="26" fill="#ffcc39"/><circle cx="32" cy="29" r="19" stroke="#e28328" fill="#ffae22"/><path fill="#fff4a1" stroke="none" d="m32 12 6 11 12 3-9 9 1 11-10-5-10 5 1-11-9-9 12-3z"/><path fill="none" stroke="#fff9cd" d="M10 23q6-15 22-16"/>',
    bag: '<path fill="none" stroke-width="6" d="M22 15Q21-3 33 5q11-5 10 12"/><rect fill="#cf5b2b" x="4" y="28" width="56" height="27" rx="6"/><rect fill="#f09238" x="10" y="12" width="44" height="48" rx="11"/><path fill="#ffc554" d="M10 26q-2-18 11-16h22q13-1 11 16l-22 7Z"/><rect fill="#7e4133" x="17" y="37" width="30" height="16" rx="4"/><rect fill="#fff0ae" x="26" y="25" width="12" height="12" rx="2"/><path stroke="#ffdb7a" d="M24 43h16"/>',
    garage:
      '<g fill="#3d354f"><circle cx="15" cy="44" r="12"/><circle cx="50" cy="44" r="12"/></g><g fill="#dbedff"><circle cx="15" cy="44" r="6"/><circle cx="50" cy="44" r="6"/></g><path stroke-width="6" stroke="#ffbd42" d="M49 44 39 16l-8-3M15 44l14-16"/><path fill="#fa7740" d="m5 21 22 5q7-12 17-3L34 45H23z"/><path stroke="#ffe891" d="m13 24 8 2m9 4 7-5"/><path fill="#acfdf9" d="m40 17 7-8 9 12-12 6z"/>',
    armory:
      '<path fill="#fff9d3" d="m7 4 11 3 31 32-10 9L7 15Z"/><path fill="#84e9ef" d="M56 4 41 8 12 41l10 9 33-32Z"/><path fill="#ffb32e" d="m7 36 5-6 20 21-5 5-6-5-9 10-8-8 10-9zm25 14 19-19 6 6-7 7 10 9-7 7-10-9-6 5Z"/>',
    blade:
      '<path fill="#66fce3" d="m18 41 19-28L59 3l-8 22-26 23z"/><path fill="none" stroke="#fffbe4" d="m27 38 23-24"/><path fill="#ffaf35" d="m6 35 6-7 24 23-8 6-6-7-12 11-7-7 11-12z"/>',
    maul: '<g transform="rotate(37 32 32)"><rect x="26" y="21" width="12" height="42" rx="3" fill="#a65436"/><path fill="#b3c6d8" d="M7 8h49v22H7z"/><path fill="#ff693a" d="M5 4h10v30H5zm44 0h10v30H49Z"/><path fill="#ffd247" d="m32 10 9 9-9 9-9-9z"/></g>',
    gun: '<g transform="rotate(-32 32 32)"><path fill="#775050" d="M12 29h13l-2 19-16-2Z"/><rect fill="#f39233" x="8" y="13" width="36" height="23" rx="6"/><path fill="#ffdd70" d="M10 14h25v9H10z"/><rect fill="#7a879e" x="38" y="15" width="17" height="19" rx="3"/><rect fill="#60fff4" x="51" y="11" width="8" height="27" rx="3"/><circle cx="25" cy="26" fill="#73e9ff" r="4"/></g>',
    buckshot:
      '<g transform="rotate(-34 32 32)"><path fill="#9c5136" d="M6 28h15l-2 17H2z"/><path fill="#cad4e3" d="M14 12h41v18H14z"/><path fill="#fa6241" d="M10 19h38v9H10z"/><path fill="#ffbd42" d="M6 23h22v11H6zm46-14h7v24h-7z"/></g>',
    arc: '<g transform="rotate(-37 32 32)"><path fill="#424266" d="M7 25h15l-2 19H5z"/><rect fill="#31beba" x="8" y="11" width="39" height="21" rx="5"/><path stroke-width="5" stroke="#c7fff7" d="M24 11v22m8-22v22m8-22v22"/><circle fill="#7afffc" cx="51" cy="21" r="8"/></g>',
    rail: '<g transform="rotate(-38 32 32)"><path fill="#4e4270" d="m3 18 55-5-1 13-34 2-4 15-8-2V29l-9 7z"/><rect x="9" y="13" width="22" height="18" rx="4" fill="#9958ea"/><path stroke="#ffe0ff" stroke-width="4" d="m20 21 38-2"/><rect x="17" y="5" width="17" height="7" rx="3" fill="#d5b5ff"/></g>',
    hammer:
      '<g transform="rotate(40 32 32)"><rect x="25" y="20" width="14" height="42" rx="4" fill="#b35a30"/><path stroke="#ffbb55" d="M30 29v16"/><path stroke="#6f302d" d="M26 46l11-3m-11 10l11-4"/><path fill="#8197b8" d="M7 9h35l9 4 8 12-15-4-5 6H7z"/><rect x="5" y="6" width="12" height="24" rx="3" fill="#d5eff4"/><path stroke="#fff6da" d="M21 13h18l9 3M9 11v10"/><rect x="25" y="6" width="14" height="23" rx="2" fill="#ffb52e"/><circle cx="32" cy="17" r="3" fill="#ffef9a"/></g>',
    pulse:
      '<path fill="#ddffff" d="M53 5Q9 2 5 23q-2 13 28 12-5-3-6-5 39-1 32-16l-7 5Q40 25 20 24q-7-6 33-19z"/><path fill="#97fafa" d="M49 31Q32 39 13 36q5 12 23 11l-10 4 2 9q16-1 17-14 10-8 4-15z"/><path fill="#fff39c" d="M8 5v10M3 10h10M55 40v11m-5-6h10"/>',
    map: '<path fill="#ffde90" d="M3 14l18-7 22 7 17-7v44l-17 7-22-7-18 7z"/><path fill="#a5d351" stroke-width="2" d="M8 28l12-9 24 10 11-8v26l-12 6-22-7-13 6z"/><path fill="none" stroke-width="2.5" stroke-dasharray="3 5" d="M9 45q15-23 22-7t18-3"/><path fill="#fa5c44" d="M39 34C10 4 55-9 53 13q0 9-14 21z"/><circle fill="#fff2c0" cx="40" cy="14" r="5"/>',
    pause:
      '<rect fill="#fff6cc" x="11" y="9" width="16" height="46" rx="5"/><rect fill="#fff6cc" x="37" y="9" width="16" height="46" rx="5"/>',
    crew: '<path fill="#98db4b" d="M25 18l-7-9 3-2 11 8 11-8 3 2-7 9q23 4 20 29Q57 57 32 57T5 47Q3 22 25 18z"/><circle cx="17" cy="9" r="6" fill="#ffc932"/><circle cx="48" cy="9" r="6" fill="#ffc932"/><circle cx="32" cy="32" r="14" fill="white"/><circle cx="33" cy="32" r="7" fill="#26334e"/><circle cx="36" cy="29" r="3" fill="white" stroke="none"/><path d="M28 50h8"/>',
    home: '<path fill="#ffe398" d="M10 27l22-18 22 18v29H10z"/><path fill="#ee5738" d="M2 28L32 3l30 25-7 9-23-20L9 37z"/><path fill="#a26c4b" d="M24 56V39a8 8 0 0116 0v17z"/>',
    star: '<path fill="#ffb42d" d="M32 2l10 18 20 3-15 15 4 21-19-10-19 10 4-21L2 23l20-3z"/><path fill="#fff493" stroke="none" d="M32 9v23l-15 20 4-16L9 26l16-3z"/>',
    upgrade: '<path fill="#fff5c6" d="M4 27L32 3l28 24H43v31H21V27z"/>',
    rotate:
      '<path fill="#fff3cd" d="M58 3v27H32l9-11Q21 9 15 31q-3 25 29 15l9 9Q11 72 4 35 4 6 32 3q9-1 18 8z"/>',
    close:
      '<path fill="#fff1cc" d="M7 17L17 7l15 15L47 7l10 10-15 15 15 15-10 10-15-15-15 15L7 47l15-15z"/>',
    check: '<path fill="#fffbe4" d="M2 32l11-11 12 12 26-26 11 11-37 39z"/>',
    go: '<path fill="#ffed7e" d="M3 53L32 5l29 48-29-12z"/>',
    finger:
      '<path fill="#fff5d6" d="M18 38V9a6 6 0 0112 0v16q6-5 10 0 9-1 10 4 9-1 9 8l-4 20H26L8 39q-6-14 10-1z"/>',
  },
  icon = (e) =>
    e === "hero"
      ? '<img class="portrait-art" src="./icon.svg" alt="">'
      : '<svg aria-hidden="true" viewBox="0 0 64 64" stroke="#262039" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">' +
        icons[e] +
        "</svg>";
export { icon };
