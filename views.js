/*
  Instrument drawings for the stage. Each function returns SVG markup.

  Every playable spot carries data-m (its MIDI note) and class "spot"; the spot
  with data-p="1" is the one that lights when the note comes from the computer
  keyboard, MIDI or the game. Drum pieces carry data-pad instead. The theremin's
  playing field carries data-field.
*/
window.Views = (() => {
  const isBlack = m => [1, 3, 6, 8, 10].includes(m % 12);
  const svg = (w, h, body, cls) =>
    `<svg class="inst ${cls}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" role="img">${body}</svg>`;
  const seen = new Set();
  const spot = (m, inner, extra = '') => {           // first spot for a note becomes its primary
    const p = seen.has(m) ? '' : ' data-p="1"';
    seen.add(m);
    return `<g class="spot" data-m="${m}"${p}${extra}>${inner}</g>`;
  };
  const begin = () => seen.clear();

  // ---------- Guitars: fretboard with every string/fret playable ----------
  function guitar(inst, acoustic) {
    begin();
    const W = 1200, H = 380, nut = 150, frets = acoustic ? 15 : 22;
    const end = acoustic ? 770 : 870, L = (end - nut) / (1 - 2 ** (-frets / 12));
    const fx = n => nut + L * (1 - 2 ** (-n / 12));
    const open = [64, 59, 55, 50, 45, 40];              // high E on top, like tablature
    const top = 128, gap = 24, y = i => top + 12 + i * gap, bottom = top + gap * 6;
    let b = `<defs>
      <linearGradient id="gbody" x1="0" y1="0" x2="1" y2="1">${acoustic
        ? '<stop offset="0" stop-color="#e7c48d"/><stop offset=".6" stop-color="#c9964f"/><stop offset="1" stop-color="#8a5a24"/>'
        : '<stop offset="0" stop-color="#e2453a"/><stop offset=".55" stop-color="#9d1d1d"/><stop offset="1" stop-color="#3a0b0d"/>'}</linearGradient>
      <linearGradient id="gneck" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a2c1a"/><stop offset=".5" stop-color="#2d1a10"/><stop offset="1" stop-color="#4a2c1a"/></linearGradient>
    </defs>`;
    // body
    b += acoustic
      ? `<path d="M715 190 C715 110 755 82 818 82 C868 82 884 108 906 108 C932 108 962 44 1062 44 C1152 44 1192 118 1192 190 C1192 262 1152 336 1062 336 C962 336 932 272 906 272 C884 272 868 298 818 298 C755 298 715 270 715 190Z" fill="url(#gbody)" stroke="#5a3712" stroke-width="5"/>
         <circle cx="858" cy="190" r="50" fill="#1a0f08" stroke="#5a3712" stroke-width="8"/><circle cx="858" cy="190" r="62" fill="none" stroke="#3b2410" stroke-width="3"/>
         <rect x="1048" y="150" width="34" height="80" rx="8" fill="#2b1810"/>`
      : `<path d="M820 120 C820 40 900 20 960 60 C1000 85 1030 70 1060 40 C1110 0 1190 60 1185 160 C1180 250 1190 330 1100 350 C1030 365 990 320 950 330 C880 350 820 300 820 260Z" fill="url(#gbody)" stroke="#1d0607" stroke-width="5"/>
         <rect x="930" y="150" width="34" height="80" rx="5" fill="#141214" stroke="#555" stroke-width="2"/><rect x="1010" y="150" width="34" height="80" rx="5" fill="#141214" stroke="#555" stroke-width="2"/>
         <rect x="1075" y="160" width="20" height="60" rx="3" fill="#bbb"/>
         <circle cx="1120" cy="285" r="13" fill="#d8b46c"/><circle cx="1150" cy="250" r="13" fill="#d8b46c"/><circle cx="1090" cy="315" r="13" fill="#d8b46c"/>`;
    // headstock and tuners
    b += `<path d="M30 110 L${nut} ${top} L${nut} ${bottom} L30 ${bottom + 30} Q10 190 30 110Z" fill="url(#gneck)" stroke="#1a0f08" stroke-width="3"/>`;
    for (let i = 0; i < 6; i++) b += `<circle cx="${45 + (i % 3) * 30}" cy="${i < 3 ? 104 : 286}" r="10" fill="#cfcfcf" stroke="#777"/>`;
    // neck, frets, inlays
    b += `<rect x="${nut}" y="${top}" width="${end - nut + 30}" height="${gap * 6}" fill="url(#gneck)"/>`;
    b += `<rect x="${nut - 6}" y="${top}" width="8" height="${gap * 6}" fill="#efe6d2"/>`;
    for (const n of [3, 5, 7, 9, 15, 17, 19, 21]) if (n <= frets) b += `<circle cx="${(fx(n - 1) + fx(n)) / 2}" cy="${top + gap * 3}" r="6" fill="#e9dfc8" opacity=".8"/>`;
    b += `<circle cx="${(fx(11) + fx(12)) / 2}" cy="${top + gap * 1.5}" r="6" fill="#e9dfc8" opacity=".8"/><circle cx="${(fx(11) + fx(12)) / 2}" cy="${top + gap * 4.5}" r="6" fill="#e9dfc8" opacity=".8"/>`;
    for (let n = 1; n <= frets; n++) b += `<rect x="${fx(n) - 1.5}" y="${top}" width="3" height="${gap * 6}" fill="#c9c4bb"/>`;
    // strings run to the bridge
    const bridge = acoustic ? 1062 : 1085;
    open.forEach((o, i) => { b += `<line class="str" x1="${nut}" y1="${y(i)}" x2="${bridge}" y2="${y(i)}" stroke="#e8e2d0" stroke-width="${1 + i * .45}"/>`; });
    // playable spots, lowest fret first so each note's primary is its easiest position
    for (let n = 0; n <= frets; n++) {
      for (let i = 5; i >= 0; i--) {
        const m = open[i] + n;
        if (m < inst.range[0] || m > inst.range[1]) continue;
        const x0 = n ? fx(n - 1) : nut - 40, x1 = n ? fx(n) : nut;
        b += spot(m, `<rect class="hit" x="${x0}" y="${y(i) - gap / 2}" width="${x1 - x0}" height="${gap}"/><circle class="dot" cx="${(x0 + x1) / 2}" cy="${y(i)}" r="9"/>`);
      }
    }
    return svg(W, H, b, 'guitar');
  }

  // ---------- Violin and cello: fingerboard, body, f-holes, a bow that moves with the wheel ----------
  function bowed(inst, cello) {
    begin();
    const W = 1200, H = 380, nut = 150, bridgeX = 900;
    const open = cello ? [57, 50, 43, 36] : [76, 69, 62, 55];
    const steps = cello ? 19 : 24, L = (bridgeX - nut) * 1.02;
    const px = n => nut + L * (1 - 2 ** (-n / 12));
    const cy = 190, sy = (i, x) => cy + (i - 1.5) * (14 + (x - nut) / (bridgeX - nut) * 10);
    const wood = cello ? ['#8a3b14', '#5c2208', '#2a0d03'] : ['#c66a24', '#8f3f10', '#3d1505'];
    let b = `<defs><radialGradient id="vb" cx=".5" cy=".45" r=".6"><stop offset="0" stop-color="${wood[0]}"/><stop offset=".7" stop-color="${wood[1]}"/><stop offset="1" stop-color="${wood[2]}"/></radialGradient></defs>`;
    // body: upper bout, waist, lower bout (the cello is deeper and stands on an endpin)
    if (cello) b += `<line x1="1100" y1="${cy}" x2="1195" y2="${cy}" stroke="#9aa3ad" stroke-width="6" stroke-linecap="round"/>`;
    b += `<g${cello ? ` transform="translate(0 ${cy}) scale(1 1.22) translate(0 ${-cy})"` : ''}><path d="M560 110 C600 40 700 50 720 95 C735 125 760 125 775 95 C800 30 1000 20 1060 80 C1120 140 1120 240 1060 300 C1000 360 800 350 775 285 C760 255 735 255 720 285 C700 330 600 340 560 270 C535 230 535 150 560 110Z" fill="url(#vb)" stroke="#1d0a03" stroke-width="5"/>`;
    b += `<path d="M560 110 C600 40 700 50 720 95 C735 125 760 125 775 95 C800 30 1000 20 1060 80 C1120 140 1120 240 1060 300 C1000 360 800 350 775 285 C760 255 735 255 720 285 C700 330 600 340 560 270 C535 230 535 150 560 110Z" fill="none" stroke="#f0c070" stroke-width="2" opacity=".35" transform="translate(6 0) scale(.99)"/></g>`;
    for (const s of [-1, 1]) b += `<path d="M${850} ${cy + s * 62} c20 ${-s * 10} 40 ${-s * 10} 60 0 M${862} ${cy + s * 62} l0 ${-s * 0}" stroke="#120502" stroke-width="7" fill="none" stroke-linecap="round"/>`;
    // scroll, pegbox and fingerboard
    b += `<circle cx="60" cy="${cy}" r="34" fill="${wood[1]}" stroke="#1d0a03" stroke-width="4"/><circle cx="60" cy="${cy}" r="16" fill="none" stroke="#1d0a03" stroke-width="4"/>`;
    b += `<rect x="85" y="${cy - 18}" width="70" height="36" rx="6" fill="${wood[1]}" stroke="#1d0a03" stroke-width="3"/>`;
    for (let i = 0; i < 4; i++) b += `<rect x="${95 + i * 15}" y="${i % 2 ? cy + 16 : cy - 34}" width="9" height="18" rx="3" fill="#1a0c06"/>`;
    b += `<path d="M${nut} ${cy - 26} L790 ${cy - 40} L790 ${cy + 40} L${nut} ${cy + 26}Z" fill="#1d1719" stroke="#3a3134" stroke-width="2"/>`;
    b += `<rect x="${bridgeX - 5}" y="${cy - 48}" width="10" height="96" rx="3" fill="#e8d2a6"/>`;
    b += `<path d="M1000 ${cy - 30} L1090 ${cy - 16} L1090 ${cy + 16} L1000 ${cy + 30}Z" fill="#141012"/>`;
    open.forEach((o, i) => { b += `<line class="str" x1="${nut}" y1="${sy(i, nut)}" x2="1010" y2="${sy(i, 1010)}" stroke="#ddd6c4" stroke-width="${1.2 + i * .5}"/>`; });
    for (let n = 0; n <= steps; n++) {
      for (let i = open.length - 1; i >= 0; i--) {
        const m = open[i] + n;
        if (m < inst.range[0] || m > inst.range[1]) continue;
        const x0 = n ? px(n - .5) : nut - 30, x1 = px(n + .5), xc = n ? px(n) : nut - 12;
        b += spot(m, `<rect class="hit" x="${x0}" y="${sy(i, xc) - 9}" width="${x1 - x0}" height="18"/><circle class="dot" cx="${xc}" cy="${sy(i, xc)}" r="7"/>`);
      }
    }
    // the bow crosses the strings between fingerboard and bridge; --bow moves it along its length
    b += `<g class="bow"><line x1="825" y1="-40" x2="845" y2="430" stroke="#3a1f10" stroke-width="7" stroke-linecap="round"/><line x1="815" y1="-40" x2="835" y2="430" stroke="#efe9dc" stroke-width="4" opacity=".9"/><rect x="826" y="380" width="22" height="34" rx="4" fill="#1a1012"/></g>`;
    return svg(W, H, b, 'bowed');
  }

  // ---------- Electric triangle: each part of the bar is a different pitch ----------
  function triangle(inst) {
    begin();
    const W = 1200, H = 380, A = [600, 40], B = [440, 330], C = [760, 330];
    const path = [[B[0] + 26, B[1] - 44], A, C, [B[0] + 40, B[1]]];   // open corner bottom-left, like a real triangle
    const segLen = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]);
    const total = path.slice(1).reduce((a, p, i) => a + segLen(path[i], p), 0);
    const at = d => {                                     // point at distance d along the bar
      for (let i = 1; i < path.length; i++) {
        const l = segLen(path[i - 1], path[i]);
        if (d <= l) return [path[i - 1][0] + (path[i][0] - path[i - 1][0]) * d / l, path[i - 1][1] + (path[i][1] - path[i - 1][1]) * d / l];
        d -= l;
      }
      return path[path.length - 1];
    };
    const [lo, hi] = inst.range, n = hi - lo + 1;
    let b = `<defs><linearGradient id="steel" gradientUnits="userSpaceOnUse" x1="440" y1="40" x2="760" y2="330"><stop offset="0" stop-color="#f4f6f8"/><stop offset=".5" stop-color="#9aa3ad"/><stop offset="1" stop-color="#e3e7ea"/></linearGradient></defs>`;
    b += `<line x1="600" y1="0" x2="600" y2="40" stroke="#c9b48a" stroke-width="3"/><rect x="575" y="0" width="50" height="10" rx="3" fill="#333"/>`;
    b += `<g class="tri">`;
    for (let k = 0; k < n; k++) {
      const p = at(total * k / n), q = at(total * (k + 1) / n);
      b += spot(lo + k, `<line class="hitline" x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}"/><line class="bar" x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}"/>`);
    }
    b += `</g><line x1="900" y1="120" x2="1010" y2="320" stroke="#c0c6cc" stroke-width="7" stroke-linecap="round"/><circle cx="900" cy="120" r="6" fill="#e3e7ea"/>`;
    b += `<text x="410" y="292" class="lab" text-anchor="end">low</text><text x="470" y="362" class="lab">high</text>`;
    return svg(W, H, b, 'triangle');
  }

  // ---------- Xylophone: naturals in front, sharps raised behind ----------
  function xylophone(inst) {
    begin();
    const W = 1200, H = 380, [lo, hi] = inst.range;
    const naturals = [];
    for (let m = lo; m <= hi; m++) if (!isBlack(m)) naturals.push(m);
    const bw = 1120 / naturals.length, x0 = 40;
    let b = `<defs><linearGradient id="rose" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b5552c"/><stop offset=".5" stop-color="#8a3315"/><stop offset="1" stop-color="#5c1f0a"/></linearGradient></defs>`;
    b += `<rect x="20" y="225" width="1160" height="10" rx="5" fill="#2a2427"/><rect x="20" y="300" width="1160" height="10" rx="5" fill="#2a2427"/>`;
    b += `<rect x="20" y="60" width="1160" height="8" rx="4" fill="#2a2427"/><rect x="20" y="118" width="1160" height="8" rx="4" fill="#2a2427"/>`;
    naturals.forEach((m, i) => {
      const h = 200 - i / naturals.length * 90, x = x0 + i * bw;
      b += `<rect x="${x + bw * .25}" y="${265 + h / 2}" width="${bw * .5}" height="${70 - i}" fill="#7d858d" opacity=".55"/>`;
      b += spot(m, `<rect class="barw" x="${x + 2}" y="${265 - h / 2}" width="${bw - 4}" height="${h}" rx="6"/><circle cx="${x + bw / 2}" cy="${265 - h / 2 + 14}" r="3" fill="#2a1408"/><circle cx="${x + bw / 2}" cy="${265 + h / 2 - 14}" r="3" fill="#2a1408"/>`);
    });
    for (let m = lo; m <= hi; m++) {
      if (!isBlack(m)) continue;
      const i = naturals.indexOf(m - 1), h = 120 - i / naturals.length * 60, x = x0 + (i + 1) * bw - bw / 2;
      b += spot(m, `<rect class="barw" x="${x + 3}" y="${92 - h / 2}" width="${bw - 6}" height="${h}" rx="6"/>`);
    }
    return svg(W, H, b, 'xylo');
  }

  // ---------- Concert harp: diatonic strings, red C and blue F like a real harp ----------
  function harp(inst) {
    begin();
    const W = 1200, H = 420, [lo, hi] = inst.range, strings = [];
    for (let m = lo; m <= hi; m++) if (!isBlack(m)) strings.push(m);
    const x0 = 170, x1 = 1060, sp = (x1 - x0) / (strings.length - 1);
    const yb = x => 392 - (x - x0) * .12;                                    // soundboard
    const yt = x => 46 + (x - x0) / (x1 - x0) * 180 - 34 * Math.sin(Math.PI * (x - x0) / (x1 - x0)); // neck curve
    let b = `<defs><linearGradient id="hw" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d9a54c"/><stop offset=".5" stop-color="#f3d58f"/><stop offset="1" stop-color="#b9862f"/></linearGradient></defs>`;
    let neck = `M${x0 - 40} ${yt(x0) - 10}`;
    for (let x = x0; x <= x1 + 40; x += 20) neck += ` L${x} ${yt(Math.min(x, x1)) - 12}`;
    b += `<path d="${neck}" fill="none" stroke="url(#hw)" stroke-width="30" stroke-linecap="round"/>`;
    b += `<path d="M${x0 - 30} ${yb(x0) + 8} L${x1 + 40} ${yb(x1 + 40) + 8}" stroke="#8a5a24" stroke-width="34" stroke-linecap="round"/>`;
    b += `<rect x="${x0 - 80}" y="20" width="36" height="390" rx="14" fill="url(#hw)"/><rect x="${x0 - 100}" y="392" width="80" height="22" rx="8" fill="#b9862f"/>`;
    strings.forEach((m, i) => {
      const x = x0 + i * sp, color = m % 12 === 0 ? '#c0392b' : m % 12 === 5 ? '#2c4a8f' : '#efe2bd';
      b += spot(m, `<rect class="hit" x="${x - sp / 2}" y="${yt(x)}" width="${sp}" height="${yb(x) - yt(x)}"/><line class="hstr" x1="${x}" y1="${yt(x)}" x2="${x}" y2="${yb(x)}" stroke="${color}" stroke-width="${3.4 - i / strings.length * 2}"/>`);
    });
    return svg(W, H, b, 'harp');
  }

  // ---------- Theremin: cabinet, pitch antenna, volume loop, and an open playing field ----------
  function theremin() {
    begin();
    const W = 1200, H = 380;
    let b = `<defs><linearGradient id="tw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a4a24"/><stop offset="1" stop-color="#3d2210"/></linearGradient>
      <radialGradient id="field" cx=".72" cy=".25" r=".8"><stop offset="0" stop-color="#d8b46c" stop-opacity=".16"/><stop offset="1" stop-color="#d8b46c" stop-opacity="0"/></radialGradient></defs>`;
    b += `<rect data-field="1" x="0" y="0" width="${W}" height="${H}" fill="url(#field)"/>`;
    for (let r = 60; r < 900; r += 70) b += `<circle cx="860" cy="70" r="${r}" fill="none" stroke="#d8b46c" stroke-opacity=".08" pointer-events="none"/>`;
    b += `<g pointer-events="none"><rect x="400" y="230" width="440" height="80" rx="10" fill="url(#tw)" stroke="#1d0f06" stroke-width="4"/>
      <line x1="450" y1="310" x2="440" y2="372" stroke="#2a1a10" stroke-width="10"/><line x1="790" y1="310" x2="800" y2="372" stroke="#2a1a10" stroke-width="10"/>
      <rect x="840" y="40" width="10" height="200" rx="5" fill="#d9dde0"/>
      <path d="M400 262 h-40 a40 26 0 1 1 0 -2" fill="none" stroke="#d9dde0" stroke-width="9"/>
      <circle cx="560" cy="270" r="12" fill="#d8b46c"/><circle cx="680" cy="270" r="12" fill="#d8b46c"/>
      <text x="845" y="30" class="lab" text-anchor="middle">pitch</text><text x="315" y="300" class="lab" text-anchor="middle">volume</text>
      <circle class="hand" cx="600" cy="120" r="22"/></g>`;
    return svg(W, H, b, 'thereminv');
  }

  // ---------- Drum kit, front view ----------
  function drums(pads) {
    const key = id => { const k = pads.find(p => p.id === id).key; return k === 'Space' ? 'Space' : k.slice(3); };
    const drum = (id, x, y, w, h, shell) =>
      `<g class="piece" data-pad="${id}"><rect x="${x - w / 2}" y="${y}" width="${w}" height="${h}" rx="6" fill="${shell}"/><ellipse cx="${x}" cy="${y}" rx="${w / 2}" ry="${w * .16}" fill="#efe9de" stroke="#9a9286" stroke-width="3"/><text x="${x}" y="${y + h + 22}" class="lab" text-anchor="middle">${id === 'tom1' ? 'High tom' : id === 'tom2' ? 'Mid tom' : id === 'tom3' ? 'Floor tom' : 'Snare'} · ${key(id)}</text></g>`;
    const cym = (id, x, y, w, label, standTo) =>
      `<line x1="${x}" y1="${y}" x2="${x}" y2="${standTo}" stroke="#777" stroke-width="5"/><g class="piece" data-pad="${id}"><ellipse cx="${x}" cy="${y}" rx="${w / 2}" ry="${w * .09}" fill="#d9ad4a" stroke="#8a6a1c" stroke-width="3"/><ellipse cx="${x}" cy="${y - 2}" rx="${w * .08}" ry="${w * .03}" fill="#b18a2c"/><text x="${x}" y="${y - w * .12 - 8}" class="lab" text-anchor="middle">${label} · ${key(id)}</text></g>`;
    let b = cym('crash', 330, 90, 210, 'Crash', 400) + cym('ride', 920, 110, 250, 'Ride', 400);
    b += `<line x1="170" y1="190" x2="170" y2="400" stroke="#777" stroke-width="5"/>`;
    b += `<g class="piece" data-pad="hhc"><ellipse cx="170" cy="196" rx="85" ry="10" fill="#d9ad4a" stroke="#8a6a1c" stroke-width="3"/><ellipse cx="170" cy="184" rx="85" ry="10" fill="#e4bd5e" stroke="#8a6a1c" stroke-width="3"/><text x="170" y="160" class="lab" text-anchor="middle">Hi-hat · ${key('hhc')}</text></g>`;
    b += `<g class="piece" data-pad="hho"><ellipse cx="170" cy="282" rx="58" ry="8" fill="#e4bd5e" stroke="#8a6a1c" stroke-width="3"/><text x="170" y="314" class="lab" text-anchor="middle">Open hat · ${key('hho')}</text></g>`;
    b += `<g class="piece" data-pad="kick"><circle cx="600" cy="290" r="112" fill="#1b1416" stroke="#86202a" stroke-width="12"/><circle cx="600" cy="290" r="92" fill="#efe9de"/><circle cx="600" cy="290" r="34" fill="none" stroke="#86202a" stroke-width="5"/><text x="600" y="296" class="lab dark" text-anchor="middle">Kick · Space</text></g>`;
    b += drum('tom1', 510, 150, 120, 62, '#86202a') + drum('tom2', 690, 150, 130, 66, '#86202a');
    b += drum('snare', 360, 245, 150, 52, '#c9c4bb') + drum('tom3', 860, 245, 170, 110, '#86202a');
    return svg(1200, 420, b, 'kit');
  }

  return {
    guitar: inst => guitar(inst, false), acoustic: inst => guitar(inst, true),
    violin: inst => bowed(inst, false), cello: inst => bowed(inst, true),
    triangle, xylophone, harp, theremin, drums
  };
})();
