/*
  Rock stage: a falling-notes rock game on a 3D highway, for any instrument.

  - Built-in original songs (songs.js), plus MIDI files you import yourself.
  - Each song is played by a live backing band; you play the lead, the bass line
    or the drums on the instrument you picked.
  - 4 difficulties: Easy (3 lanes), Medium (4), Hard and Extreme (5).
  - Held notes, chords, a multiplier up to x4, a Surge meter (x2), a crowd meter,
    stars and best scores.
  - Multiplayer: two players on one keyboard (split screen), or online versus
    for up to 4 in a room with a code, with a live scoreboard (direct browser-to-
    browser connections; inside a shared Claude artifact, Claude's `room`).
    Versus or co-op (one band score, one shared crowd meter) for both.
    Online, each room partner's play shows live on a small highway of their own, top left; invite links,
    a ready mark, reactions (keys 1-4) and a results card for every player.
  - Setlists (songs back to back, one total), challenges (mirror, sudden death, hidden notes, faster song),
    a daily song, score history per song, and a backup file for everything kept in the browser.
  - Lyrics from the chart shown as they are sung, a whammy on held notes, a watch mode where the game plays itself,
    a 3-2-1 count when a pause ends, the song's own backdrop and an intro card, note skins, a share picture.
  - Player level, low-effects and colour-blind modes; the song panel in four tabs; Portuguese through i18n.js.
  - A first-time tutorial, a speed trainer in Practice, relaxed/normal/strict timing; online: reconnecting after a
    drop, lobby chat, spectators, friends' best scores; a venue picture for each rank; stats charts and band mastery;
    several GitHub repositories read as one library.
  - Solos (chart solo markers, built-in solo sections) show the % hit beside the highway.
  - Recorded songs keep their chart's named sections: shown as you play, scored one by one in the results,
    and loopable in Practice (any stretch, 50-100% speed).
  - Timing calibration (one delay for every song), early/late marks on each hit.
  - Favourites, recents, progress filters, a random pick and a short audio preview in the song list.
  - Career totals and achievements, kept in this browser; highway skins.

  Timing: the band and every player's part are scheduled on the audio clock; a hit
  is judged on the key event's own timestamp mapped to that clock (as heard), so
  the game reacts with no frame delay. Missing a note mutes that player's part
  until their next hit, like a real stem.
*/
{
const $ = id => document.getElementById(id);
const S = window.Studio, ac = S.ctx;
const DIFFS = [
  {id: 'easy', label: 'Easy', lanes: 3, travel: 2.0, sus: 1},
  {id: 'medium', label: 'Medium', lanes: 4, travel: 1.7, sus: 1},
  {id: 'hard', label: 'Hard', lanes: 5, travel: 1.4, sus: .75},
  {id: 'extreme', label: 'Extreme', lanes: 5, travel: 1.1, sus: .75}
];
const COLORS = ['#56d6c9', '#ff7a8a', '#ffd166', '#8fa8ff', '#ff9f43'];
const WIN = {perfect: .0504, great: .0945, good: .1386};
const WIN_BASE = {...WIN}, WIN_K = {relaxed: 1.3, normal: 1, strict: .7};   // Challenges > Timing widens or narrows every window
const CHORD_GRACE = .08;   // extra time for the other fingers of a chord once one of its notes is hit   // seconds either side of the line (20% wider than the first version, a bit friendlier)
const COUNT = 4;                                      // count-in beats
const DRUM_LANE = {kick: 0, snare: 1, hhc: 2, hho: 2, tom1: 3, tom2: 3, tom3: 3, crash: 4, ride: 4};
const GM_DRUMS = {35: 'kick', 36: 'kick', 37: 'snare', 38: 'snare', 39: 'snare', 40: 'snare', 42: 'hhc', 44: 'hhc', 46: 'hho',
  41: 'tom3', 43: 'tom3', 45: 'tom2', 47: 'tom2', 48: 'tom1', 50: 'tom1', 49: 'crash', 52: 'crash', 55: 'crash', 57: 'crash',
  51: 'ride', 53: 'ride', 59: 'ride'};
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

// Challenges, picked in the song menu. Mirror flips the lanes; sudden death ends the song on the first missed note;
// hidden notes fade out before they reach the line; speed plays a recorded song faster.
// shortcut: a faster song is also higher in pitch (plain playback rate), same limit as slow practice.
const MODS = {mirror: false, sudden: false, hidden: false, speed: 1, ...load('rock-mods', {})};
for (const el of document.querySelectorAll('#d-mods [data-mod]')) {
  const k = el.dataset.mod;
  if (el.type === 'checkbox') el.checked = !!MODS[k]; else el.value = String(MODS[k]);
  el.addEventListener('change', () => { MODS[k] = el.type === 'checkbox' ? el.checked : +el.value || 1; save('rock-mods', MODS); });
}
// Comfort options from the Settings tab
const OPT = {lyrics: true, backdrop: true, low: false, cb: false, note: 'puck', win: 'normal', ...load('rock-opt', {})};
const applyWindow = () => { for (const k in WIN) WIN[k] = WIN_BASE[k] * (WIN_K[OPT.win] || 1); };
applyWindow();
const modText = m => (m ? [m.mirror && 'Mirror lanes', m.sudden && 'Sudden death', m.hidden && 'Hidden notes', m.speed > 1 && `${Math.round(m.speed * 100)}% speed`, m.win === 'strict' && 'Strict timing', m.win === 'relaxed' && 'Relaxed timing'].filter(Boolean).map(x => ' · ' + x).join('') : '');

// Sound and light, set from the song menu or the pause card: volume, the band behind your part, and bloom
const MIX = {vol: 100, beat: 100, bloom: 50, ...load('rock-mix', {})};
const OUT = ac.createGain();             // everything the game plays goes through here
OUT.gain.value = MIX.vol / 100;
OUT.connect(S.out);
// Recorded songs (Clone Hero charts) skip the studio's reverb and compressor, which pumped their volume on every
// kick; a limiter only catches the odd peak above -1 dB so a loud song can't clip.
const OUT_REC = ac.createGain(), LIMIT = ac.createDynamicsCompressor();
LIMIT.threshold.value = -1; LIMIT.knee.value = 0; LIMIT.ratio.value = 20; LIMIT.attack.value = .002; LIMIT.release.value = .1;
OUT_REC.gain.value = MIX.vol / 100;
OUT_REC.connect(LIMIT).connect(S.master);
const ytVol = () => Math.round(MIX.vol * (G?.players.some(p => p.muted) ? .3 : 1));   // a video can't lose one part, so it dips
const MIX_ROWS = [['vol', 'Volume'], ['beat', 'Beat lines'], ['bloom', 'Bloom']];   // beat: visual only, never the sound
for (const box of document.querySelectorAll('.mix'))
  box.innerHTML = MIX_ROWS.map(([k, label]) => `<label>${label} <input type="range" min="0" max="100" step="1" data-k="${k}" value="${MIX[k]}" aria-label="${label}"> <output>${MIX[k]}%</output></label>`).join('');
document.addEventListener('input', e => {
  const k = e.target.dataset?.k;
  if (!k || !e.target.closest('.mix')) return;
  MIX[k] = +e.target.value;
  save('rock-mix', MIX);
  for (const i of document.querySelectorAll(`.mix input[data-k="${k}"]`)) { i.value = MIX[k]; i.nextElementSibling.textContent = MIX[k] + '%'; }
  const t = ac.currentTime;
  OUT.gain.setTargetAtTime(MIX.vol / 100, t, .02);
  OUT_REC.gain.setTargetAtTime(MIX.vol / 100, t, .02);
  if (G?.video) G.yt?.setVolume?.(ytVol());
});
// ---------- Controls: every key and controller button can be changed (saved in this browser) ----------
const DEFAULT_BINDS = {
  solo: {lanes: ['KeyD', 'KeyF', 'KeyJ', 'KeyK', 'KeyL'], boost: 'Space'},
  p1: {lanes: ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG'], boost: 'KeyQ'},
  p2: {lanes: ['KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon'], boost: 'Enter'},
  pause: 'KeyP',
  pad: {lanes: [0, 1, 3, 2, 4], boost: 5, pause: 9}           // Xbox: A B Y X LB, boost RB, pause Menu
};
const BINDS = (() => {
  const saved = load('rock-binds', {}), d = JSON.parse(JSON.stringify(DEFAULT_BINDS));
  for (const k of ['solo', 'p1', 'p2', 'pad']) if (saved[k]) Object.assign(d[k], saved[k]);
  if (saved.pause) d.pause = saved.pause;
  return d;
})();
const KEY_NAMES = {Space: 'Space', Enter: 'Enter', Semicolon: ';', Comma: ',', Period: '.', Slash: '/', Quote: "'", Backquote: '`', BracketLeft: '[', BracketRight: ']',
  Backslash: '\\', Minus: '-', Equal: '=', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', ShiftLeft: 'L Shift', ShiftRight: 'R Shift',
  ControlLeft: 'L Ctrl', ControlRight: 'R Ctrl', AltLeft: 'L Alt', AltRight: 'R Alt', Tab: 'Tab', CapsLock: 'Caps', Backspace: '⌫'};
const keyName = c => KEY_NAMES[c] || c.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ');
const PAD_NAMES = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L-stick', 'R-stick', 'D-pad ↑', 'D-pad ↓', 'D-pad ←', 'D-pad →', 'Xbox'];
const padName = b => PAD_NAMES[b] || 'Button ' + b;
const layout = set => ({lanes: set.lanes.map(c => [c]), surge: [set.boost], letters: set.lanes.map(keyName), surgeKey: keyName(set.boost)});
const layoutsFor = m => (m === 'duo' ? [layout(BINDS.p1), layout(BINDS.p2)] : [layout(BINDS.solo)]);
const FEELS = {drive: 'driving rock', straight: 'straight rock', half: 'heavy half-time', shuffle: 'blues shuffle', gallop: 'galloping metal', imported: 'imported from MIDI', clonehero: 'Clone Hero chart, with the song’s own audio'};
const fmt = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const starText = n => '★'.repeat(n) + '☆'.repeat(5 - n);

// ---------- Songs: the built-in ones, plus MIDI files you import ----------
const LIST = SONGS.map(s => ({...s}));
const cache = {};
const arr = i => LIST[i].arrangement || cache[LIST[i].id] || (cache[LIST[i].id] = Composer.compose(LIST[i]));
const songLen = i => (LIST[i].ch ? LIST[i].ch.duration : (arr(i).beats * 60) / arr(i).bpm);

// Standard MIDI file reader: notes per track, and a tick -> seconds map from the tempo changes
function parseMidi(buf) {
  const d = new DataView(buf);
  let p = 0;
  const str = n => { let s = ''; for (let i = 0; i < n; i++) s += String.fromCharCode(d.getUint8(p++)); return s; };
  const u32 = () => { const v = d.getUint32(p); p += 4; return v; };
  const u16 = () => { const v = d.getUint16(p); p += 2; return v; };
  const vlq = () => { let v = 0, b; do { b = d.getUint8(p++); v = v * 128 + (b & 127); } while (b & 128); return v; };
  if (str(4) !== 'MThd') throw new Error('This is not a MIDI file.');
  const hl = u32(); u16();
  const ntr = u16(), div = u16();
  p += hl - 6;
  if (div & 0x8000) throw new Error('This MIDI file uses SMPTE timing, which is not supported.');
  const tempos = [{tick: 0, us: 500000}], tracks = [], sigs = [], texts = [];
  for (let tr = 0; tr < ntr && p + 8 <= d.byteLength; tr++) {
    const id = str(4), len = u32(), end = Math.min(d.byteLength, p + len);
    if (id !== 'MTrk') { p = end; continue; }
    let tick = 0, run = 0, name = '';
    const notes = [], open = {}, lyr = [];
    while (p < end) {
      tick += vlq();
      let st = d.getUint8(p);
      if (st & 0x80) p++; else st = run;                   // running status
      if (st === 0xFF) {
        const type = d.getUint8(p++), l = vlq();
        if (type === 0x58 && l >= 2) sigs.push({tick, n: Math.max(1, Math.round(d.getUint8(p) * 4 / 2 ** d.getUint8(p + 1)))});
        if (type === 0x51 && l === 3) tempos.push({tick, us: (d.getUint8(p) << 16) | (d.getUint8(p + 1) << 8) | d.getUint8(p + 2)});
        if (type === 0x01 && l < 80) { const q = p; texts.push({tick, text: str(l)}); p = q; }
        if ((type === 0x05 || type === 0x01) && l < 80) lyr.push({tick, text: new TextDecoder().decode(new Uint8Array(buf, p, l))});   // sung words, for PART VOCALS
        if (type === 0x03 && !name) { const q = p; name = str(l).replace(/[^\x20-\x7e -ɏ]/g, '').trim(); p = q; }
        p += l;
        continue;
      }
      if (st === 0xF0 || st === 0xF7) { const l = vlq(); p += l; continue; }   // not `p += vlq()`: that reads p before vlq moves it
      run = st;
      const ty = st & 0xF0, ch = st & 15, a = d.getUint8(p++), b = ty === 0xC0 || ty === 0xD0 ? 0 : d.getUint8(p++);
      if (ty === 0x90 && b) (open[ch * 128 + a] ||= []).push({tick, v: b});
      else if (ty === 0x80 || (ty === 0x90 && !b)) {
        const o = open[ch * 128 + a]?.shift();
        if (o) notes.push({ch, m: a, t0: o.tick, t1: tick, v: o.v});
      }
    }
    p = end;
    if (notes.length) tracks.push({name: name || `Track ${tr + 1}`, notes, lyr});
  }
  tempos.sort((x, y) => x.tick - y.tick);
  const sec = tick => {
    let s = 0, last = 0, us = 500000;
    for (const tp of tempos) { if (tp.tick > tick) break; s += (tp.tick - last) * us / div / 1e6; last = tp.tick; us = tp.us; }
    return s + (tick - last) * us / div / 1e6;
  };
  const startUs = tempos.filter(t => t.tick === 0).pop().us;
  return {tracks, sec, bpm: Math.round(6e7 / startUs), div, texts, sigs: sigs.sort((x, y) => x.tick - y.tick)};
}
// Split tracks into playable parts: melodic notes and drum-channel notes kept apart
function midiParts(mid) {
  const g = [];
  mid.tracks.forEach(tr => {
    const me = tr.notes.filter(n => n.ch !== 9), dr = tr.notes.filter(n => n.ch === 9);
    if (me.length) g.push({name: tr.name, drums: false, notes: me, mean: me.reduce((a, n) => a + n.m, 0) / me.length});
    if (dr.length) g.push({name: tr.name + ' (drums)', drums: true, notes: dr, mean: 0});
  });
  return g;
}
const guessLead = parts => {
  const mel = parts.map((g, i) => ({g, i})).filter(x => !x.g.drums && x.g.notes.length >= 20);
  mel.sort((a, b) => (b.g.mean >= 55) - (a.g.mean >= 55) || b.g.notes.length - a.g.notes.length);
  return mel.length ? mel[0].i : parts.findIndex(g => !g.drums);
};
const guessBass = (parts, lead) => {
  let best = -1;
  parts.forEach((g, i) => { if (!g.drums && i !== lead && g.mean < 52 && (best < 0 || g.mean < parts[best].mean)) best = i; });
  return best;
};
// An imported song in the same shape the composer makes, in beats of the opening tempo
function midiArrangement(mid, leadIdx, bassIdx) {
  const parts = midiParts(mid), bpm = Math.max(40, Math.min(260, mid.bpm)), beat = tick => mid.sec(tick) * bpm / 60;
  const lead = [], bass = [], drums = [], rhythm = [];
  const leadNotes = (parts[leadIdx]?.notes || []).slice().sort((a, b) => a.t0 - b.t0);
  for (const n of leadNotes) {                               // notes that start together become one chord
    const t = beat(n.t0), d = Math.max(.1, beat(n.t1) - t), last = lead[lead.length - 1];
    if (last && Math.abs(last.t - t) < .04) { if (last.n.length < 3) last.n.push(n.m); last.d = Math.max(last.d, d); }
    else lead.push({t, d, n: [n.m]});
  }
  lead.forEach(e => e.n.sort((a, b) => a - b));
  parts.forEach((g, i) => {
    for (const n of g.notes) {
      const t = beat(n.t0), d = Math.max(.1, beat(n.t1) - t), v = n.v / 127;
      if (g.drums) { if (GM_DRUMS[n.m]) drums.push({t, p: GM_DRUMS[n.m], v}); }
      else if (i === bassIdx) bass.push({t, d, m: n.m, v});
      else if (i !== leadIdx) rhythm.push({t, d, n: [n.m], v: v * .7});
    }
  });
  const byT = (a, b) => a.t - b.t;
  [lead, bass, drums, rhythm].forEach(a => a.sort(byT));
  const end = Math.max(4, ...[lead, bass, drums, rhythm].flatMap(a => a.map(e => e.t + (e.d || .5))));
  const beats = Math.ceil(end / 4) * 4 + 4, sections = [];
  for (let s = 0; s < beats; s += 32) sections.push({type: (s / 32) % 2 ? 'C' : 'V', start: s, bars: Math.min(8, (beats - s) / 4)});
  return {bpm, beats, sections, lead, bass, rhythm, drums, rhythmInst: 'piano'};
}
const store = load('rock-midi', []);
const b64 = buf => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
function addImported(rec) {
  try {
    const a = midiArrangement(parseMidi(unb64(rec.data)), rec.lead, rec.bass);
    if (!a.lead.length && !a.drums.length) return false;
    LIST.unshift({id: rec.id, title: rec.title, band: 'Imported MIDI', bpm: a.bpm, key: '—', feel: 'imported', imported: true, arrangement: a});
    return true;
  } catch { return false; }
}
store.slice().reverse().forEach(addImported);

// ---------- Clone Hero songs: a folder with notes.chart or notes.mid plus the audio ----------
// From Chorus Encore (human-made charts) or from AI charters. The chart's own four levels,
// holds, chords and Star Power phrases (as Surge) are used, and the song's real audio plays;
// a player's own stem (guitar.ogg, bass.ogg, drums.ogg) goes quiet when they miss.
const CH_DIFF = {Easy: 0, Medium: 1, Hard: 2, Expert: 3};
const CH_SECTION = {Single: 'guitar', DoubleBass: 'bass', Drums: 'drums', DoubleRhythm: 'rhythm', Keyboard: 'keys'};
const MID_TRACK = {'PART GUITAR': 'guitar', 'PART BASS': 'bass', 'PART DRUMS': 'drums', 'PART RHYTHM': 'rhythm', 'PART KEYS': 'keys'};
const PART_LABEL = {guitar: 'Guitar', bass: 'Bass', drums: 'Drums', rhythm: 'Rhythm guitar', keys: 'Keys'};
const STEMS = {guitar: ['guitar'], bass: ['bass'], rhythm: ['rhythm'], keys: ['keys'], drums: ['drums', 'drums_1', 'drums_2', 'drums_3', 'drums_4', 'drums1', 'drums2', 'drums3', 'drums4']};

// The beat lines of a chart, from its own tempo map: one per beat, bar = first beat of a measure
function beatGrid(toSec, perBeat, sigs, endSec) {
  const out = [];
  let n = 4, inBar = 0, si = 0;
  for (let tick = 0; out.length < 6000; tick += perBeat) {
    while (si < sigs.length && sigs[si].tick <= tick) { n = sigs[si++].n || 4; inBar = 0; }
    const t = toSec(tick);
    if (t > endSec) break;
    out.push({t, bar: inBar % n === 0});
    inBar++;
  }
  return out;
}
// Section markers ("section Verse 1", "[prc_chorus]") become the song's named parts, for practice and results
const secMark = (text, t) => { const m = text.match(/^\[?(?:section|prc)[ _]([^"\]]+)/i), n = m && m[1].replace(/_/g, ' ').trim(); return n ? {t, name: n[0].toUpperCase() + n.slice(1)} : null; };
// Sung syllables ("life-" joins "less"; "+" only holds a note) gathered into lines by the chart's phrase marks,
// or by pauses when it has none. Each line keeps its syllables' times, so the words light up as they are sung.
function lyricLines(syls, starts) {
  syls = syls.filter(s => s.text.trim() && s.text.trim() !== '+').sort((a, b) => a.t - b.t);
  starts.sort((a, b) => a - b);
  const lines = [];
  let line = null, key = null, pi = -1, lastT = -9, glue = false;
  for (const s of syls) {
    while (pi + 1 < starts.length && starts[pi + 1] <= s.t + .005) pi++;
    const k = starts.length ? pi : line && s.t - lastT < 2 && line.parts.length < 10 ? key : (key ?? -1) + 1;
    if (k !== key || !line) { line = {t0: s.t, t1: s.t, parts: []}; lines.push(line); key = k; glue = false; }
    let txt = s.text.replace(/<[^>]*>/g, '').replace(/[#^$%]/g, '').replace(/[§_]/g, ' ').trim();
    const dash = txt.endsWith('-');
    if (dash) txt = txt.slice(0, -1);
    line.parts.push({t: s.t, text: (line.parts.length && !glue ? ' ' : '') + txt.replace(/=/g, '-')});
    glue = dash; line.t1 = lastT = s.t;
  }
  lines.forEach((l, i) => { l.t1 = Math.min(l.t1 + 2.5, lines[i + 1] ? lines[i + 1].t0 - .05 : Infinity); });
  return lines;
}
// The chart's own sections, or 30-second slices when it names none
function chSections(list, off, dur) {
  const out = (list || []).map(s => ({t: Math.max(0, s.t + off), name: s.name.slice(0, 40)})).filter(s => s.t < dur).sort((a, b) => a.t - b.t);
  return out.length >= 2 ? out : Array.from({length: Math.max(1, Math.ceil(dur / 30))}, (_, i) => ({t: i * 30, name: fmt(i * 30)}));
}
const lastNote = parts => Math.max(0, ...Object.values(parts).flatMap(p => Object.values(p).flatMap(g => g.map(x => x.t + (x.tail || 0)))));
function chParseChart(text) {
  const sec = {};
  let cur = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const h = line.match(/^\[(.+)\]$/);
    if (h) { cur = h[1]; sec[cur] = []; continue; }
    const m = cur && line.match(/^(\S+)\s*=\s*(.*)$/);
    if (m) sec[cur].push([m[1], m[2].trim()]);
  }
  const meta = {};
  for (const [k, v] of sec.Song || []) meta[k] = v.replace(/^"|"$/g, '');
  const res = +meta.Resolution || 192;
  const tempos = (sec.SyncTrack || []).map(([t, v]) => { const [ty, val] = v.split(/\s+/); return ty === 'B' ? {tick: +t, bpm: +val / 1000} : null; })
    .filter(x => x && x.bpm > 0).sort((a, b) => a.tick - b.tick);
  if (!tempos.length || tempos[0].tick > 0) tempos.unshift({tick: 0, bpm: 120});
  const toSec = tick => {
    let s = 0;
    for (let i = 0; i < tempos.length; i++) {
      const a = tempos[i], end = i + 1 < tempos.length ? Math.min(tick, tempos[i + 1].tick) : tick;
      if (end <= a.tick) break;
      s += (end - a.tick) / res * 60 / a.bpm;
    }
    return s;
  };
  const parts = {}, sp = {}, solo = {};
  for (const name in sec) {
    const m = name.match(/^(Easy|Medium|Hard|Expert)(Single|DoubleBass|Drums|DoubleRhythm|Keyboard)$/);
    if (!m) continue;
    const part = CH_SECTION[m[2]], diff = CH_DIFF[m[1]], drums = part === 'drums', out = [], spans = [];
    let open = null;
    for (const [t, v] of sec[name]) {
      const f = v.split(/\s+/);
      if (f[0] === 'N') {
        const fret = +f[1], len = +f[2] || 0;
        const lane = drums ? (fret <= 4 ? fret : fret === 5 ? 4 : -1) : fret <= 4 ? fret : fret === 7 ? 2 : -1;   // open notes ride the middle lane
        if (lane < 0) continue;
        const t0 = toSec(+t);
        out.push({t: t0, lane, tail: !drums && len ? toSec(+t + len) - t0 : 0});
      } else if (f[0] === 'S' && f[1] === '2') (sp[part] ||= []).push([toSec(+t), toSec(+t + (+f[2] || 0))]);
      else if (f[0] === 'E' && f[1] === 'solo') open = toSec(+t);
      else if (f[0] === 'E' && f[1] === 'soloend' && open !== null) { spans.push([open, toSec(+t)]); open = null; }
    }
    if (out.length) (parts[part] ||= {})[diff] = out;
    if (spans.length > (solo[part] || []).length) solo[part] = spans;   // solos are usually marked on Expert only
  }
  const sigs = (sec.SyncTrack || []).map(([t, v]) => { const f = v.split(/\s+/); return f[0] === 'TS' ? {tick: +t, n: Math.max(1, Math.round(+f[1] * 4 / 2 ** (+f[2] || 2)))} : null; })
    .filter(Boolean).sort((a, b) => a.tick - b.tick);
  const sections = (sec.Events || []).map(([t, v]) => secMark(v.replace(/^E\s+"/, ''), toSec(+t))).filter(Boolean);
  const ev = (sec.Events || []).map(([t, v]) => [toSec(+t), v.replace(/^E\s+"|"$/g, '')]);
  const lyrics = lyricLines(ev.filter(([, v]) => v.startsWith('lyric ')).map(([t, v]) => ({t, text: v.slice(6)})), ev.filter(([, v]) => v === 'phrase_start').map(([t]) => t));
  return {name: meta.Name, artist: meta.Artist, offset: +meta.Offset || 0, parts, sp, solo, sections, lyrics, beats: beatGrid(toSec, res, sigs, lastNote(parts) + 4)};
}
function chParseMid(buf) {
  const mid = parseMidi(buf), parts = {}, sp = {}, solo = {};
  for (const tr of mid.tracks) {
    const part = MID_TRACK[tr.name.toUpperCase().trim()];
    if (!part) continue;
    for (const n of tr.notes) {
      const t0 = mid.sec(n.t0), len = mid.sec(n.t1) - t0;
      if (n.m === 116) { (sp[part] ||= []).push([t0, t0 + len]); continue; }
      if (n.m === 103) { (solo[part] ||= []).push([t0, t0 + len]); continue; }
      for (const [diff, base] of [[0, 60], [1, 72], [2, 84], [3, 96]]) {
        const lane = n.m - base;
        if (lane >= 0 && lane <= 4) ((parts[part] ||= {})[diff] ||= []).push({t: t0, lane, tail: part === 'drums' ? 0 : len});
      }
    }
  }
  const voc = mid.tracks.find(tr => tr.name.toUpperCase().trim() === 'PART VOCALS');
  const lyrics = voc ? lyricLines(voc.lyr.filter(x => !x.text.startsWith('[')).map(x => ({t: mid.sec(x.tick), text: x.text})), voc.notes.filter(n => n.m === 105 || n.m === 106).map(n => mid.sec(n.t0))) : [];
  return {parts, sp, solo, offset: 0, lyrics, sections: mid.texts.map(x => secMark(x.text, mid.sec(x.tick))).filter(Boolean), beats: beatGrid(mid.sec, mid.div, mid.sigs, lastNote(parts) + 4)};
}
const parseIni = text => {
  const o = {};
  for (const line of text.split(/\r?\n/)) { const m = line.match(/^\s*([A-Za-z_]+)\s*=\s*(.*?)\s*$/); if (m) o[m[1].toLowerCase()] = m[2]; }
  return o;
};
// A missing level is made from Expert: fewer notes, fewer lanes, no chords below Hard
function deriveLevel(src, d) {
  const lanes = DIFFS[d].lanes, gap = [.75, .35, .16][d], map = lanes === 4 ? [0, 1, 2, 3, 3] : [0, 0, 1, 2, 2], out = [], seen = {};
  let lastT = -9;
  for (const g of src) {
    const chord = Math.abs(g.t - lastT) < .03;
    if (chord ? d < 2 : g.t - lastT < gap) continue;
    const lane = lanes === 5 ? g.lane : map[g.lane], k = lane + ':' + Math.round(g.t * 200);
    if (seen[k]) continue;
    seen[k] = 1;
    out.push({...g, lane});
    if (!chord) lastT = g.t;
  }
  return out;
}
// Gems per part and level, in the game's own shape; lanes beyond a level's count fold inward
function chBuild(data, ini) {
  const offset = (data.offset || 0) + (+ini.delay || 0) / 1000, parts = {};
  for (const part in data.parts) {
    const spans = data.sp[part] || [], solos = (data.solo || {})[part] || [];
    for (const d in data.parts[part]) {
      const lanes = DIFFS[d].lanes, seen = {};
      const gems = data.parts[part][d].map(n => ({t: n.t + offset, lane: Math.min(lanes - 1, n.lane), tail: n.tail >= .25 ? n.tail : 0}))
        .sort((a, b) => a.t - b.t || a.lane - b.lane)
        .filter(g => { const k = g.lane + ':' + Math.round(g.t * 200); if (seen[k]) return false; seen[k] = 1; return true; });
      gems.forEach(g => {
        g.tailBeats = g.tail * 2;
        const k = spans.findIndex(([a, b]) => g.t - offset >= a - .01 && g.t - offset <= b + .01);
        g.surge = k >= 0 ? k : null;
        const j = solos.findIndex(([a, b]) => g.t - offset >= a - .01 && g.t - offset <= b + .01);
        g.solo = j >= 0 ? j : null;
      });
      (parts[part] ||= {})[d] = gems;
    }
    const src = [3, 2, 1, 0].find(d => parts[part]?.[d]?.length);   // the hardest level the chart has
    if (src != null) for (let d = 0; d < 4; d++) if (!parts[part][d]?.length) parts[part][d] = deriveLevel(parts[part][src], d);
  }
  return parts;
}
const hashStr = str => (([...str].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0).toString(36));
async function chFromFiles(files) {
  const by = n => files.find(f => f.name.toLowerCase() === n);
  const chartF = by('notes.chart'), midF = by('notes.mid'), iniF = by('song.ini');
  if (!chartF && !midF) throw new Error('No notes.chart or notes.mid in this folder.');
  const data = chartF ? chParseChart(await chartF.text()) : chParseMid(await midF.arrayBuffer());
  const ini = iniF ? parseIni(await iniF.text()) : {};
  const audio = {};
  for (const f of files) { const m = f.name.toLowerCase().match(/^(.+)\.(ogg|opus|mp3|wav|m4a)$/); if (m && m[1] !== 'preview') audio[m[1]] = f; }
  if (!Object.keys(audio).length) throw new Error('No audio file (song.ogg, guitar.ogg …) in this folder.');
  const parts = chBuild(data, ini);
  if (!Object.keys(parts).length) throw new Error('This chart has no guitar, bass, drums, rhythm or keys notes.');
  const plain = v => String(v || '').replace(/<[^>]*>/g, '').trim();   // Clone Hero names may carry <color> tags
  const title = (plain(ini.name) || plain(data.name) || 'Clone Hero song').slice(0, 80), artist = (plain(ini.artist) || plain(data.artist)).slice(0, 60);
  // song.ini's length wins; a stray note far past the end of the song is dropped
  const iniLen = +ini.song_length / 1000;
  if (iniLen > 10) for (const p of Object.values(parts)) for (const d in p) p[d] = p[d].filter(g => g.t <= iniLen + 2);
  const end = iniLen > 10 ? iniLen - 3 : Math.max(...Object.values(parts).flatMap(p => Object.values(p).flatMap(g => g.map(x => x.t + x.tail))));
  const artF = files.find(f => /^album\.(jpg|jpeg|png)$/i.test(f.name));
  const art = artF ? (artF.url || (artF instanceof Blob ? URL.createObjectURL(artF) : null)) : null;
  return {id: 'ch-' + hashStr(title + '|' + artist), title, band: artist || 'Clone Hero chart', bpm: '', key: '—', feel: 'clonehero',
          imported: true, art, ch: {parts, audio, buffers: null, duration: end + 3, sections: chSections(data.sections, (data.offset || 0) + (+ini.delay || 0) / 1000, end + 3),
          lyrics: (off => (data.lyrics || []).map(l => ({t0: l.t0 + off, t1: l.t1 + off, parts: l.parts.map(x => ({t: x.t + off, text: x.text}))})))((data.offset || 0) + (+ini.delay || 0) / 1000),
          beats: (data.beats || []).map(b => ({t: b.t + (data.offset || 0) + (+ini.delay || 0) / 1000, bar: b.bar}))}};
}
// A song listed from an index gets its chart the first time it is picked
function chResolve(s) {
  if (!s.ch.pending) return Promise.resolve();
  if (s.ch.resolving) return s.ch.resolving;
  const files = s.ch.pending;
  s.ch.resolving = chFromFiles(files).then(full => {
    s.ch = {...full.ch, duration: Math.max(full.ch.duration, s.ch.duration)};
  }, () => { s.ch.error = true; s.ch.resolving = null; });
  return s.ch.resolving;
}

// Loudness of a decoded stem, used to level-match songs and stems: mean power after the K-weighting filters of
// loudness meters (ITU BS.1770, 48 kHz coefficients), so bass and kick count about as much as the ear hears them.
// shortcut: 1 second out of every 4 is measured, plenty for a whole song.
const power = b => {
  const sr = b.sampleRate, step = sr * 4, len = sr, skip = sr / 10;
  let sum = 0, n = 0;
  for (let c = 0; c < b.numberOfChannels; c++) {
    const d = b.getChannelData(c);
    for (let at = 0; at + len <= d.length; at += step) {
      let x1 = 0, x2 = 0, y1 = 0, y2 = 0, z1 = 0, z2 = 0;   // shelf, then high-pass; settles in the first 0.1 s
      for (let i = 0; i < len; i++) {
        const x = d[at + i], y = 1.53512486 * x - 2.69169619 * x1 + 1.19839281 * x2 + 1.69065929 * y1 - .73248077 * y2;
        const z = y - 2 * y1 + y2 + 1.99004745 * z1 - .99007225 * z2;
        x2 = x1; x1 = x; y2 = y1; y1 = y; z2 = z1; z1 = z;
        if (i >= skip) { sum += z * z; n++; }
      }
    }
  }
  return n ? sum / n : 0;
};
// Decode the song's audio once, when it is first picked. Each stem is tried 3 times, 3 stems at a time (GitHub
// refuses bursts of big downloads, and 7 decodes at once can run out of memory); if a stem still fails the song
// is not played with half its band missing: s.ch.missing names them and picking the song again retries.
function chDecode(s) {
  if (s.ch.decoding) return s.ch.decoding;
  // decoded stems take a lot of memory (around half a gigabyte for a multitrack song): keep only this one
  for (const o of LIST) if (o !== s && o.ch && o.ch.buffers && !(G && G.ch)) { o.ch.buffers = null; o.ch.decoding = null; }
  const queue = Object.entries(s.ch.audio), list = [];
  const one = async ([n, f]) => {
    for (let i = 0; i < 3; i++) {
      try { return [n, await ac.decodeAudioData(await f.arrayBuffer())]; } catch { await new Promise(r => setTimeout(r, 800 * (i + 1))); }
    }
    return [n, null];
  };
  const worker = async () => { while (queue.length) list.push(await one(queue.shift())); };
  s.ch.decoding = Promise.all([worker(), worker(), worker()]).then(() => {
    const ok = list.filter(([, b]) => b);
    s.ch.missing = list.filter(([, b]) => !b).map(([n]) => n);
    if (s.ch.missing.length) { s.ch.decoding = null; if (!ok.length) s.ch.error = true; return; }
    s.ch.buffers = Object.fromEntries(ok);
    s.ch.lvl = Object.fromEntries(ok.map(([n, b]) => [n, power(b)]));
    if (!ok.length) s.ch.error = true;
    else s.ch.duration = Math.max(...ok.map(([, b]) => b.duration)) + .5;   // the song lasts as long as its audio
  });
  return s.ch.decoding;
}
const chPartOf = (c, s) => {
  const av = Object.keys(s.ch.parts);
  if (c.chPart && av.includes(c.chPart)) return c.chPart;
  const want = c.inst && S.byId(c.inst).drums ? 'drums' : {lead: 'guitar', bass: 'bass', drums: 'drums'}[c.part];
  return av.includes(want) ? want : av[0];
};

// Imported Clone Hero songs are kept in this browser's IndexedDB (they include audio, too big for localStorage)
const idbOpen = () => new Promise((res, rej) => {
  try {
    const r = indexedDB.open('rock-stage', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('ch');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  } catch (e) { rej(e); }
});
const idbDo = (mode, fn) => idbOpen().then(db => new Promise((res, rej) => {
  const tx = db.transaction('ch', mode), st = tx.objectStore('ch'), out = fn(st);
  tx.oncomplete = () => res(out && out.result !== undefined ? out.result : out);
  tx.onerror = () => rej(tx.error);
}));
const idbPut = (k, v) => idbDo('readwrite', st => st.put(v, k));
const idbDel = k => idbDo('readwrite', st => st.delete(k));
const idbAll = () => idbOpen().then(db => new Promise((res, rej) => {
  const out = [], cur = db.transaction('ch').objectStore('ch').openCursor();
  cur.onsuccess = () => { const c = cur.result; if (c) { out.push(c.value); c.continue(); } else res(out); };
  cur.onerror = () => rej(cur.error);
}));
idbAll().then(async recs => {
  for (const r of recs) {
    try {
      const s = await chFromFiles(r.files.map(f => new File([f.blob], f.name)));
      if (!LIST.some(x => x.id === s.id)) LIST.unshift(s);
    } catch {}
  }
  if (recs.length && !$('game').hidden && !$('g-menu').hidden) { renderSongs(); detail(); }
}).catch(() => {});

// A song library: an index.json plus one folder per song. Two sources share this loader:
//  - the local version's charts/ folder, served next to the game (tools/charts_import.py builds it);
//  - a private GitHub repository with the same layout, read with your read-only key.
// Charts load at once; each song's audio is fetched only when that song is picked, never cached on disk.
// A chart's free-text genre ("alternative metal", "pop punk") sorted into a few families for the genre filter
const GENRES = [['Comedy and memes', /meme|comedy|parody|novelty/], ['Metal', /metal|core|djent|thrash/], ['Punk and emo', /punk|emo|ska/], ['Grunge', /grunge/],
  ['Alternative and indie', /alternative|indie|post-|art/], ['Rock', /rock/], ['Pop and dance', /pop|disco|dance|electro|edm|euro/], ['Hip-hop', /hip|rap/]];
const genreOf = raw => (raw ? (GENRES.find(([, re]) => re.test(String(raw).toLowerCase())) || ['Other'])[0] : '');
// The filters that depend on the songs loaded: genres with enough songs, and the decades present
function fillFilters() {
  const count = {}, decs = new Set();
  for (const s of LIST) { if (s.genre) count[s.genre] = (count[s.genre] || 0) + 1; if (s.year) decs.add(Math.floor(s.year / 10) * 10); }
  $('s-genres').replaceChildren(...Object.keys(count).filter(g => count[g] >= 5).sort().map(g => new Option(`${g} (${count[g]})`, 'g:' + g)));
  $('s-genres').hidden = !$('s-genres').children.length;
  $('s-year').replaceChildren(new Option('Any year', 'all'), ...[...decs].sort().map(d => new Option(`${d}s`, d)));
  $('s-year').hidden = !decs.size;
  $('s-cat').value = catBy; if ($('s-cat').value !== catBy) $('s-cat').value = catBy = 'all';
  $('s-year').value = yearBy; if ($('s-year').value !== String(yearBy)) $('s-year').value = yearBy = 'all';
}
async function loadLibrary(read, source) {
  const idx = JSON.parse(await read('index.json', 'text'));
  if (!idx || !Array.isArray(idx.songs)) throw new Error('no index.json');
  let added = 0;
  const covers = [], plain = v => String(v || '').replace(/<[^>]*>/g, '').trim();
  const eager = [];
  for (const song of idx.songs) {
    const files = song.files.map(name => {
      const path = song.dir + '/' + name;
      return {name, url: source === 'local' ? 'charts/' + encodeURIComponent(song.dir) + '/' + encodeURIComponent(name) : null,
              text: () => read(path, 'text'), arrayBuffer: () => read(path, 'buf'), blob: () => read(path, 'blob')};
    });
    const artF = files.find(f => /^album\.(jpg|jpeg|png)$/i.test(f.name));
    if (!song.name) { eager.push([files, artF]); continue; }     // an older index: read the chart now (below)
    // listed straight from the index; the chart itself loads when the song is picked
    const title = plain(song.name).slice(0, 80), artist = plain(song.artist).slice(0, 60);
    const s = {id: 'ch-' + hashStr(title + '|' + artist), title, band: artist || 'Clone Hero chart', bpm: '', key: '—', feel: 'clonehero',
               imported: true, local: true, source, cat: song.cat, genre: genreOf(song.genre), year: +song.year || 0, diffs: song.diff, added: +song.added || 0,
               album: plain(song.album).slice(0, 60), charter: plain(song.charter).slice(0, 40), genreRaw: plain(song.genre).slice(0, 40), previewAt: +song.preview / 1000 || 0,
               bgF: files.find(f => /^background\.(jpg|jpeg|png)$/i.test(f.name)), art: artF && artF.url ? artF.url : null,
               ch: {parts: {}, audio: {}, buffers: null, duration: song.length ? song.length / 1000 + .5 : 240, pending: files}};
    if (LIST.some(x => x.id === s.id)) continue;
    LIST.unshift(s); added++;
    if (!s.art && artF) covers.push([s, artF]);
  }
  for (let i = 0; i < eager.length; i += 8) {           // several at a time, never one by one
    await Promise.all(eager.slice(i, i + 8).map(async ([files, artF]) => {
      try {
        const s = await chFromFiles(files);
        if (LIST.some(x => x.id === s.id)) return;
        s.local = true; s.source = source; LIST.unshift(s); added++;
        if (!s.art && artF) covers.push([s, artF]);
      } catch {}
    }));
  }
  sortSongs();
  fillFilters();
  if (!$('game').hidden && !$('g-menu').hidden) { renderSongs(); detail(); }
  // covers that need the key arrive in the background, a few at a time
  (async () => {
    for (let i = 0; i < covers.length; i += 6) {
      await Promise.all(covers.slice(i, i + 6).map(async ([s, f]) => { try { s.art = URL.createObjectURL(await f.blob()); } catch {} }));
      if (!$('game').hidden && !$('g-menu').hidden) { renderSongs(); detail(); }
    }
  })();
  return added;
}
const localRead = (path, kind) => fetch('charts/' + path.split('/').map(encodeURIComponent).join('/'), {cache: 'no-store'})
  .then(r => { if (!r.ok) throw new Error(r.status); return kind === 'text' ? r.text() : kind === 'blob' ? r.blob() : r.arrayBuffer(); });
loadLibrary(localRead, 'local').catch(() => {});

// Private GitHub repository: the key stays in this browser only (localStorage), and is sent only to api.github.com
const ghRead = (repo, key) => (path, kind) => fetch(`https://api.github.com/repos/${repo}/contents/${path.split('/').map(encodeURIComponent).join('/')}`, {
  headers: {Authorization: 'Bearer ' + key, Accept: 'application/vnd.github.raw', 'X-GitHub-Api-Version': '2022-11-28'}, cache: 'no-store'
}).then(r => { if (!r.ok) throw new Error(r.status === 401 ? 'The key was refused (check it, or create a new one).' : r.status === 404 ? 'Repository or file not found (check the name, and that the key can read that repository).' : 'GitHub answered ' + r.status); return kind === 'text' ? r.text() : kind === 'blob' ? r.blob() : r.arrayBuffer(); });
async function ghConnect(repo, key, quiet) {
  const msg = t => { $('gh-msg').textContent = t; };
  // one repository or several ("owner/songs, owner/songs-2"): all are read with the same key, as one library
  const repos = repo.split(/[\s,]+/).filter(Boolean);
  if (!repos.length || !repos.every(r => /^[\w.-]+\/[\w.-]+$/.test(r)) || !key) { msg('Type the repository (owner/name) and your key.'); return; }
  msg('Loading your songs from GitHub…');
  try {
    let n = 0;
    const bad = [];
    for (const r of repos) { try { n += await loadLibrary(ghRead(r, key), 'github'); } catch (e) { bad.push(`${r}: ${e.message}`); } }
    if (bad.length === repos.length) throw new Error(bad[0]);
    save('rock-gh', {repo: repos.join(', '), key});
    $('gh-key').value = ''; $('gh-panel').dataset.on = '1';
    msg(`Connected: ${n} songs from ${repos.join(', ')}. Pick one in the list; its audio streams when you play it.${bad.length ? ' Not loaded: ' + bad.join('; ') : ''}`);
  } catch (e) {
    msg(window.claude ? 'This claude.ai page can’t reach GitHub. Open the game from its GitHub Pages link instead.'
      : quiet ? 'Couldn’t load your GitHub songs right now: ' + e.message : e.message || 'Couldn’t reach GitHub.');
  }
}
$('gh-connect').addEventListener('click', () => ghConnect($('gh-repo').value.trim(), $('gh-key').value.trim()));
$('gh-forget').addEventListener('click', () => {
  save('rock-gh', null); $('gh-panel').dataset.on = '';
  $('gh-msg').textContent = 'This browser forgot your key. Songs already listed stay until you reload.';
});
{
  const saved = load('rock-gh', null);
  if (saved && saved.repo) { $('gh-repo').value = saved.repo; if (saved.key) ghConnect(saved.repo, saved.key, true); }
}

// Real songs first, by artist and title; then MIDI imports; then the built-in originals
function sortSongs() {
  const cur = LIST[songIdx];
  const rank = s => (s.ch ? 0 : s.imported ? 1 : 2), key = s => (s.band + ' ' + s.title).toLowerCase();
  const order = new Map(LIST.map((s, i) => [s, i]));
  LIST.sort((a, b) => rank(a) - rank(b) || (rank(a) < 2 ? key(a).localeCompare(key(b)) : order.get(a) - order.get(b)));
  songIdx = Math.max(0, LIST.indexOf(cur));
}

async function chImport(fileList) {
  const groups = {};
  for (const f of fileList) {
    const path = f.webkitRelativePath || f.name, dir = path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '.';
    (groups[dir] ||= []).push(f);
  }
  let added = 0, skipped = 0;
  const errors = [];
  for (const dir in groups) {
    const g = groups[dir];
    if (!g.some(f => /^notes\.(chart|mid)$/i.test(f.name))) continue;
    try {
      const s = await chFromFiles(g);
      if (LIST.some(x => x.id === s.id)) { skipped++; continue; }
      LIST.unshift(s); added++;
      idbPut(s.id, {files: g.map(f => ({name: f.name, blob: f}))}).catch(() => {});
    } catch (err) { errors.push(`${dir.split('/').pop()}: ${err.message}`); }
  }
  $('i-msg').textContent = added
    ? `Added ${added} Clone Hero song${added > 1 ? 's' : ''}${skipped ? ` (${skipped} already in the list)` : ''}. They stay in this browser.`
    : errors.length ? 'Could not add: ' + errors.slice(0, 3).join(' · ') : skipped ? 'Those songs are already in your list.' : 'No Clone Hero song was found there: pick a folder that has notes.chart or notes.mid.';
  if (added) { songIdx = 0; renderSongs(); detail(); loadWatch(); }
}
for (const id of ['c-folder', 'c-files']) {
  $(id).addEventListener('change', e => { const files = [...e.target.files]; e.target.value = ''; if (files.length) chImport(files); });
}

// prac = {a, b, rate}: practise sections a..b at that speed, looping. The audio is simply played slower, so
// shortcut: slower speeds also lower the pitch; keeping the pitch needs a time-stretcher, add one if that bothers.
const normFor = total => (total > 1e-7 ? Math.min(2.5, Math.max(.6, Math.sqrt(10 ** -1.08 / total))) : 1);   // to about -8.5 LUFS
// Preview: a quiet 20 seconds of the picked song once its audio is in, from its chorus when the chart names one
let pv = null, pvOn = !!load('rock-preview', true);
function stopPreview() {
  if (!pv) return;
  const t = ac.currentTime, g = pv.gain;
  g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, .08);
  pv.src.forEach(x => { try { x.stop(t + .4); } catch {} });
  setTimeout(() => g.disconnect(), 800);
  pv = null;
}
function startPreview(s) {
  if (pv?.song === s) return;
  stopPreview();
  if (!pvOn || G || calRun || !s.ch?.buffers || $('game').hidden || $('g-menu').hidden || mode === 'video') return;
  S.resume();
  const ch = s.ch, sec = (ch.sections || []).find(x => /chorus/i.test(x.name)), len = 20;
  const at = Math.max(0, Math.min(ch.duration - len - 2, s.previewAt || (sec ? sec.t : ch.duration * .35))), t = ac.currentTime + .05;   // the charter's own preview point when the chart has one
  const vol = .45 * normFor(Object.values(ch.lvl || {}).reduce((a, b) => a + b, 0)), gain = ac.createGain();
  gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(vol, t + 1.2);
  gain.gain.setValueAtTime(vol, t + len - 2); gain.gain.linearRampToValueAtTime(0, t + len);
  gain.connect(OUT_REC);
  pv = {song: s, gain, src: Object.values(ch.buffers).filter(b => b.duration > at + 1).map(b => { const x = ac.createBufferSource(); x.buffer = b; x.connect(gain); x.start(t, at, len); return x; })};
}
// A recorded song's notes for one part and level, fresh for a run (lanes folded to the level, doubles dropped)
function chGems(ch, part, diff) {
  const lanes = DIFFS[diff].lanes, seen = {};
  return (ch.parts[part]?.[diff] || ch.parts[part]?.[3] || []).map(g => ({...g, lane: Math.min(lanes - 1, g.lane), hit: null, holding: false, dropped: false}))
    .filter(g => { const k = g.lane + ':' + Math.round(g.t * 200); return seen[k] ? false : (seen[k] = 1); });
}
function playCH(delay = 1.5, runId = null, prac = null) {
  stopRun();
  const s = LIST[songIdx], ch = s.ch, secs = ch.sections || [];
  touchRecent(s.id);
  if (prac) { prac.from = prac.a ? secs[prac.a].t : 0; prac.to = secs[prac.b + 1]?.t ?? ch.duration; }
  const mods = {win: OPT.win, mirror: MODS.mirror, hidden: MODS.hidden, sudden: MODS.sudden && !prac, speed: prac || (mode === 'online' && room) ? 1 : +MODS.speed || 1};
  const rate = prac ? prac.rate : mods.speed, at0 = prac ? Math.max(0, prac.from - 2.5) : 0;   // a short run-up before the part
  S.resume();
  const layouts = layoutsFor(mode), T0 = ac.currentTime + Math.max(.4, delay), owned = new Set(), sources = [];
  const startBuf = (b, dest) => { const src = ac.createBufferSource(); src.buffer = b; src.playbackRate.value = rate; src.connect(dest); src.start(T0, at0); sources.push(src); return src; };
  const back = ac.createGain();
  back.connect(OUT_REC);
  back.gain.value = 1;
  const ps = players().map((c, k) => {
    const part = chPartOf(c, s), D = DIFFS[c.diff];
    const gems = chGems(ch, part, c.diff).filter(g => !prac || (g.t >= prac.from - .001 && g.t < prac.to));
    if (mods.mirror) for (const g of gems) g.lane = D.lanes - 1 - g.lane;
    linkChords(gems);
    const byLane = Array.from({length: D.lanes}, () => []);
    gems.forEach(g => byLane[Math.min(D.lanes - 1, g.lane)].push(g));
    const phrases = {};
    for (const g of gems) if (g.surge !== null) (phrases[g.surge] ||= {total: 0, hit: 0, broken: false}).total++;
    const bus = ac.createGain(), lvl = ac.createGain();   // bus: muted on a miss; lvl: this song's level match
    bus.connect(OUT_REC); lvl.connect(bus);
    const stems = (STEMS[part] || []).filter(n => ch.buffers[n] && !owned.has(n));
    const srcs = stems.map(n => { owned.add(n); return startBuf(ch.buffers[n], lvl); });   // this player's own tracks: muted on a miss, bent by the whammy
    return {
      k, c, inst: {title: PART_LABEL[part]}, part, D, gems, byLane, ptr: byLane.map(() => 0), vis: 0, phrases, layout: layouts[k], bus, lvl, srcs, stemNames: stems, stem: [],
      base: gems.reduce((a, g) => a + 50 + g.tailBeats * 25, 0), holding: Array(5).fill(null), pressed: Array(5).fill(false), flash: Array(5).fill(0), sparks: [],
      stats: {score: 0, combo: 0, max: 0, perfect: 0, great: 0, good: 0, miss: 0, over: 0, surges: 0},
      crowd: .6, surge: 0, surgeOn: false, muted: false, failed: false, note: null, geo: null
    };
  });
  for (const n in ch.buffers) if (!owned.has(n)) startBuf(ch.buffers[n], back);
  // Level match. Multitrack charts (Guitar Hero rips) play about 5 dB quieter than one-file songs, with the guitar
  // stem mixed hot: a player's guitar-like stem is kept at least 6 dB under the band (cut by 6 dB at most),
  // then the whole song is brought to one loudness (about -8.5 LUFS, moved between -4.5 and +8 dB).
  const pw = n => ch.lvl?.[n] || 0, sumPw = names => names.reduce((a, n) => a + pw(n), 0);
  const restPw = sumPw(Object.keys(ch.buffers).filter(n => !owned.has(n)));
  let total = restPw;
  for (const p of ps) {
    const own = sumPw(p.stemNames), over = restPw > 1e-5 && !['drums', 'bass'].includes(p.part) ? own / restPw / 10 ** -.6 : 1;
    p.trim = over > 1 ? Math.max(.5, 1 / Math.sqrt(over)) : 1;
    total += own * p.trim ** 2;
  }
  const norm = normFor(total);
  for (const p of ps) p.lvl.gain.value = norm * p.trim;
  back.gain.value = norm;
  G = {ch: true, noBeats: true, beats: ch.beats, spb: .5, T0, players: ps, back, backBase: norm, tracks: [], sources, runId, coop: coopOn(), band: .6, endT: prac ? prac.to + .4 : ch.duration, paused: false, lastT: 0, lastPresence: 0, hudKey: '', prac, mods, sections: secs, lyrics: ch.lyrics,
       time: perf => (smoothNow(perf) - T0) * rate + at0 - (s.offset || 0)};
  if (prac?.runs) notice(ps[0], prac.up ? (prac.rate >= 1 ? 'Full speed!' : `Faster: ${Math.round(prac.rate * 100)}%`) : `Last run: ${prac.last}% · best ${prac.top}%`);
  hudSections();
  $('g-title').textContent = G.auto ? `${s.title} · Watching` : prac ? `${s.title} · Practice at ${Math.round(rate * 100)}%` : mode === 'duo' ? `${s.title} · 2 players` : `${s.title} · ${ps[0].D.label}`;
  $('h-song').textContent = s.band ? `${s.title} — ${s.band}` : s.title;
  $('g-pause').hidden = true; $('g-board').hidden = !(mode === 'online' && room) || !!G.spec;   // a spectator's big panels carry the scores
  view('g-play');
  resize();
  presence({st: 'play', score: 0, combo: 0, pct: 0, run: runId, song: s.id});
  requestAnimationFrame(frame);
}

// ---------- Charting: one part of a song, four ways ----------
const frac = t => t - Math.floor(t);
const near = (x, v) => Math.abs(x - v) < .02;
const onBeat = t => near(frac(t), 0) || near(frac(t), 1);
const on8 = t => onBeat(t) || near(frac(t), .5) || near(frac(t), 2 / 3);   // shuffle off-beats sit on the triplet

function fitTrack(events, inst) {                            // move a part by octaves into the instrument's range
  if (!events.length) return events;
  const ms = events.flatMap(e => e.n), min = Math.min(...ms), max = Math.max(...ms), [lo, hi] = inst.range;
  let k = Math.round((lo + hi - min - max) / 24);
  while (min + 12 * k < lo && max + 12 * (k + 1) <= hi + 12) k++;
  while (max + 12 * k > hi && min + 12 * (k - 1) >= lo - 12) k--;
  return events.map(e => ({...e, n: e.n.map(m => m + 12 * k)}));
}
const partEvents = (a, part, inst) =>
  part === 'drums' ? a.drums : fitTrack(part === 'bass' ? a.bass.map(e => ({t: e.t, d: e.d, n: [e.m], v: e.v})) : a.lead, inst);

function chart(i, d, inst, part) {
  if (LIST[i].ch) return (LIST[i].ch.parts[part]?.[d] || []).map(g => ({...g, hit: null}));
  const a = arr(i), D = DIFFS[d], L = D.lanes, spb = 60 / a.bpm, sec = b => (b + COUNT) * spb;
  const out = [];
  if (part === 'drums') {
    const seen = {};
    for (const e of a.drums) {
      let lane = DRUM_LANE[e.p];
      const cym = lane === 2 || lane === 4, keeper = e.p === 'hhc' || e.p === 'ride' || e.p === 'hho';
      if (D.id === 'easy') { if (!onBeat(e.t) || (cym && e.p !== 'crash')) continue; lane = cym ? 2 : Math.min(lane, 1); }
      if (D.id === 'medium') { if (!on8(e.t) || keeper) continue; lane = cym ? 2 : lane; }
      if (D.id === 'hard' && (!on8(e.t) || (keeper && !onBeat(e.t)))) continue;
      const key = lane + ':' + Math.round(e.t * 48);
      if (seen[key]) continue;
      seen[key] = 1;
      out.push({beat: e.t, t: sec(e.t), lane, tail: 0, tailBeats: 0});
    }
  } else {
    const events = partEvents(a, part, inst);
    let lastT = -9;
    const kept = [];
    for (const e of events) {
      const gap = e.t - lastT;
      const ok = D.id === 'extreme' ? gap >= .12
        : D.id === 'hard' ? (on8(e.t) || e.d >= .5) && gap >= .24
        : D.id === 'medium' ? on8(e.t) && gap >= .32
        : (onBeat(e.t) || e.d >= 2) && gap >= .99;
      if (!ok) continue;
      const size = D.id === 'extreme' ? 3 : D.id === 'hard' && (onBeat(e.t) || e.d >= 1) ? 2 : D.id === 'medium' && e.d >= 1.5 ? 2 : 1;
      kept.push({t: e.t, d: e.d, n: e.n.slice(0, size)});
      lastT = e.t;
    }
    // Medium and Hard thin fast runs: drop every third note inside a run of quick notes
    if (D.id === 'medium' || D.id === 'hard') {
      const quick = D.id === 'hard' ? .51 : .76;
      for (let k = kept.length - 2; k > 0; k--) {
        if (k % 3 === 1 && kept[k].t - kept[k - 1].t < quick && kept[k + 1].t - kept[k].t < quick && kept[k].d < 1) kept.splice(k, 1);
      }
    }
    // lanes follow the melody: placed by pitch within each section, nudged so up stays up
    for (const s of a.sections) {
      const grp = kept.filter(e => e.t >= s.start && e.t < s.start + s.bars * 4);
      if (!grp.length) continue;
      const ps = grp.map(e => e.n[0]), lo = Math.min(...ps), hi = Math.max(...ps);
      let prevP = null, prevLane = 0;
      for (const e of grp) {
        const p = e.n[0];
        let lane = hi === lo ? Math.floor(L / 2) : Math.round((p - lo) / (hi - lo) * (L - 1));
        if (prevP !== null) {
          if (p > prevP && lane <= prevLane) lane = Math.min(L - 1, prevLane + 1);
          if (p < prevP && lane >= prevLane) lane = Math.max(0, prevLane - 1);
          if (p === prevP) lane = prevLane;
        }
        const base = Math.min(lane, L - e.n.length);
        e.n.forEach((m, k) => out.push({beat: e.t, t: sec(e.t), lane: base + k, tailBeats: e.d >= D.sus ? Math.max(.5, e.d - .25) : 0}));
        prevP = p; prevLane = lane;
      }
    }
    out.sort((x, y) => x.t - y.t || x.lane - y.lane);
    const next = {};                                         // a hold never runs into the next note in its lane
    for (let k = out.length - 1; k >= 0; k--) {
      const g = out[k];
      if (next[g.lane] !== undefined && g.beat + g.tailBeats > next[g.lane] - .25) g.tailBeats = Math.max(0, next[g.lane] - .25 - g.beat);
      if (g.tailBeats < .5) g.tailBeats = 0;
      next[g.lane] = g.beat;
    }
  }
  out.sort((x, y) => x.t - y.t || x.lane - y.lane);
  // Surge phrases: the opening of each chorus, the bridge and the back half of the solo
  const keys = new Set();
  for (const s of a.sections) {
    if (s.type === 'C' || s.type === 'B') keys.add(Math.floor(s.start / 16));
    if (s.type === 'S') keys.add(Math.floor((s.start + 16) / 16));
  }
  const count = {};
  for (const g of out) { const k = Math.floor(g.beat / 16); if (keys.has(k)) count[k] = (count[k] || 0) + 1; }
  const solos = a.sections.filter(sec => sec.type === 'S');
  for (const g of out) {
    const k = Math.floor(g.beat / 16), j = solos.findIndex(sec => g.beat >= sec.start && g.beat < sec.start + sec.bars * 4);
    g.surge = keys.has(k) && count[k] >= 3 ? k : null;
    g.solo = j >= 0 ? j : null;
    g.tail = (g.tailBeats || 0) * spb;
    g.hit = null;
  }
  return out;
}

// read-only hook for checking charts from the console
window.RockStage = {flags: () => G && {paused: G.paused, counting: !!G.counting, auto: !!G.auto, bent: !!G.players[0].bent, stems: G.players[0].srcs?.length || 0, detune: G.players[0].srcs?.[0]?.detune.value}, ghosts: () => G && G.ghosts && [...G.ghosts.values()].map(g => ({key: g.key, gems: g.gems.length, hit: g.gems.filter(x => x.hit && x.hit !== 'miss').length, miss: g.gems.filter(x => x.hit === 'miss').length, combo: g.stats.combo, pressed: g.pressed, queued: g.q.length})), state: () => ({preview: !!pv, prac: G && G.prac, t: G && songTime(performance.now()), endT: G && G.endT, cal: CAL, career, ach, recent, fav, sec: G && G.secShown}), cur: () => LIST[songIdx], chart: (i, d, id, part = 'lead') => chart(i, d, S.byId(id), part), songs: () => LIST.map(s => s.title), parse: files => chFromFiles(files), run: () => G && G.players.map(p => ({stats: p.stats, crowd: p.crowd, surge: p.surge, gems: p.gems, solos: p.solos, T0: G.T0})), pulse: () => G && {kick: G.kick, norm: G.backBase, lvl: G.players.map(p => [p.part, p.stemNames, p.trim, p.lvl?.gain.value]), beats: G.beats?.slice(8, 14), back: G.back?.gain.value, out: OUT.gain.value, limit: LIMIT.reduction, run: G.runId, startsAt: Date.now() + (G.T0 - ac.currentTime) * 1000}};

const ratings = {};
function rating(i, d, inst, part) {
  if (LIST[i].ch && LIST[i].ch.pending) return 1;               // not known until the chart loads
  const key = LIST[i].id + d + inst.id + part;
  if (ratings[key]) return ratings[key];
  const nps = chart(i, d, inst, part).length / songLen(i);
  return (ratings[key] = Math.max(1, Math.min(5, Math.round(nps / 1.1))));
}

// ---------- Song select and player setup ----------
const last = load('rock-last', {});
let songIdx = Math.max(0, LIST.findIndex(s => s.id === last.song));
let mode = 'solo';
const cfg = [
  {inst: S.inst.id, part: last.part || 'lead', diff: last.diff ?? 1},
  {inst: last.inst2 || 'drums', part: last.part2 || 'drums', diff: last.diff2 ?? 1}
];
const partOf = c => (S.byId(c.inst).drums ? 'drums' : c.part);
const view = id => { if (id !== 'g-menu') stopPreview(); ['g-menu', 'g-play', 'g-result'].forEach(x => { $(x).hidden = x !== id; }); };
const bestKey = (i, c) => `${LIST[i].id}|${c.inst}|${partOf(c)}|${DIFFS[c.diff].id}`;
const best = load('rock-best2', {});
// Favourites, the last 40 songs played, and what the player has done with each song over every level and part
const fav = load('rock-fav', {}), recent = load('rock-recent', []);
let showBy = load('rock-show', 'all'), prog = null;
const progOf = id => {
  if (!prog) {
    prog = new Map();
    for (const k in best) { const sid = k.split('|')[0], p = prog.get(sid) || {stars: 0, fc: false, score: 0}; p.stars = Math.max(p.stars, best[k].stars || 0); p.score = Math.max(p.score, best[k].score || 0); p.fc ||= !!best[k].fc; prog.set(sid, p); }
  }
  return prog.get(id);
};
const SHOW = {all: () => true, fav: s => fav[s.id], recent: s => recent.includes(s.id), new: s => !progOf(s.id), stars: s => (progOf(s.id)?.stars || 0) < 5, fc: s => !progOf(s.id)?.fc};
const touchRecent = id => { const k = recent.indexOf(id); if (k >= 0) recent.splice(k, 1); recent.unshift(id); recent.length = Math.min(recent.length, 40); save('rock-recent', recent); };
const players = () => (mode === 'duo' ? [cfg[0], cfg[1]] : [cfg[0]]);
const needed = () => {
  if (LIST[songIdx].ch) return [];
  const a = arr(songIdx), list = players().map(c => S.byId(c.inst));
  list.push(S.byId('bass'), S.byId('guitar'), S.byId('drums'));
  if (a.rhythmInst) list.push(S.byId(a.rhythmInst));
  return [...new Set(list)];
};
const instOptions = sel => S.INST.filter(x => !x.hidden).map(x => `<option value="${x.id}"${x.id === sel ? ' selected' : ''}>${x.title}</option>`).join('');
const chPartOptions = (c, s) => Object.keys(s.ch.parts)
  .map(k => `<option value="${k}"${chPartOf(c, s) === k ? ' selected' : ''}>${PART_LABEL[k]}</option>`).join('');
const partOptions = c => [['lead', 'Lead'], ['bass', 'Bass line'], ['drums', 'Drum part']]
  .map(([v, l]) => `<option value="${v}"${partOf(c) === v ? ' selected' : ''}>${l}</option>`).join('');

function menu() {
  stopRun();
  setRun = null;
  view('g-menu');
  $('g-title').textContent = 'Rock stage';
  renderSongs();
  $('g-songs').querySelector('[aria-current=true]')?.scrollIntoView({block: 'nearest'});   // back from a song: show where you were
  detail();
  loadWatch();
  presence({st: 'lobby'});
}
// A cover for every song: the album art when there is one, otherwise a plain tile with a note
// Two strong colours from a song's cover, for the stage lights and the glow behind the cover in the menu.
// The picture is shrunk to 24 x 24 and its pixels are sorted into 12 hues, each counted by how vivid it is.
function palette(s) {
  if (s.pal !== undefined || !s.art) return;
  s.pal = null;
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas'), n = c.width = c.height = 24, x = c.getContext('2d', {willReadFrequently: true});
    let d;
    try { x.drawImage(img, 0, 0, n, n); d = x.getImageData(0, 0, n, n).data; } catch { return; }
    const bins = Array.from({length: 12}, () => [0, 0, 0, 0]);
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx ? (mx - mn) / mx : 0, w = sat * sat * mx / 255;
      if (w < .05) continue;                                 // greys and near-blacks say nothing about the cover's colour
      const h = mx === r ? ((g - b) / (mx - mn) + 6) % 6 : mx === g ? (b - r) / (mx - mn) + 2 : (r - g) / (mx - mn) + 4, k = bins[Math.floor(h * 2) % 12];
      k[0] += w; k[1] += r * w; k[2] += g * w; k[3] += b * w;
    }
    const order = bins.map((k, i) => [k[0], i]).sort((a, b) => b[0] - a[0]), top = order[0];
    if (top[0] < 8) return;                                  // a grey cover: keep the usual lights
    const far = order.find(([w, i]) => w > top[0] * .15 && Math.min(Math.abs(i - top[1]), 12 - Math.abs(i - top[1])) >= 2) || top;
    const hex = ([w, i]) => { const k = bins[i], f = 235 / (Math.max(k[1], k[2], k[3]) / w); return '#' + [1, 2, 3].map(j => Math.round(Math.min(255, k[j] / w * f)).toString(16).padStart(2, '0')).join(''); };
    s.pal = [hex(top), hex(far)];
    if (LIST[songIdx] === s) $('g-menu').style.setProperty('--glow', s.pal[0]);
  };
  img.src = s.art;
}
function cover(s, big) {
  const el = document.createElement('span');
  el.className = big ? 'cover big' : 'cover';
  if (s.art) {
    const img = document.createElement('img');
    img.src = s.art; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
    el.append(img);
  } else {
    el.classList.add('blank');
    el.textContent = '♪';
  }
  return el;
}
// The song panel's tabs: Play, Practice, Challenges, Settings. The Play button stays below them all.
let tab = 'play';
function showTab(t) {
  tab = t;
  for (const b of $('d-tabs').children) b.setAttribute('aria-pressed', b.dataset.tab === tab);
  for (const p of document.querySelectorAll('.tabp')) p.hidden = p.dataset.tab !== tab;
}
$('d-tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) showTab(b.dataset.tab); });
// Language: English, or Portuguese through i18n.js, which translates the page as it is drawn; switching reloads
$('d-lang').value = load('rock-lang', 'en');
$('d-lang').addEventListener('change', e => { save('rock-lang', e.target.value); location.reload(); });
// Search and sort only change what the list shows; LIST keeps its order (song numbers stay valid)
const sortNow = () => sortBy;
let query = '', sortBy = load('rock-sort2', 'band'), catBy = load('rock-cat', 'all'), yearBy = load('rock-year', 'all');   // Band A–Z, all songs, unless the player picks
function visibleOrder() {
  const q = query.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const text = s => (s.band + ' ' + s.title).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const order = LIST.map((s, i) => i).filter(i => (!q || text(LIST[i]).includes(q)) && (catBy === 'all' || (catBy.startsWith('g:') ? LIST[i].genre === catBy.slice(2) : LIST[i].cat === catBy))
    && (yearBy === 'all' || Math.floor(LIST[i].year / 10) * 10 === +yearBy) && SHOW[showBy](LIST[i]));
  if (showBy === 'recent') return order.sort((a, b) => recent.indexOf(LIST[a].id) - recent.indexOf(LIST[b].id));   // newest first, no headers
  const cmp = (a, b) => a.localeCompare(b, undefined, {sensitivity: 'base'});
  if (sortBy === 'band') order.sort((a, b) => cmp(LIST[a].band, LIST[b].band) || cmp(LIST[a].title, LIST[b].title));
  if (sortBy === 'title') order.sort((a, b) => cmp(LIST[a].title, LIST[b].title) || cmp(LIST[a].band, LIST[b].band));
  if (sortBy === 'length') order.sort((a, b) => songLen(a) - songLen(b));
  if (sortBy === 'new') order.sort((a, b) => (LIST[b].added || 0) - (LIST[a].added || 0));
  if (sortBy === 'score') order.sort((a, b) => (progOf(LIST[b].id)?.score || 0) - (progOf(LIST[a].id)?.score || 0));
  return order;
}
function renderSongs() {
  renderDaily();
  const list = $('g-songs');
  list.innerHTML = '';
  const order = visibleOrder();
  $('s-count').textContent = `${order.length} of ${LIST.length} songs`;
  if (!order.length) { const li = document.createElement('li'); li.className = 'none'; li.textContent = 'No song matches that search and those filters.'; list.append(li); }
  const sortBy = showBy === 'recent' ? 'default' : sortNow();
  // Band A–Z: each band gets one header (its album art, name, song count) with its songs under it
  const grouped = sortBy === 'band', bandOf = s => s.band.trim().toLowerCase(), groups = new Map();
  const mastery = new Map();                                 // band -> [songs, 5-starred], over the whole library whatever the filters show
  if (grouped) for (const s of LIST) { const m = mastery.get(bandOf(s)) || [0, 0]; m[0]++; if ((progOf(s.id)?.stars || 0) >= 5) m[1]++; mastery.set(bandOf(s), m); }
  if (grouped) for (const i of order) {
    const g = groups.get(bandOf(LIST[i])) || {n: 0, art: null};
    g.n++; g.art ||= LIST[i].art; groups.set(bandOf(LIST[i]), g);
  }
  let letter = '', band = null;
  const rowPart = cfg[0].chPart || {lead: 'guitar', bass: 'bass', drums: 'drums'}[cfg[0].part] || 'guitar';
  order.forEach(i => {
    const s = LIST[i];
    if (grouped && bandOf(s) !== band) {
      band = bandOf(s);
      const g = groups.get(band), h = document.createElement('li'), nm = document.createElement('b'), n = document.createElement('span');
      h.className = 'band';
      h.append(cover({...s, art: g.art}));
      nm.textContent = s.band; nm.setAttribute('data-raw', ''); const m = mastery.get(band);
      n.textContent = `${g.n} song${g.n > 1 ? 's' : ''}${m[1] ? (m[1] === m[0] && m[0] >= 3 ? ' · 👑 mastered' : ` · ${m[1]} of ${m[0]} with 5 stars`) : ''}`;
      h.append(nm, n); list.append(h);
    } else if (sortBy === 'title') {                           // A, B, C… headers by song title
      const k = (s.title.trim()[0] || '#').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const L = /[A-Z]/.test(k) ? k : '#';
      if (L !== letter) { letter = L; const h = document.createElement('li'); h.className = 'letter'; h.textContent = L; list.append(h); }
    }
    const li = document.createElement('li'), b = document.createElement('button');
    b.className = grouped ? 'song in-band' : 'song'; b.dataset.i = i; b.setAttribute('aria-current', i === songIdx);
    const t = document.createElement('b'), sp = document.createElement('span'), em = document.createElement('em');
    t.textContent = s.title;                                   // imported titles come from files: text only
    t.setAttribute('data-raw', '');                            // and never translated
    sp.textContent = grouped ? (s.ch ? fmt(songLen(i)) : `${fmt(songLen(i))} · ${s.bpm} bpm`) : `${s.band} · ${fmt(songLen(i))} · ${s.ch ? 'Clone Hero chart' : s.bpm + ' bpm'}`;
    // how hard: the charter's own rating for your part on recorded songs (0-6), the note density on the others
    const dv = s.ch ? (s.diffs ? s.diffs[rowPart] ?? s.diffs.guitar : null) : rating(i, cfg[0].diff, S.byId(cfg[0].inst), partOf(cfg[0]));
    if (dv != null) {
      const dots = document.createElement('i'), n = Math.max(1, Math.min(5, dv));
      dots.className = 'dots'; dots.textContent = '●'.repeat(n) + '○'.repeat(5 - n); dots.title = `Difficulty ${n} of 5`;
      sp.append(' · ', dots);
    }
    const bk = best[bestKey(i, cfg[0])];
    em.textContent = (fav[s.id] ? '♥ ' : '') + (bk ? starText(bk.stars) : '');
    const txt = document.createElement('span');
    txt.className = 'song-text';
    txt.append(t, sp);
    if (grouped) b.append(txt, em); else b.append(cover(s), txt, em);
    li.append(b); list.append(li);
  });
}
// band and letter headers stick just under the search bar, which grows to two rows on narrow screens
new ResizeObserver(() => $('g-songs').style.setProperty('--sbar', $('s-bar').offsetHeight + 'px')).observe($('s-bar'));
let searchTimer = null;
$('s-q').addEventListener('input', e => { clearTimeout(searchTimer); searchTimer = setTimeout(() => { query = e.target.value; renderSongs(); }, 90); });
$('s-sort').value = sortBy;
$('s-cat').value = catBy;
$('s-cat').addEventListener('change', e => { catBy = e.target.value; save('rock-cat', catBy); renderSongs(); });
$('s-year').addEventListener('change', e => { yearBy = e.target.value; save('rock-year', yearBy); renderSongs(); });
$('s-show').value = SHOW[showBy] ? showBy : (showBy = 'all');
$('s-show').addEventListener('change', e => { showBy = e.target.value; save('rock-show', showBy); renderSongs(); });
$('s-rand').addEventListener('click', () => {
  const order = visibleOrder().filter(i => i !== songIdx);
  if (!order.length) return;
  songIdx = order[Math.floor(Math.random() * order.length)];
  detail(); loadWatch();
  $('g-songs').querySelector('[aria-current=true]')?.scrollIntoView({block: 'center'});
});
$('d-fav').addEventListener('click', () => {
  const id = LIST[songIdx].id;
  if (fav[id]) delete fav[id]; else fav[id] = 1;
  save('rock-fav', fav); renderSongs(); detail();
  if (Object.keys(fav).length >= 10) unlock('fav10');
});
$('d-preview').checked = !!load('rock-preview', true);
$('d-preview').addEventListener('change', e => { pvOn = e.target.checked; save('rock-preview', pvOn); if (pvOn) startPreview(LIST[songIdx]); else stopPreview(); });
$('s-sort').addEventListener('change', e => { sortBy = e.target.value; save('rock-sort2', sortBy); renderSongs(); $('g-songs').querySelector('[aria-current=true]')?.scrollIntoView({block: 'nearest'}); });
// move to the next or previous song among those shown
function stepSong(dir) {
  const order = visibleOrder();
  if (!order.length) return;
  const at = order.indexOf(songIdx);
  songIdx = order[at < 0 ? 0 : (at + dir + order.length) % order.length];
  detail(); loadWatch();
  $('g-songs').querySelector('[aria-current=true]')?.scrollIntoView({block: 'nearest'});
}
function detail() {
  const vm = mode === 'video';
  ['solo', 'duo', 'online', 'video'].forEach(m => $('m-' + m).setAttribute('aria-pressed', m === mode));
  for (const b of $('d-tabs').children) b.hidden = (b.dataset.tab === 'practice' && (vm || mode === 'online')) || (b.dataset.tab === 'challenges' && vm);
  if ($('d-tabs').querySelector(`[data-tab="${tab}"]`).hidden) showTab('play');
  $('d-fav').hidden = $('d-mods').hidden = vm;
  $('g-songs').hidden = vm; $('g-importbox').hidden = vm; $('v-list').hidden = !vm; $('v-panel').hidden = !vm;
  $('p1-pair').hidden = vm; $('p1-who').hidden = vm;
  if (vm) { $('p2').hidden = true; $('g-online').hidden = true; $('d-remove').hidden = true; $('d-prac').hidden = true; $('d-hist').replaceChildren(); renderSet(); detailVideo(); return; }
  const s = LIST[songIdx], c = cfg[0], inst = S.byId(c.inst);
  $('d-cover').replaceChildren(cover(s, true));
  $('g-menu').style.setProperty('--art', s.art ? `url("${s.art}")` : 'none');
  palette(s); backdrop(s);
  $('d-info').textContent = [s.album, s.year || '', s.genreRaw, s.charter && `chart by ${s.charter}`].filter(Boolean).join(' · ');
  $('g-menu').style.setProperty('--glow', s.pal ? s.pal[0] : 'transparent');
  $('d-title').textContent = s.title;
  $('d-band').textContent = s.band;
  $('d-fav').textContent = fav[s.id] ? '♥ In your favorites' : '♡ Add to favorites'; $('d-fav').setAttribute('aria-pressed', !!fav[s.id]);
  $('d-meta').textContent = s.ch
    ? `${fmt(songLen(songIdx))} · ${FEELS.clonehero} · ${s.ch.pending ? (s.ch.error ? 'the chart couldn’t load' : 'loading the chart…') : 'parts: ' + Object.keys(s.ch.parts).map(k => PART_LABEL[k]).join(', ')}`
    : `${fmt(songLen(songIdx))} · ${s.bpm} bpm${s.imported ? '' : ' · key of ' + s.key} · ${FEELS[s.feel]}`;
  $('d-inst').parentElement.hidden = !!s.ch;
  $('ch-sync').hidden = !s.ch;
  if (s.ch) { $('ch-offset').value = s.offset || 0; $('ch-off').textContent = `${Math.round((s.offset || 0) * 1000)} ms`; }
  const secs = s.ch && !s.ch.pending && mode === 'solo' ? s.ch.sections : null;
  $('d-prac').hidden = !secs; $('pr-none').hidden = !!secs;
  if (secs && $('d-prac').dataset.song !== s.id) {            // filled once per song, so a choice survives a redraw
    $('d-prac').dataset.song = s.id;
    for (const id of ['pr-from', 'pr-to']) $(id).replaceChildren(...secs.map((x, i) => new Option(`${fmt(x.t)} · ${x.name}`, i)));
  }
  renderSet();
  $('d-mods-note').textContent = mode === 'online' ? 'Song speed stays normal online.' : s.ch ? '' : 'Song speed works on recorded songs only.';
  $('d-remove').hidden = !s.imported || !!s.local;
  $('d-diffs').innerHTML = DIFFS.map((D, d) => {
    const b = best[bestKey(songIdx, {...c, diff: d})], r = rating(songIdx, d, inst, s.ch ? chPartOf(c, s) : partOf(c));
    return `<button role="radio" data-d="${d}" aria-checked="${d === c.diff}"><b>${D.label}</b><span class="dots">${'●'.repeat(r)}${'○'.repeat(5 - r)}</span><span>${b ? starText(b.stars) + ' · ' + b.score.toLocaleString() : 'Not played'}</span></button>`;
  }).join('');
  histLine();
  const fr = Object.entries(friends[s.id] || {}).sort((a, b) => b[1].score - a[1].score).slice(0, 3);
  $('d-friends').hidden = !fr.length;
  $('d-friends').replaceChildren(...(fr.length ? [Object.assign(document.createElement('span'), {textContent: 'Friends’ best:'}),
    ...fr.map(([n, f]) => { const b = document.createElement('b'); b.setAttribute('data-raw', ''); b.textContent = `${n} ${f.score.toLocaleString()} ${'★'.repeat(f.stars)}`; return b; })] : []));
  $('d-inst').innerHTML = instOptions(c.inst);
  $('d-part').innerHTML = s.ch ? chPartOptions(c, s) : partOptions(c);
  $('d-part').disabled = !s.ch && inst.drums;
  $('p2').hidden = mode !== 'duo';
  $('p2-inst').innerHTML = instOptions(cfg[1].inst);
  $('p2-part').innerHTML = s.ch ? chPartOptions(cfg[1], s) : partOptions(cfg[1]);
  $('p2-part').disabled = !s.ch && S.byId(cfg[1].inst).drums;
  $('p2-inst').parentElement.hidden = !!s.ch;
  $('p2-diff').value = cfg[1].diff;
  $('g-online').hidden = mode !== 'online';
  $('d-team-label').hidden = !(mode === 'duo' || mode === 'online');
  const names = set => set.lanes.map(keyName).join(' ');
  $('d-keys').textContent = mode === 'duo'
    ? `Player 1: ${names(BINDS.p1)}, boost ${keyName(BINDS.p1.boost)} · Player 2: ${names(BINDS.p2)}, boost ${keyName(BINDS.p2.boost)} · ${keyName(BINDS.pause)} pauses · change them in Controls`
    : `Keys: ${names(BINDS.solo)} (or tap the lanes) · ${keyName(BINDS.solo.boost)}: boost · ${keyName(BINDS.pause)}: pause · change them in Controls${mode === 'online' ? ' · 1 2 3 4 send 🔥 👏 😂 😱 to the room' : ''}`;
  $('d-play').textContent = mode === 'online' && room ? 'Start for everyone in the room' : 'Play';
  $('g-songs').querySelectorAll('.song').forEach(b => b.setAttribute('aria-current', +b.dataset.i === songIdx));
  save('rock-last', {song: s.id, part: cfg[0].part, diff: cfg[0].diff, inst2: cfg[1].inst, part2: cfg[1].part, diff2: cfg[1].diff});
  presence({inst: S.byId(cfg[0].inst).title, diff: DIFFS[cfg[0].diff].label});
}
let watch = null;
function loadWatch() {
  clearInterval(watch);
  if (pv && (pv.song !== LIST[songIdx] || mode === 'video')) stopPreview();
  if (mode === 'video') { $('d-play').disabled = !videos[vIdx]?.chart; $('d-load').textContent = ''; return; }
  const sel = LIST[songIdx];
  if (sel.ch && sel.ch.pending && sel.ch.error) { $('d-play').disabled = true; $('d-load').textContent = 'This song’s chart couldn’t load. Check your connection and pick it again.'; sel.ch.error = false; return; }
  if (sel.ch && sel.ch.pending && !sel.ch.error) {
    $('d-play').disabled = true;
    $('d-load').textContent = 'Loading the chart…';
    chResolve(sel).then(() => { if (LIST[songIdx] === sel) { detail(); loadWatch(); } });
    return;
  }
  if (sel.ch) {
    $('d-play').disabled = !sel.ch.buffers;
    $('d-load').textContent = sel.ch.buffers ? '' : 'Loading the song’s audio…';
    chDecode(sel).then(() => {
      if (LIST[songIdx] !== sel) return;
      const miss = sel.ch.missing || [];
      $('d-play').disabled = !!sel.ch.error || !sel.ch.buffers;
      $('d-load').textContent = sel.ch.error ? 'This browser can’t play the song’s audio files (try Chrome or Edge).'
        : miss.length ? `Some of this song’s tracks didn’t load (${miss.join(', ')}). Pick the song again to retry.` : '';
      if (sel.ch.buffers) { detail(); startPreview(sel); }   // a failed load waits for the player to pick the song again
    });
    return;
  }
  const tick = () => {
    const list = needed();
    list.forEach(S.load);
    const ready = list.every(S.isLoaded);
    $('d-play').disabled = !ready;
    $('d-load').textContent = ready ? '' : `Getting the band ready… ${list.filter(S.isLoaded).length} of ${list.length} instruments`;
    if (ready) clearInterval(watch);
  };
  tick();
  watch = setInterval(tick, 300);
}
$('g-songs').addEventListener('click', e => {
  const b = e.target.closest('.song');
  if (!b) return;
  if (+b.dataset.i === songIdx && e.detail > 1) { if (!$('d-play').disabled) startPressed(); return; }   // double-click plays once the song has loaded
  songIdx = +b.dataset.i; detail(); loadWatch();
});
$('d-diffs').addEventListener('click', e => { const b = e.target.closest('[data-d]'); if (b) { cfg[0].diff = +b.dataset.d; detail(); renderSongs(); } });
$('d-inst').addEventListener('change', e => {
  cfg[0].inst = e.target.value;
  S.select(e.target.value); S.pause(true);
  $('g-inst').textContent = S.inst.title;
  detail(); renderSongs(); loadWatch();
});
$('d-part').addEventListener('change', e => { if (LIST[songIdx].ch) cfg[0].chPart = e.target.value; else cfg[0].part = e.target.value; detail(); renderSongs(); });
$('p2-inst').addEventListener('change', e => { cfg[1].inst = e.target.value; detail(); loadWatch(); });
$('p2-part').addEventListener('change', e => { if (LIST[songIdx].ch) cfg[1].chPart = e.target.value; else cfg[1].part = e.target.value; detail(); });
$('ch-offset').addEventListener('input', e => {
  const s = LIST[songIdx];
  if (!s.ch) return;
  s.offset = +e.target.value; $('ch-off').textContent = `${Math.round(s.offset * 1000)} ms`;
});
$('p2-diff').addEventListener('change', e => { cfg[1].diff = +e.target.value; detail(); });
for (const m of ['solo', 'duo', 'online', 'video']) $('m-' + m).addEventListener('click', () => { mode = m; detail(); loadWatch(); if (m === 'online') connectRoom(); });
$('d-play').addEventListener('click', () => startPressed());
$('d-nofail').checked = load('rock-nofail', false);
$('d-nofail').addEventListener('change', e => save('rock-nofail', e.target.checked));
$('d-remove').addEventListener('click', () => {
  const s = LIST[songIdx];
  if (!s.imported) return;
  const k = store.findIndex(r => r.id === s.id);
  if (k >= 0) { store.splice(k, 1); save('rock-midi', store); }
  if (s.ch) idbDel(s.id).catch(() => {});
  LIST.splice(songIdx, 1);
  songIdx = 0; renderSongs(); detail(); loadWatch();
});
$('games-btn').addEventListener('click', () => {
  if (!load('rock-tutor', false) && !Object.keys(best).length && !invited) setTimeout(tutorOpen, 300);   // a new player's first visit
  S.pause(true); S.resume();
  cfg[0].inst = S.inst.id;
  $('game').hidden = false;
  $('g-inst').textContent = S.inst.title;
  menu();
  $('g-songs').querySelector('[aria-current=true]')?.scrollIntoView({block: 'nearest'});
});
function close() { stopRun(); stopPreview(); clearInterval(watch); $('game').hidden = true; S.pause(false); presence({st: 'away'}); }
$('g-close').addEventListener('click', close);
$('r-retry').addEventListener('click', again);
// ---------- Setlist: queued songs play one after another, with one total at the end ----------
const setlist = load('rock-setlist', []);
let setRun = null;                                           // {ids, i, rows} while a setlist is being played
function again() { if (setRun) { setRun.i++; playSet(); } else startPressed(); }
function renderSet() {
  const songs = setlist.map(id => LIST.find(s => s.id === id)).filter(Boolean), off = mode === 'video' || mode === 'online';
  $('d-set-add').hidden = off; $('d-set').hidden = off || !songs.length;
  $('d-set-add').textContent = setlist.includes(LIST[songIdx].id) ? '✓ In the setlist' : '＋ Add to the setlist';
  $('set-head').textContent = `Setlist · ${songs.length} song${songs.length > 1 ? 's' : ''} · ${fmt(songs.reduce((a, x) => a + songLen(LIST.indexOf(x)), 0))}`;
  $('set-list').replaceChildren(...songs.map(x => {
    const li = document.createElement('li'), b = document.createElement('button');
    li.textContent = `${x.title} — ${x.band} `;               // names come from files: text only
    b.textContent = '×'; b.dataset.id = x.id; b.setAttribute('aria-label', `Remove ${x.title} from the setlist`);
    li.append(b);
    return li;
  }));
}
// each song loads when its turn comes: only one song's audio fits in memory
async function playSet() {
  const run = setRun, idx = LIST.findIndex(x => x.id === run.ids[run.i]), btns = [$('set-play'), $('r-retry')];
  btns.forEach(b => { b.disabled = true; });
  $('r-retry').textContent = 'Loading the next song…'; $('d-load').textContent = 'Loading the setlist…';
  let ok = idx >= 0;
  if (ok) {
    songIdx = idx; detail();
    if (LIST[idx].ch) ok = await prepare(LIST[idx]);
    else {
      needed().forEach(S.load);
      for (let i = 0; i < 80 && !needed().every(S.isLoaded); i++) await new Promise(r => setTimeout(r, 250));
      ok = needed().every(S.isLoaded);
    }
  }
  btns.forEach(b => { b.disabled = false; });
  $('d-load').textContent = '';
  if (setRun !== run) return;                                // the player left while it loaded
  if (ok) play();
  else if (run.i + 1 < run.ids.length) { run.i++; playSet(); }   // a song that won't load is skipped
  else menu();
}
$('d-set-add').addEventListener('click', () => {
  const id = LIST[songIdx].id, k = setlist.indexOf(id);
  if (k >= 0) setlist.splice(k, 1); else setlist.push(id);
  save('rock-setlist', setlist); renderSet();
  if (setlist.length >= 1 && k < 0) $('d-set').scrollIntoView({block: 'nearest'});
});
$('set-list').addEventListener('click', e => {
  const id = e.target.dataset?.id;
  if (!id) return;
  setlist.splice(setlist.indexOf(id), 1); save('rock-setlist', setlist); renderSet();
});
$('set-clear').addEventListener('click', () => { setlist.length = 0; save('rock-setlist', setlist); renderSet(); });
$('set-play').addEventListener('click', () => {
  const ids = setlist.filter(id => LIST.some(s => s.id === id));
  if (!ids.length) return;
  if (mode !== 'duo') mode = 'solo';
  setRun = {ids, i: 0, rows: []};
  playSet();
});
$('r-songs').addEventListener('click', menu);
$('p-resume').addEventListener('click', () => pause(false));
$('p-restart').addEventListener('click', () => (G && G.video ? playVideo(G.record) : G && G.auto ? watchSong() : G && G.prac ? playCH(.6, null, G.prac) : play()));
$('d-watch').addEventListener('click', () => { if (!$('d-play').disabled) watchSong(); });
$('r-players').addEventListener('click', e => { const b = e.target.closest('[data-sec]'); if (b) startPractice(+b.dataset.sec, +b.dataset.sec); });
$('pr-start').addEventListener('click', () => startPractice(+$('pr-from').value, +$('pr-to').value));
$('pr-from').addEventListener('change', e => { if (+$('pr-to').value < +e.target.value) $('pr-to').value = e.target.value; });
$('p-quit').addEventListener('click', menu);

// ---------- MIDI import ----------
let pending = null;
$('i-file').addEventListener('change', async e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  $('i-msg').textContent = '';
  try {
    const buf = await f.arrayBuffer(), mid = parseMidi(buf), parts = midiParts(mid);
    if (!parts.length) throw new Error('No notes were found in this file.');
    const lead = guessLead(parts);
    pending = {buf, mid, parts};
    $('i-title').value = f.name.replace(/\.(mid|midi)$/i, '').slice(0, 60);
    const opt = (sel, none) => (none ? '<option value="-1">None</option>' : '') + parts.map((g, i) => (g.drums ? '' : `<option value="${i}"${i === sel ? ' selected' : ''}></option>`)).join('');
    $('i-lead').innerHTML = opt(lead, false);
    $('i-bass').innerHTML = opt(guessBass(parts, lead), true);
    for (const id of ['i-lead', 'i-bass']) {                // track names come from the file: text only
      [...$(id).options].forEach(o => { const g = parts[+o.value]; if (g) o.textContent = `${g.name} · ${g.notes.length} notes`; });
    }
    $('i-panel').hidden = false;
  } catch (err) {
    $('i-msg').textContent = err.message || 'This file could not be read.';
  }
});
$('i-cancel').addEventListener('click', () => { pending = null; $('i-panel').hidden = true; });
$('i-add').addEventListener('click', () => {
  if (!pending) return;
  const rec = {id: 'midi-' + Date.now().toString(36), title: ($('i-title').value.trim() || 'Imported song').slice(0, 60),
    data: b64(pending.buf), lead: +$('i-lead').value, bass: +$('i-bass').value};
  if (!addImported(rec)) { $('i-msg').textContent = 'That track has no notes to play. Pick another lead track.'; return; }
  store.unshift(rec);
  $('i-msg').textContent = save('rock-midi', store) ? 'Added. It is saved in this browser.' : 'Added for this visit (this browser could not save it).';
  pending = null; $('i-panel').hidden = true;
  songIdx = 0; renderSongs(); detail(); loadWatch();
});

// ---------- A run ----------
let G = null;      // the song being played and everyone playing it

function makePlayer(k, c, a, layout) {
  const inst = S.byId(c.inst), part = partOf(c), D = DIFFS[c.diff];
  const gems = chart(songIdx, c.diff, inst, part);
  if (MODS.mirror) for (const g of gems) g.lane = D.lanes - 1 - g.lane;
  const bus = ac.createGain();
  bus.connect(OUT);
  const dest = part === 'drums' ? bus : inst.id === 'guitar' ? S.drive(bus, .55).input : inst.synth === 'triangle' ? S.tri(bus) : bus;
  const theremin = part !== 'drums' && inst.synth === 'theremin' ? S.theremin(bus) : null;
  linkChords(gems);
  const byLane = Array.from({length: D.lanes}, () => []);
  gems.forEach(g => byLane[g.lane].push(g));
  const phrases = {};
  for (const g of gems) if (g.surge !== null) (phrases[g.surge] ||= {total: 0, hit: 0, broken: false}).total++;
  return {
    k, c, inst, part, D, gems, byLane, ptr: byLane.map(() => 0), vis: 0, phrases, layout, bus, dest, theremin,
    stem: partEvents(a, part, inst), base: gems.reduce((s, g) => s + 50 + g.tailBeats * 25, 0),
    holding: Array(5).fill(null), pressed: Array(5).fill(false), flash: Array(5).fill(0), sparks: [],
    stats: {score: 0, combo: 0, max: 0, perfect: 0, great: 0, good: 0, miss: 0, over: 0, surges: 0},
    crowd: .6, surge: 0, surgeOn: false, muted: false, failed: false, note: null, geo: null
  };
}

function play(delay = .4, runId = null) {
  if (LIST[songIdx].ch) { playCH(runId ? delay : 1.5, runId); return; }
  stopRun();
  touchRecent(LIST[songIdx].id);
  const a = arr(songIdx), spb = 60 / a.bpm;
  S.resume();
  const layouts = layoutsFor(mode);
  const ps = players().map((c, k) => makePlayer(k, c, a, layouts[k]));
  const back = ac.createGain();
  back.connect(OUT);
  back.gain.value = .55;
  const amp = S.drive(back, .7);
  const T0 = ac.currentTime + Math.max(.4, delay);
  const at = beat => T0 + (beat + COUNT) * spb;
  for (let k = 0; k < COUNT; k++) S.click(at(k - COUNT), k === 0, back);
  const tracks = [];
  // each player's own part, muted while they miss
  for (const p of ps) {
    tracks.push({ev: p.stem, i: 0, fn: (e, when, idx) => {
      if (p.failed) return;
      if (p.part === 'drums') { S.pad(e.p, e.v, when, p.dest); return; }
      if (p.theremin) {
        p.theremin.freq(440 * 2 ** ((e.n[e.n.length - 1] - 69) / 12), when);
        p.theremin.level(.55, when, .02);
        const nx = p.stem[idx + 1], end = when + e.d * spb;
        if (!nx || at(nx.t) > end + .05) p.theremin.level(0, end, .05);
        return;
      }
      for (const m of e.n) S.note(p.inst, m, (e.v || .8) * (e.n.length > 1 ? .85 : 1), when, e.d * spb, p.dest);
    }});
  }
  // the band fills in every part nobody is playing
  const has = part => ps.some(p => p.part === part);
  const bassInst = S.byId('bass'), gtr = S.byId('guitar'), rInst = a.rhythmInst ? S.byId(a.rhythmInst) : gtr;
  const rDest = a.rhythmInst ? back : amp.input;
  tracks.push({ev: a.rhythm, i: 0, fn: (e, when) => { for (const m of e.n) S.note(rInst, m, e.v, when, e.d * spb, rDest); }});
  if (!has('bass')) tracks.push({ev: a.bass, i: 0, fn: (e, when) => S.note(bassInst, e.m, e.v * .9, when, e.d * spb, back)});
  if (!has('drums')) tracks.push({ev: a.drums, i: 0, fn: (e, when) => S.pad(e.p, e.v, when, back)});
  if (!has('lead')) tracks.push({ev: a.lead, i: 0, fn: (e, when) => { for (const m of e.n) S.note(gtr, m, .6, when, e.d * spb, amp.input); }});

  G = {a, spb, T0, players: ps, back, backBase: .55, tracks, runId, coop: coopOn(), band: .6, endT: (a.beats + COUNT) * spb + 2.5, paused: false, lastT: 0, lastPresence: 0, hudKey: '', mods: {win: OPT.win, mirror: MODS.mirror, hidden: MODS.hidden, sudden: MODS.sudden, speed: 1}, time: perf => smoothNow(perf) - T0};
  G.timer = setInterval(schedule, 25);
  hudSections();
  schedule();
  const s = LIST[songIdx];
  $('g-title').textContent = G.auto ? `${s.title} · Watching` : mode === 'duo' ? `${s.title} · 2 players` : `${s.title} · ${ps[0].D.label}`;
  $('h-song').textContent = `${s.title} — ${s.band}`;
  $('g-pause').hidden = true;
  $('g-board').hidden = !(mode === 'online' && room) || !!G.spec;   // a spectator's big panels carry the scores
  view('g-play');
  resize();
  presence({st: 'play', score: 0, combo: 0, pct: 0, run: runId, song: s.id});
  requestAnimationFrame(frame);
}

// Lookahead scheduler: queue every event in the next quarter second on the audio clock
function schedule() {
  if (!G) return;
  const horizon = ac.currentTime + .25;
  for (const tr of G.tracks) {
    while (tr.i < tr.ev.length) {
      const e = tr.ev[tr.i], when = G.T0 + (e.t + COUNT) * G.spb;
      if (when > horizon) break;
      if (when >= ac.currentTime - .02) tr.fn(e, when, tr.i);
      tr.i++;
    }
  }
}

function stopRun() {
  clockOff = null;
  $('g-count').hidden = true;
  if (!G) return;
  clearTimeout(G.cd);
  clearInterval(G.timer);
  if (G.video) {
    if (G.record) saveRecording();
    try { G.yt?.destroy?.(); } catch {}
    $('g-video').innerHTML = ''; $('g-play').classList.remove('with-video');
    G = null;
    return;
  }
  const t = ac.currentTime, buses = [G.back, ...G.players.map(p => p.bus)];
  (G.sources || []).forEach(x => { try { x.stop(t + .3); } catch {} });
  for (const b of buses) { b.gain.cancelScheduledValues(t); b.gain.setTargetAtTime(0, t, .08); }
  G.players.forEach(p => p.theremin && p.theremin.stop(t));
  setTimeout(() => buses.forEach(b => b.disconnect()), 1500);
  if (ac.state === 'suspended') ac.resume();
  G = null;
}

// CAL: one delay for every song, for speakers and headsets that play late (Bluetooth). Positive = notes arrive later.
let CAL = +load('rock-cal', 0) || 0;
const songTime = perf => G.time(perf) - CAL;
// The audio clock as heard, smoothed: getOutputTimestamp moves in small steps, which made the notes shake.
// Frames and key presses read the same smoothed clock, so judging stays fair; a big jump (pause, seek) snaps.
let clockOff = null;
function smoothNow(perf) {
  const off = S.ctxNow(perf) - perf / 1000;
  if (clockOff === null || Math.abs(off - clockOff) > .05) clockOff = off; else clockOff += (off - clockOff) * .03;
  return perf / 1000 + clockOff;
}
// Notes of one chord know each other, so a slightly late finger still counts (gems are in time order)
function linkChords(gems) {
  for (let i = 0; i < gems.length;) {
    let j = i + 1;
    while (j < gems.length && gems[j].t - gems[i].t < .03) j++;
    if (j - i > 1) { const c = gems.slice(i, j); c.forEach(g => { g.chord = c; }); }
    i = j;
  }
}
const winFor = g => (g.chord && g.chord.some(o => o !== g && o.hit && o.hit !== 'miss') ? WIN.good + CHORD_GRACE : WIN.good);
const mult = p => Math.min(4, 1 + Math.floor(p.stats.combo / 10)) * (p.surgeOn ? 2 : 1);
function mute(p) { if (p.muted) return; p.muted = true; if (G.video) G.yt?.setVolume?.(ytVol()); else p.bus.gain.setTargetAtTime(0, ac.currentTime, .012); }   // a video can't lose one part, so it dips
function unmute(p) { if (!p.muted || p.failed) return; p.muted = false; if (G.video) G.yt?.setVolume?.(ytVol()); else p.bus.gain.setTargetAtTime(1, ac.currentTime, .004); }
const notice = (p, text) => { p.note = {text, t: performance.now()}; };

// ---------- Hitting ----------
function press(p, lane, perf) {
  if (!G || G.paused || p.failed || lane >= p.D.lanes) return;
  p.pressed[lane] = true;
  if (G.record) {
    const n = {t: songTime(perf), lane};
    G.recOpen[lane] = n; G.rec.push(n);
    p.stats.combo = G.rec.length; p.flash[lane] = 1; spark(p, lane);
    return;
  }
  const t = songTime(perf), L = p.byLane[lane];
  let g = null;
  for (let j = p.ptr[lane]; j < L.length && L[j].t <= t + WIN.good; j++) {
    const c = L[j];
    if (!c.hit && Math.abs(c.t - t) <= winFor(c) && (!g || Math.abs(c.t - t) < Math.abs(g.t - t))) g = c;
  }
  if (!g) {                                          // a press with nothing to hit
    fx(p, {kind: 'bad', lane});
    if (p.stats.combo >= 10 && !REDUCED) p.shake = .8;
    p.stats.over++; p.stats.combo = 0; p.crowd -= .025; G.dim = Math.max(G.dim || 0, .6);
    mute(p); S.clunk();
    return;
  }
  unmute(p);                                         // sound first: the part is already scheduled
  const err = Math.abs(g.t - t), st = p.stats;
  st.offSum = (st.offSum || 0) + t - g.t; st.offN = (st.offN || 0) + 1;
  g.hit = err <= WIN.perfect ? 'perfect' : err <= WIN.great ? 'great' : 'good';   // includes chord grace
  st[g.hit]++;
  st.combo++;
  st.max = Math.max(st.max, st.combo);
  st.score += 50 * mult(p);
  p.crowd = Math.min(1, p.crowd + (p.surgeOn ? .02 : .012));
  if (g.tail) { g.holding = true; p.holding[lane] = g; }
  if (g.surge !== null) {
    const ph = p.phrases[g.surge];
    if (++ph.hit === ph.total && !ph.broken) {
      p.surge = Math.min(1, p.surge + .25);
      notice(p, p.surge >= .5 && !p.surgeOn ? `Boost ready! Press ${p.layout.surgeKey}` : 'Boost phrase!');
    }
  }
  if ([50, 100, 200, 300, 500].includes(st.combo)) notice(p, `${st.combo} note streak!`);
  else if ([10, 20, 30].includes(st.combo)) notice(p, `×${1 + st.combo / 10} multiplier!`);
  p.flash[lane] = 1;
  if (TOUCH && navigator.vibrate) navigator.vibrate(12);
  fx(p, {kind: 'ring', lane, grade: g.hit});
  fx(p, {kind: 'word', lane, grade: g.hit, off: g.hit === 'perfect' ? 0 : t - g.t});   // off: early (<0) or late, shown under the word
  spark(p, lane, g.hit === 'perfect');
}
function lift(p, lane, perf) {
  if (!G || lane >= p.D.lanes) return;
  p.pressed[lane] = false;
  if (G.record) {
    const n = G.recOpen[lane];
    if (n) { n.d = Math.max(0, songTime(perf) - n.t); G.recOpen[lane] = null; }
    return;
  }
  const g = p.holding[lane];
  if (!g) return;
  p.holding[lane] = null;
  g.holding = false;
  if (songTime(perf) < g.t + g.tail - .12) { g.dropped = true; mute(p); }   // let go early: the note stops
}
function activateSurge(p) {
  if (!G || p.surgeOn || p.surge < .5 || G.paused || p.failed) return;
  p.surgeOn = true; p.stats.surges++;
  notice(p, 'Boost! Double points');
  fx(p, {kind: 'boost'});
  if (!REDUCED) p.shake = .6;
}

// ---------- The Controls panel: click an action, then press the key or controller button for it ----------
const CTL_ROWS = [
  ['One player (keyboard)', [...[0, 1, 2, 3, 4].map(i => ['solo', 'lanes', i, `Lane ${i + 1}`]), ['solo', 'boost', null, 'Boost']]],
  ['Two players: player 1', [...[0, 1, 2, 3, 4].map(i => ['p1', 'lanes', i, `Lane ${i + 1}`]), ['p1', 'boost', null, 'Boost']]],
  ['Two players: player 2', [...[0, 1, 2, 3, 4].map(i => ['p2', 'lanes', i, `Lane ${i + 1}`]), ['p2', 'boost', null, 'Boost']]],
  ['Both modes', [['root', 'pause', null, 'Pause']]],
  ['Xbox controller', [...[0, 1, 2, 3, 4].map(i => ['pad', 'lanes', i, `Lane ${i + 1}`]), ['pad', 'boost', null, 'Boost'], ['pad', 'pause', null, 'Pause']]]
];
let capture = null;                                          // the binding waiting for a key or button
const getBind = (set, field, i) => { const o = set === 'root' ? BINDS : BINDS[set]; return i === null ? o[field] : o[field][i]; };
const putBind = (set, field, i, v) => { const o = set === 'root' ? BINDS : BINDS[set]; if (i === null) o[field] = v; else o[field][i] = v; };
// the bindings that share a keyboard (or the controller): a new key swaps with whatever used it there
const peers = set => (set === 'pad' ? [['pad', 'lanes', 0], ['pad', 'lanes', 1], ['pad', 'lanes', 2], ['pad', 'lanes', 3], ['pad', 'lanes', 4], ['pad', 'boost', null], ['pad', 'pause', null]]
  : set === 'solo' ? [...[0, 1, 2, 3, 4].map(i => ['solo', 'lanes', i]), ['solo', 'boost', null], ['root', 'pause', null]]
  : [...['p1', 'p2'].flatMap(p => [...[0, 1, 2, 3, 4].map(i => [p, 'lanes', i]), [p, 'boost', null]]), ['root', 'pause', null]]);
function assign(value) {
  const {set, field, i} = capture, old = getBind(set, field, i);
  for (const group of set === 'root' ? [peers('solo'), peers('p1')] : [peers(set)]) {
    for (const [s2, f2, i2] of group) if ((s2 !== set || f2 !== field || i2 !== i) && getBind(s2, f2, i2) === value) putBind(s2, f2, i2, old);
  }
  putBind(set, field, i, value);
  save('rock-binds', BINDS);
  capture = null;
  renderControls(); detail();
}
function renderControls() {
  const box = $('ctl-list');
  box.innerHTML = '';
  for (const [title, rows] of CTL_ROWS) {
    const sec = document.createElement('section'), h = document.createElement('h4'); h.textContent = title; sec.append(h); box.append(sec);
    const grid = document.createElement('div'); grid.className = 'ctl-grid';
    for (const [set, field, i, label] of rows) {
      const lab = document.createElement('span'); lab.textContent = label;
      if (field === 'lanes') { lab.className = 'lane'; lab.style.setProperty('--c', COLORS[i]); }
      const b = document.createElement('button');
      const waiting = capture && capture.set === set && capture.field === field && capture.i === i;
      b.textContent = waiting ? (set === 'pad' ? 'Press a button…' : 'Press a key…') : set === 'pad' ? padName(getBind(set, field, i)) : keyName(getBind(set, field, i));
      b.className = waiting ? 'waiting' : '';
      b.addEventListener('click', () => { capture = {set, field, i}; renderControls(); });
      grid.append(lab, b);
    }
    sec.append(grid);
  }
  const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
  $('ctl-pad').textContent = pads.length ? `Connected: ${pads.map(p => p.id.replace(/\s*\(.*$/, '').slice(0, 40)).join(' · ')}` : 'No controller found yet: connect it and press any button.';
}
$('d-controls').addEventListener('click', () => { capture = null; renderControls(); $('ctl').hidden = false; });
$('ctl-close').addEventListener('click', () => { capture = null; $('ctl').hidden = true; });
$('ctl-reset').addEventListener('click', () => {
  const d = JSON.parse(JSON.stringify(DEFAULT_BINDS));
  for (const k of ['solo', 'p1', 'p2', 'pad']) BINDS[k] = d[k];
  BINDS.pause = d.pause; save('rock-binds', BINDS); capture = null; renderControls(); detail();
});
// ---------- First-time tutorial: five short lessons on a plain strip of lanes, no song needed ----------
// [what to do, kind, lanes of the note, tail in seconds, how many to get]
const TUTOR = [
  ['These keys are your five lanes. Press each one.', 'keys'],
  ['Notes fall towards the line. Press the key when a note reaches it. Hit 3.', 'notes', [1], 0, 3],
  ['A long note has a tail: keep the key down until the tail ends. Hold 2.', 'notes', [2], .9, 2],
  ['Notes side by side are a chord: press both keys together. Hit 3.', 'notes', [1, 3], 0, 3],
  ['White notes fill the Boost meter. When it is full, press the Boost key for double points.', 'boost']
];
const TU = {fall: 1.2, every: 1.9, win: .2};                 // seconds a note falls, between notes, and either side of the line
let tutor = null;
function tutorOpen() {
  if (tutor) return;
  $('tutor').hidden = false;
  tutor = {i: -1, down: new Set(), timer: setInterval(tutorDraw, 16)};
  tutorStep();
}
function tutorClose() {
  if (!tutor) return;
  clearInterval(tutor.timer); clearTimeout(tutor.next);
  tutor = null; $('tutor').hidden = true; save('rock-tutor', true);
}
function tutorStep() {
  tutor.i++;
  if (tutor.i >= TUTOR.length) { tutorClose(); return; }
  Object.assign(tutor, {got: 0, seen: new Set(), t0: performance.now() / 1000, judged: -1, held: null, ok: false});
  $('tu-text').textContent = TUTOR[tutor.i][0];
  $('tu-count').textContent = `Lesson ${tutor.i + 1} of ${TUTOR.length}`;
}
const tutorWin = () => { if (tutor.ok) return; tutor.ok = true; $('tu-count').textContent = 'Nice!'; tutor.next = setTimeout(tutorStep, 700); };
// the note of the current cycle arrives at the line at this moment
const tutorDue = n => tutor.t0 + n * TU.every + TU.fall;
function tutorKey(lane, on, boost) {
  if (!tutor) return;
  if (!boost) { if (on) tutor.down.add(lane); else tutor.down.delete(lane); }   // key caps follow the keys even between lessons
  if (tutor.ok) return;
  const [, kind, lanes, tail, need] = TUTOR[tutor.i], now = performance.now() / 1000;
  if (boost) { if (kind === 'boost' && on) tutorWin(); return; }
  if (kind === 'keys') { if (on) tutor.seen.add(lane); if (tutor.seen.size === 5) tutorWin(); return; }
  if (kind !== 'notes') return;
  if (!on) { if (tutor.held && lanes.includes(lane) && now < tutor.held - .12) { tutor.held = null; $('tu-count').textContent = 'Keep the key down until the tail ends.'; } return; }
  const n = Math.round((now - tutor.t0 - TU.fall) / TU.every);
  if (n < 0 || n === tutor.judged || Math.abs(now - tutorDue(n)) > TU.win || !lanes.every(l => tutor.down.has(l))) return;
  tutor.judged = n;
  if (tail) tutor.held = tutorDue(n) + tail;
  else { tutor.got++; $('tu-count').textContent = `${tutor.got} of ${need}`; if (tutor.got >= need) tutorWin(); }
}
function tutorDraw() {
  const c = $('tu-canvas'), x = c.getContext('2d'), w = c.width, h = c.height, lw = w / 5, yLine = h - 62, now = performance.now() / 1000;
  const [, kind, lanes, tail, need] = TUTOR[tutor.i];
  if (tutor.held && now >= tutor.held) { tutor.held = null; tutor.got++; $('tu-count').textContent = `${tutor.got} of ${need}`; if (tutor.got >= need) tutorWin(); }
  x.clearRect(0, 0, w, h);
  for (let l = 0; l < 5; l++) {                              // lanes, the line, and a key cap under each lane
    const on = tutor.down.has(l), cx = l * lw + lw / 2;
    x.fillStyle = hexA(COLORS[l], on ? .28 : .08); x.fillRect(l * lw + 3, 0, lw - 6, yLine);
    x.fillStyle = on ? COLORS[l] : '#1d181b'; x.strokeStyle = COLORS[l]; x.lineWidth = 2;
    x.beginPath(); x.roundRect(cx - 24, yLine + 14, 48, 34, 8); x.fill(); x.stroke();
    x.fillStyle = on ? '#141014' : '#efe9e1'; x.font = '700 15px Figtree, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(keyName(BINDS.solo.lanes[l]), cx, yLine + 32);
    if (kind === 'keys' && tutor.seen.has(l)) { x.fillStyle = COLORS[l]; x.fillText('✓', cx, yLine - 20); }
  }
  x.strokeStyle = '#efe9e1'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, yLine); x.lineTo(w, yLine); x.stroke();
  const yAt = due => yLine - (due - now) / TU.fall * (yLine - 10);
  if (kind === 'notes') {
    const n0 = Math.floor((now - tutor.t0 - TU.fall) / TU.every);
    for (let n = Math.max(0, n0); n <= n0 + 1; n++) {
      const due = tutorDue(n), holding = tutor.judged === n && tutor.held, hit = tutor.judged === n && !tutor.held;
      if (hit && !tail) continue;
      for (const l of lanes) {
        const cx = l * lw + lw / 2, y = holding ? yLine : yAt(due);
        if (tail) {                                          // the tail, shrinking into the line while it is held
          const y1 = yAt(due + tail), y0 = Math.min(yLine, y);
          if (y1 < y0) { x.fillStyle = hexA(COLORS[l], holding ? .9 : .5); x.fillRect(cx - 7, Math.max(0, y1), 14, y0 - Math.max(0, y1)); }
        }
        if (y < -20 || y > yLine + 6 || (hit && tail)) continue;
        x.fillStyle = COLORS[l]; x.strokeStyle = '#ffffffd9'; x.lineWidth = 2;
        x.beginPath(); x.roundRect(cx - lw * .36, y - 11, lw * .72, 22, 11); x.fill(); x.stroke();
      }
    }
  } else if (kind === 'boost') {                             // white notes, a full meter, and the key to press
    const pulse = REDUCED ? 1 : .6 + .4 * Math.sin(now * 5);
    for (let k = 0; k < 4; k++) { const y = ((now * 60 + k * 55) % (yLine - 20)) + 5; x.fillStyle = '#f4ecd2'; x.beginPath(); x.roundRect((k + .5) * lw + lw * .14, y - 10, lw * .72, 20, 10); x.fill(); }
    x.fillStyle = `rgba(86,214,201,${pulse})`; x.font = '800 22px Figtree, sans-serif'; x.textAlign = 'center';
    x.fillStyle = 'rgba(12,9,12,.85)'; x.beginPath(); x.roundRect(w / 2 - 110, yLine / 2 - 24, 220, 48, 12); x.fill();
    x.fillStyle = `rgba(86,214,201,${pulse})`; x.fillText(`${tx('Press')} ${keyName(BINDS.solo.boost)}`, w / 2, yLine / 2);
  }
}
$('tu-skip').addEventListener('click', tutorClose);
$('d-tutor').addEventListener('click', tutorOpen);
$('tu-canvas').addEventListener('pointerdown', e => { const r = e.target.getBoundingClientRect(), l = Math.floor((e.clientX - r.left) / r.width * 5); tutor && (tutor.touch = l); tutorKey(l, true); if (tutor && TUTOR[tutor.i]?.[1] === 'boost') tutorKey(0, true, true); });
$('tu-canvas').addEventListener('pointerup', () => { if (tutor && tutor.touch != null) tutorKey(tutor.touch, false); });
for (const type of ['keydown', 'keyup']) addEventListener(type, e => {   // registered before the game's own keys
  if (!tutor) return;
  e.stopImmediatePropagation(); e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'Escape') { if (type === 'keydown') tutorClose(); return; }
  const l = BINDS.solo.lanes.indexOf(e.code);
  if (l >= 0) tutorKey(l, type === 'keydown'); else if (e.code === BINDS.solo.boost) tutorKey(0, type === 'keydown', true);
}, true);

// ---------- Timing calibration: tap along to a click; the middle tap says how late the sound reaches the player ----------
let calRun = null;
const calMsg = t => { $('cal-msg').textContent = t; };
function calSet(v) {
  CAL = Math.max(-.3, Math.min(.3, +v || 0)); save('rock-cal', CAL);
  $('cal-range').value = CAL;
  $('cal-out').textContent = $('d-cal-now').textContent = `${Math.round(CAL * 1000)} ms`;
}
function calStop() { if (calRun) clearTimeout(calRun.timer); calRun = null; $('cal-start').disabled = false; }
function calStart() {
  calStop(); S.resume(); stopPreview();
  const t0 = ac.currentTime + .8, step = .6, n = 16;
  for (let i = 0; i < n; i++) S.click(t0 + i * step, i % 4 === 0, OUT);
  calRun = {t0, step, n, taps: [], timer: setTimeout(calEnd, (n * step + 1) * 1000)};
  $('cal-start').disabled = true;
  calMsg('Listen to the first four clicks, then tap along with the rest…');
}
function calTap(perf) {
  if (!calRun) return;
  const t = smoothNow(perf), i = Math.round((t - calRun.t0) / calRun.step);
  if (i < 4 || i >= calRun.n) return;                        // the first four only set the pace
  calRun.taps.push(t - (calRun.t0 + i * calRun.step));
  calMsg(`${calRun.taps.length} of ${calRun.n - 4} taps`);
  $('cal-dot').animate([{transform: 'scale(1.25)', background: '#ffd166'}, {transform: 'scale(1)'}], {duration: 160, easing: 'cubic-bezier(.23,1,.32,1)'});
}
function calEnd() {
  const taps = calRun.taps.sort((a, b) => a - b);
  calStop();
  if (taps.length < 6) { calMsg('Too few taps to tell. Start again and tap on every click.'); return; }
  const mid = taps[taps.length >> 1], ms = Math.round(mid * 1000);
  calSet(mid); unlock('calib');
  calMsg(Math.abs(ms) < 10 ? 'Spot on: no delay needed.' : `Your taps landed ${Math.abs(ms)} ms ${ms > 0 ? 'after' : 'before'} the clicks, so the delay is now ${Math.round(CAL * 1000)} ms. Play a song to feel it; run the test again any time.`);
}
$('d-cal').addEventListener('click', () => { calSet(CAL); calMsg(''); $('cal').hidden = false; });
$('cal-close').addEventListener('click', () => { calStop(); $('cal').hidden = true; });
$('cal-start').addEventListener('click', calStart);
$('cal-dot').addEventListener('pointerdown', e => calTap(e.timeStamp));
$('cal-range').addEventListener('input', e => calSet(e.target.value));
addEventListener('keydown', e => {                           // registered before the game's keys, so these dialogs get them first
  if (!$('career').hidden) { e.stopImmediatePropagation(); if (e.code === 'Escape') { e.preventDefault(); $('career').hidden = true; } return; }
  if ($('cal').hidden) return;
  e.stopImmediatePropagation();
  if (e.code === 'Escape') { e.preventDefault(); calStop(); $('cal').hidden = true; return; }
  if (e.target.matches?.('input')) return;                   // arrows still move the slider
  e.preventDefault();
  if (!e.repeat) calTap(e.timeStamp > 1e12 ? performance.now() : e.timeStamp);
}, true);
calSet(CAL);
// while a keyboard binding waits, the next key press is the new key (Esc cancels)
addEventListener('keydown', e => {
  if ($('ctl').hidden) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (e.code === 'Escape') { if (capture) { capture = null; renderControls(); } else $('ctl').hidden = true; return; }
  if (capture && capture.set !== 'pad') assign(e.code);
}, true);

// ---------- Xbox controller (any standard gamepad, guitar controllers too) ----------
// Polled every few milliseconds while one is connected; a press counts at the moment it is seen.
const padPrev = {};
let padTimer = null;
function padButton(n, bi, on, now) {
  if (!$('ctl').hidden) { if (on && capture && capture.set === 'pad') assign(bi); return; }
  if ($('game').hidden) return;
  if (!$('g-menu').hidden) {                                   // song select with the controller
    if (!on) return;
    if (bi === 12) stepSong(-1);
    else if (bi === 13) stepSong(1);
    else if (bi === 14 || bi === 15) { cfg[0].diff = Math.max(0, Math.min(3, cfg[0].diff + (bi === 15 ? 1 : -1))); detail(); renderSongs(); }
    else if ((bi === 0 || bi === 9) && !$('d-play').disabled) startPressed();
    else if (bi === 1) close();
    return;
  }
  if (!$('g-result').hidden) { if (on && (bi === 0 || bi === 9)) startPressed(); else if (on && bi === 1) menu(); return; }
  if (!G) return;
  const pb = BINDS.pad;
  if (bi === pb.pause) { if (on) pause(!G.paused); return; }
  if (G.paused) { if (on && bi === 0) pause(false); return; }
  const p = G.players[Math.min(n, G.players.length - 1)];   // first controller plays player 1, the second player 2
  if (bi === pb.boost) { if (on) activateSurge(p); return; }
  const l = pb.lanes.indexOf(bi);
  if (l < 0 || l >= p.D.lanes) return;
  if (on) press(p, l, now); else lift(p, l, now);
}
function pollPads() {
  const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : [];
  if (!pads.length) { clearInterval(padTimer); padTimer = null; return; }
  const now = performance.now();
  pads.forEach((gp, n) => {
    const prev = padPrev[gp.index] || [], cur = gp.buttons.map(b => b.pressed || b.value > .5);
    cur.forEach((on, bi) => { if (on !== !!prev[bi]) padButton(n, bi, on, now); });
    padPrev[gp.index] = cur;
  });
}
addEventListener('gamepadconnected', () => {
  if (!padTimer) padTimer = setInterval(pollPads, 4);
  $('pad-status').textContent = 'Controller connected: A B Y X LB play, RB boost, Menu pauses (change in Controls).';
  if (!$('ctl').hidden) renderControls();
});
addEventListener('gamepaddisconnected', () => { $('pad-status').textContent = ''; if (!$('ctl').hidden) renderControls(); });

const stampOf = e => (e.timeStamp > 1e12 ? performance.now() : e.timeStamp);
function findKey(code) {
  if (!G) return null;
  for (const p of G.players) {
    const l = p.layout.lanes.findIndex(k => k.includes(code));
    if (l >= 0 && l < p.D.lanes) return {p, l};
    if (p.layout.surge.includes(code)) return {p, l: 'surge'};
  }
  return null;
}
addEventListener('keydown', e => {
  if ($('game').hidden) return;
  if (!$('g-menu').hidden) {                        // song select: arrows, Enter, Esc
    if (e.target.matches?.('select, input')) return;
    if ((e.code === 'ArrowDown' || e.code === 'ArrowUp') && mode === 'video') {
      e.preventDefault();
      if (videos.length) { vIdx = (vIdx + (e.code === 'ArrowDown' ? 1 : videos.length - 1)) % videos.length; detail(); loadWatch(); }
    } else if (e.code === 'ArrowDown' || e.code === 'ArrowUp') {
      e.preventDefault();
      stepSong(e.code === 'ArrowDown' ? 1 : -1);
    } else if (e.code === 'ArrowRight' || e.code === 'ArrowLeft') {
      e.preventDefault(); cfg[0].diff = Math.max(0, Math.min(3, cfg[0].diff + (e.code === 'ArrowRight' ? 1 : -1))); detail(); renderSongs();
    } else if (e.code === 'Enter' && !$('d-play').disabled) { e.preventDefault(); startPressed(); }
    else if (e.code === 'Escape') { e.preventDefault(); close(); }
    return;
  }
  if (!$('g-result').hidden) {
    if (e.code === 'Escape') { e.preventDefault(); menu(); }
    if (e.code === 'Enter' && !$('r-retry').disabled) { e.preventDefault(); again(); }
    return;
  }
  if (!G) return;
  if (e.code === BINDS.pause || e.code === 'Escape') { e.preventDefault(); pause(!G.paused); return; }
  if (G.auto) return;                                          // watching: the game holds the keys
  const hit = findKey(e.code);
  if (!hit) {
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') G.players[0].whammy = true;
    if (mode === 'online' && room && /^Digit[1-4]$/.test(e.code) && !e.repeat) sendEmote(+e.code[5] - 1);
    return;
  }   // 1-4: a reaction for the room
  e.preventDefault();
  if (e.repeat) return;
  if (hit.l === 'surge') activateSurge(hit.p); else press(hit.p, hit.l, stampOf(e));
}, true);
addEventListener('keyup', e => {
  const hit = findKey(e.code);
  if (hit && hit.l !== 'surge') lift(hit.p, hit.l, stampOf(e));
  if (G && (e.code === 'ShiftLeft' || e.code === 'ShiftRight')) G.players[0].whammy = false;
}, true);
addEventListener('blur', () => { if (G && !G.paused && !(mode === 'online' && room)) pause(true); });

// Resuming counts 3-2-1 first, so the first notes aren't lost (not online: there the song never stopped for the others)
function pause(on) {
  if (!G) return;
  clearTimeout(G.cd); $('g-count').hidden = true;
  if (G.counting) { G.counting = false; $('g-pause').hidden = false; return; }   // paused again during the count
  if (!on && G.paused && !(mode === 'online' && room)) {
    $('g-pause').hidden = true; $('g-count').hidden = false; G.counting = true;
    let n = 3;
    const run = G, tick = () => {
      if (G !== run) return;
      if (!n) { G.counting = false; $('g-count').hidden = true; unpause(); return; }
      $('g-count').textContent = n--;
      G.cd = setTimeout(tick, 650);
    };
    tick();
    return;
  }
  G.paused = on;
  $('g-pause').hidden = !on;
  if (on) G.players.forEach(p => p.holding.forEach((g, l) => { if (g) lift(p, l, performance.now()); }));
  if (on) { if (G.video) G.yt?.pauseVideo?.(); else ac.suspend(); } else unpause();
}
function unpause() {
  G.paused = false;
  if (G.video) { G.yt?.playVideo?.(); requestAnimationFrame(frame); } else ac.resume().then(() => requestAnimationFrame(frame));
}

// ---------- The highways ----------
const cv = $('g-canvas'), g2 = cv.getContext('2d');
if (window.RockLang?.lang === 'pt') { const ft = g2.fillText.bind(g2); g2.fillText = (s, ...a) => ft(tx(String(s)), ...a); }   // canvas words too
let W = 0, H = 0;
const touches = new Map();
function resize() {
  const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
  W = r.width; H = r.height;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  g2.setTransform(dpr, 0, 0, dpr, 0, 0);
}
const cro = new ResizeObserver(() => { if (G) resize(); });
cro.observe(cv);
cv.addEventListener('pointerdown', e => {
  if (!G || G.auto) return;
  e.preventDefault();
  const x = e.clientX - cv.getBoundingClientRect().left;
  for (const p of G.players) {
    const g = p.geo;
    if (!g) continue;
    const l = Math.floor((x - (g.cx - g.wb / 2)) / (g.wb / p.D.lanes));
    if (l >= 0 && l < p.D.lanes) { touches.set(e.pointerId, {p, l}); press(p, l, e.timeStamp); return; }
  }
});
const untouch = e => { const h = touches.get(e.pointerId); if (h) { lift(h.p, h.l, e.timeStamp); touches.delete(e.pointerId); } };
cv.addEventListener('pointerup', untouch);
cv.addEventListener('pointercancel', untouch);

// ---------- Effects: sparks, rings, judgement words, shake ----------
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const LIGHT = ['#c9fff8', '#ffd0d6', '#fff0c2', '#dfe6ff', '#ffd9b3'];
const DARK = ['#1d6e66', '#9a2c39', '#9a7419', '#3a4ea3', '#9a5210'];
const MULT_COL = ['#d8b46c', '#8fa8ff', '#7bd389', '#ff9f43'];
const JUDGE = {perfect: ['PERFECT', '#ffd166'], great: ['GREAT', '#efe9e1'], good: ['GOOD', '#8fa8ff']};
// Colour-blind mode: a palette that stays apart for the common kinds of colour blindness, and a shape on every note
const CB_COLORS = ['#56b4e9', '#e69f00', '#f0e442', '#cc79a7', '#ffffff'], BASE = [[...COLORS], [...LIGHT], [...DARK]];
function applyColours() {
  const mix = (h, to, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) * (1 - k) + to * k).toString(16).padStart(2, '0')).join('');
  for (let i = 0; i < 5; i++) {
    COLORS[i] = OPT.cb ? CB_COLORS[i] : BASE[0][i];
    LIGHT[i] = OPT.cb ? mix(CB_COLORS[i], 255, .6) : BASE[1][i];
    DARK[i] = OPT.cb ? mix(CB_COLORS[i], 0, .55) : BASE[2][i];
  }
}
applyColours();
function cbMark(x, y, r, lane) {                             // circle, triangle, square, diamond, cross: one per lane
  if (!OPT.cb) return;
  g2.fillStyle = 'rgba(16,12,18,.9)'; g2.beginPath();
  if (lane === 0) g2.arc(x, y, r * .7, 0, Math.PI * 2);
  else if (lane === 1) { g2.moveTo(x, y - r); g2.lineTo(x + r, y + r * .8); g2.lineTo(x - r, y + r * .8); }
  else if (lane === 2) g2.rect(x - r * .75, y - r * .75, r * 1.5, r * 1.5);
  else if (lane === 3) { g2.moveTo(x, y - r); g2.lineTo(x + r, y); g2.lineTo(x, y + r); g2.lineTo(x - r, y); }
  else { g2.rect(x - r, y - r * .3, r * 2, r * .6); g2.rect(x - r * .3, y - r, r * .6, r * 2); }
  g2.fill();
}
for (const el of document.querySelectorAll('[data-opt]')) {  // the Settings tab's switches
  const k = el.dataset.opt;
  if (el.type === 'checkbox') el.checked = !!OPT[k]; else el.value = OPT[k];
  el.addEventListener('change', () => {
    OPT[k] = el.type === 'checkbox' ? el.checked : el.value; save('rock-opt', OPT);
    if (k === 'cb') applyColours();
    if (k === 'win') applyWindow();
    if (k === 'backdrop' && OPT.backdrop) backdrop(LIST[songIdx]);
  });
}
const hexA = (h, a) => `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${a})`;
function spark(p, lane, big) {
  if (!p.geo) return;
  const x = p.geo.X(lane, 0), y = p.geo.Y(0), n = REDUCED || OPT.low ? 4 : big ? 13 : 8;
  for (let k = 0; k < n; k++) {
    const a = -Math.PI * (.1 + .8 * Math.random()), sp = 2 + Math.random() * (big ? 8 : 6);
    p.sparks.push({x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 1.2, life: 1, c: k % 3 ? COLORS[lane] : '#fff3c4', w: 1.5 + Math.random() * 2});
  }
  if (p.sparks.length > 260) p.sparks.splice(0, p.sparks.length - 260);
}
const TOUCH = matchMedia('(pointer: coarse)').matches;
$('t-boost').addEventListener('pointerdown', e => { e.preventDefault(); if (G) activateSurge(G.players[0]); });
$('t-pause').addEventListener('click', () => { if (G) pause(!G.paused); });
$('t-full').addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else { await $('game').requestFullscreen(); await screen.orientation?.lock?.('landscape').catch(() => {}); }
  } catch {}
});
const fx = (p, o) => { (p.fx ||= []).push({...o, t0: performance.now()}); if (p.fx.length > 40) p.fx.shift(); };

const FRAME_MS = 1000 / 120;   // a steady 120 frames per second
// Watch mode: the game plays the part itself, right on time, and uses Boost when it is ready. Nothing is saved.
let autoNext = false;
function watchSong() { if (mode !== 'duo') mode = 'solo'; setRun = null; autoNext = true; play(); }
function autoPlay(p, t, now) {
  p.autoI ??= 0; p.autoUp ||= [];
  // each press carries the moment its note was due, not this frame's, so a slow frame still plays in time
  const rate = G.prac ? G.prac.rate : G.mods?.speed || 1, at = when => now - (t - when) * 1000 / rate;
  while (p.autoI < p.gems.length && p.gems[p.autoI].t <= t) {
    const g = p.gems[p.autoI++];
    if (g.hit) continue;
    press(p, g.lane, at(g.t));
    p.autoUp[g.lane] = g.t + Math.max(g.tail || 0, .07);
  }
  p.autoUp.forEach((end, l) => { if (end && t >= end) { lift(p, l, at(end)); p.autoUp[l] = 0; } });
  if (p.surge >= .5 && !p.surgeOn) activateSurge(p);
}
function frame() {
  if (!G || G.paused) return;
  const now = performance.now();
  if (G.nextFrame && now < G.nextFrame - 2) { requestAnimationFrame(frame); return; }
  G.nextFrame = (G.nextFrame && now - G.nextFrame < 60 ? G.nextFrame : now) + (OPT.low ? 1000 / 60 : FRAME_MS);   // low effects: 60 frames a second is plenty
  if (G.video) pollVideo();
  const t = songTime(now), dt = Math.max(0, Math.min(.1, t - G.lastT));
  G.lastT = t;
  const noFail = $('d-nofail').checked || !!G.prac || G.auto;   // can't-lose mode (and practice): the crowd meter never ends the song
  for (const p of G.players) {
    if (p.failed) continue;
    if (G.auto) autoPlay(p, t, now);
    // whammy (Shift on a held note): the player's own track wobbles in pitch, zero on average so it never drifts
    const bend = !!p.whammy && p.holding.some(Boolean);
    if (p.srcs && (bend || p.bent)) { const c = bend ? 55 * Math.sin(now / 24) : 0; for (const x of p.srcs) x.detune.setTargetAtTime(c, ac.currentTime, .008); p.bent = bend; }
    const st = p.stats;
    p.byLane.forEach((L, l) => {                     // notes that slid past the line are misses
      while (p.ptr[l] < L.length && (L[p.ptr[l]].hit || L[p.ptr[l]].t < t - winFor(L[p.ptr[l]]))) {
        const g = L[p.ptr[l]];
        if (!g.hit) {
          fx(p, {kind: 'bad', lane: l});
          if (st.combo >= 10 && !REDUCED) p.shake = 1;          // a big streak breaking shakes the highway
          g.hit = 'miss'; st.miss++; st.combo = 0; p.crowd -= .045; mute(p); G.dim = 1;
          if (G.mods?.sudden) p.dead = true;
          if (g.surge !== null) p.phrases[g.surge].broken = true;
        }
        p.ptr[l]++;
      }
    });
    p.holding.forEach((g, l) => {                    // held notes pay out while held
      if (!g) return;
      st.score += 25 * mult(p) * dt / G.spb;
      if (t >= g.t + g.tail) { g.holding = false; g.done = true; p.holding[l] = null; }
    });
    if (p.surgeOn) { p.surge -= dt / G.spb / 32; if (p.surge <= 0) { p.surge = 0; p.surgeOn = false; } }
    p.crowd = Math.min(1, p.crowd);
    if (p.crowd < .15) p.low = true;                 // was nearly booed off: remembered for the Comeback achievement
    if (p.dead) { p.failed = true; p.failedAt = t; mute(p); notice(p, 'Sudden death'); continue; }
    if (G.coop) p.crowd = Math.max(-1, p.crowd);    // a band member deep in the red drags the band meter down
    else if (p.crowd <= 0) {
      if (noFail) p.crowd = 0;
      else { p.failed = true; p.failedAt = t; mute(p); notice(p, 'Failed'); }
    }
  }
  if (G.coop) {
    G.band = Math.max(0, Math.min(1, bandCrowd()));
    if (G.band <= 0 && !noFail) for (const p of G.players) if (!p.failed) { p.failed = true; p.failedAt = t; mute(p); notice(p, 'The band failed'); }
  }
  if (G.players.every(p => p.failed)) { finish(); return; }
  draw(t);
  topHud(t);
  if (mode === 'online' && room && room.live && !G.spec && now - (G.lastLive || 0) > 60) { G.lastLive = now; room.live(livePacket(t)); }
  if (mode === 'online' && room && !G.spec && now - G.lastPresence > 300) {
    G.lastPresence = now;
    const p = G.players[0];
    presence({score: Math.floor(p.stats.score), combo: p.stats.combo, pct: pctOf(p), crowd: +p.crowd.toFixed(3), st: p.failed ? 'failed' : 'play', lv: room.live ? undefined : livePacket(t)});
    renderBoard();
  }
  if (t > G.endT || G.ended) { if (G.prac) pracAgain(); else finish(); }
  else requestAnimationFrame(frame);
}

function draw(t) {
  // how loud the music is right now drives the lights and the crowd
  const lv = S.level();
  G.energy = Math.max(Math.min(1, lv * 4), (G.energy || 0) * .92);
  beat(t, lv);
  const e = G.energy, n = G.players.length;
  if (G.video) {                                     // the clip plays beside the highway, never under it
    g2.clearRect(0, 0, W, H);
    G.players.forEach(p => highway(p, t, 0, W, e));
  } else {
    stage(t, e, G.players.some(p => p.surgeOn));
    if (!G.spec) G.players.forEach((p, k) => highway(p, t, k * W / n, W / n, e));
    drawGhosts(t, e);
    introCard(t);
  }
  bloom();
}

// G.kick jumps to 1 on each beat and fades. Songs played here: a jump in loudness is a beat.
// A video's sound never reaches this page, so its pulse follows the tempo grid instead.
function beat(t, lv) {
  const now = performance.now(), fd = now - (G.lastDraw || now);
  G.lastDraw = now;
  G.kick = (G.kick || 0) * Math.exp(-fd / 170);
  if (G.video) { if (t > 0) G.kick = Math.max(G.kick, 1 - (t / G.spb % 1) * 3); return; }
  G.lvlAvg = G.lvlAvg === undefined ? lv : G.lvlAvg * .94 + lv * .06;
  if (lv > G.lvlAvg * 1.25 + .008 && now - (G.lastKick || 0) > 180) { G.kick = 1; G.lastKick = now; }
}

// As a song starts: its title, band and where the chart comes from, fading out before the first note
function introCard(t) {
  if (G.prac) return;
  const s = LIST[songIdx], now = performance.now();
  G.introT ??= now; G.introEnd ??= Math.max(1.5, Math.min(Math.min(...G.players.map(p => p.gems[0]?.t ?? 9)) - .6, 5));
  const a = Math.min(1, (now - G.introT) / 400, (G.introEnd - t) / .6);
  if (a <= 0) return;
  const meta = [s.album, s.year || '', s.charter && `chart by ${s.charter}`].filter(Boolean).join(' · ') || (s.ch ? '' : FEELS[s.feel] || '');
  const y = H * .3, size = Math.round(Math.min(54, W / 16)), w = Math.min(W * .9, 720);
  g2.save();
  g2.globalAlpha = a;
  const band = g2.createLinearGradient(W / 2 - w / 2, 0, W / 2 + w / 2, 0);
  band.addColorStop(0, 'rgba(8,6,10,0)'); band.addColorStop(.2, 'rgba(8,6,10,.72)'); band.addColorStop(.8, 'rgba(8,6,10,.72)'); band.addColorStop(1, 'rgba(8,6,10,0)');
  g2.fillStyle = band; g2.fillRect(W / 2 - w / 2, y - size * .95, w, size * 2.5);
  g2.textAlign = 'center'; g2.textBaseline = 'middle';
  g2.fillStyle = '#efe9e1'; g2.font = `600 ${size}px "Cormorant Garamond", Georgia, serif`; g2.fillText(s.title, W / 2, y, w * .8);
  g2.fillStyle = '#d8b46c'; g2.font = `600 ${Math.round(size * .4)}px Figtree, sans-serif`; g2.fillText(s.band, W / 2, y + size * .72, w * .8);
  if (meta) { g2.fillStyle = '#a89f95'; g2.font = `400 ${Math.max(12, Math.round(size * .28))}px Figtree, sans-serif`; g2.fillText(meta, W / 2, y + size * 1.2, w * .8); }
  g2.restore();
}

// Bloom: the frame shrunk by halves (each halving stays smooth), squared so only bright parts glow,
// then laid back over the frame, stronger on each beat. MIX.bloom 0 turns it off.
const BLOOM = [document.createElement('canvas'), document.createElement('canvas'), document.createElement('canvas')];
function bloom() {
  const amt = MIX.bloom / 100;
  if (!amt || OPT.low) return;
  const cv = g2.canvas;
  let src = cv;
  for (const c of BLOOM) {
    const w = Math.max(1, src.width >> 1), h = Math.max(1, src.height >> 1);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const x = c.getContext('2d');
    x.globalCompositeOperation = 'copy'; x.drawImage(src, 0, 0, w, h);
    src = c;
  }
  const x = src.getContext('2d');
  x.globalCompositeOperation = 'multiply'; x.drawImage(src, 0, 0);
  g2.save();
  g2.setTransform(1, 0, 0, 1, 0, 0);
  g2.globalCompositeOperation = 'lighter';
  g2.globalAlpha = Math.min(1, amt * (.35 + (REDUCED ? .2 : .9) * G.kick * MIX.beat / 100));
  g2.imageSmoothingEnabled = true; g2.imageSmoothingQuality = 'high';
  g2.drawImage(src, 0, 0, cv.width, cv.height);
  g2.restore();
}

// The view from the stage: you look out over the monitors at the crowd while the lights sweep over them
// A chart's own background picture, fetched when the song is picked (one more download, so Settings can turn it off)
function backdrop(s) {
  if (s.bg !== undefined || !s.bgF || !OPT.backdrop) return;
  s.bg = null;
  (async () => {
    try {
      const img = new Image();
      img.src = s.bgF.url || URL.createObjectURL(await s.bgF.blob());
      await img.decode();
      s.bg = img;
    } catch {}
  })();
}
const STAGE_IMG = new Image();
STAGE_IMG.src = 'assets/crowd-night.webp';
// The stage follows the player: the lights sweep faster and burn brighter as the streak grows, flash on the beat
// once it is long, and the whole room dips dark for a moment on a miss.
function stage(t, e, boost) {
  const nowS = performance.now(), fd = Math.min(.05, (nowS - (G.stageT || nowS)) / 1000);
  G.stageT = nowS;
  const target = Math.min(1, Math.max(...G.players.map(p => p.stats.combo)) / 60) + (boost ? .4 : 0);
  const hype = G.hype = (G.hype || 0) + (target - (G.hype || 0)) * Math.min(1, fd * 3);
  const dim = G.dim = (G.dim || 0) * Math.exp(-fd * 4);
  G.sweep = (G.sweep || 0) + (REDUCED ? .3 : .25 + .75 * hype) * fd;
  const own = OPT.backdrop && !G.video ? LIST[songIdx].bg : null, img = own || STAGE_IMG;   // the song's own picture, or the crowd
  const bg = g2.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, boost ? '#062421' : '#1b1022'); bg.addColorStop(.6, '#0b080d'); bg.addColorStop(1, '#050405');
  g2.fillStyle = bg; g2.fillRect(0, 0, W, H);
  if (img.complete && img.naturalWidth) {
    const zoom = 1.04 + (REDUCED ? 0 : e * .025), iw = img.naturalWidth, ih = img.naturalHeight;
    const k = Math.max(W / iw, H / ih) * zoom, dw = iw * k, dh = ih * k;
    g2.globalAlpha = Math.min(1, .5 + .3 * e + .15 * hype) * (1 - .3 * dim);
    g2.drawImage(img, (W - dw) / 2, (H - dh) * (own ? .5 : .35), dw, dh);
    g2.globalAlpha = 1;
    const shade = g2.createLinearGradient(0, 0, 0, H);
    shade.addColorStop(0, boost ? 'rgba(6,36,33,.35)' : 'rgba(10,6,12,.25)'); shade.addColorStop(1, 'rgba(5,4,5,.7)');
    g2.fillStyle = shade; g2.fillRect(0, 0, W, H);
  }
  const pal = G.pal, hues = boost ? ['#56d6c9', '#8fe8ff', '#56d6c9', '#8fe8ff'] : pal ? [pal[0], pal[1], pal[0], pal[1]] : ['#ffd166', '#ff7a8a', '#56d6c9', '#8fa8ff'];
  g2.globalCompositeOperation = 'lighter';
  const beams = OPT.low ? 2 : hype > .6 ? 6 : 4, lit = (.5 + .8 * hype) * (1 - .6 * dim);   // two more lights join on a long streak
  for (let i = 0; i < beams; i++) {
    const x0 = W * (i + .5) / beams, a = Math.sin(G.sweep * 1.6 + i * 1.9) * .5, sp = .12, L = H * 1.2;
    const gr = g2.createLinearGradient(x0, 0, x0 + Math.sin(a) * L, Math.cos(a) * L);
    gr.addColorStop(0, hexA(hues[i % 4], Math.min(.8, (.1 + .3 * e) * lit))); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g2.fillStyle = gr;
    g2.beginPath(); g2.moveTo(x0, 0);
    g2.lineTo(x0 + Math.sin(a - sp) * L, Math.cos(a - sp) * L); g2.lineTo(x0 + Math.sin(a + sp) * L, Math.cos(a + sp) * L);
    g2.closePath(); g2.fill();
    g2.fillStyle = hexA(hues[i % 4], .5 + .5 * e);
    g2.beginPath(); g2.arc(x0, 4, 7, 0, Math.PI * 2); g2.fill();
  }
  const haze = g2.createRadialGradient(W / 2, H, 0, W / 2, H, H * .8);
  haze.addColorStop(0, hexA(boost ? '#56d6c9' : pal ? pal[0] : '#d8b46c', .08 + .1 * e + .1 * hype)); haze.addColorStop(1, 'rgba(0,0,0,0)');
  g2.fillStyle = haze; g2.fillRect(0, 0, W, H);
  if (hype > .9 && !REDUCED) { g2.fillStyle = `rgba(255,255,255,${.05 * (G.kick || 0) * MIX.beat / 100})`; g2.fillRect(0, 0, W, H); }   // a soft flash on each beat
  g2.globalCompositeOperation = 'source-over';
  if (dim > .02) { g2.fillStyle = `rgba(5,4,5,${.35 * dim})`; g2.fillRect(0, 0, W, H); }
  if (img.complete && img.naturalWidth) {                    // phone lights twinkle across the crowd, more with your streak
    g2.globalCompositeOperation = 'lighter';
    for (let i = 0; i < (own || OPT.low || rankOf(career.xp) < 4 ? 0 : 70); i++) {   // phone lights only where there is a big crowd
      const x = ((i * 137.5) % 100) / 100 * W, y = H * (.5 + ((i * 61.7) % 18) / 100);
      const a = .15 + .5 * Math.max(0, Math.sin(t * (2 + i % 5) + i)) * (.3 + hype);
      g2.fillStyle = `rgba(255,248,225,${a})`; g2.beginPath(); g2.arc(x, y, 1.6 + (i % 3) * .6, 0, Math.PI * 2); g2.fill();
    }
    g2.globalCompositeOperation = 'source-over';
    return;
  }
  for (const [row, col, size, base] of [[1, '#140d15', .8, H - 30], [0, '#070507', 1, H - 4]]) {
    g2.fillStyle = col;
    for (let i = 0, x = row * 17; x < W + 30; i++, x += 34 * size) {
      const jump = REDUCED ? 0 : Math.max(0, Math.sin(t * (6 + (i % 3)) + i * 1.7)) * (0.25 * (2 + 16 * hype * (.4 + e))), y = base - jump, r = (10 + (i % 3) * 2) * size;
      g2.beginPath(); g2.arc(x, y - r * 2.4, r, 0, Math.PI * 2); g2.fill();
      g2.beginPath(); g2.ellipse(x, y, r * 1.7, r * 1.6, 0, Math.PI, 0); g2.fill();
      if (hype > .35 && i % 3 === row) {                  // hands up
        g2.strokeStyle = col; g2.lineWidth = 5 * size; g2.lineCap = 'round';
        g2.beginPath(); g2.moveTo(x - r, y - r * 1.2); g2.lineTo(x - r * 1.6, y - r * 4.2); g2.moveTo(x + r, y - r * 1.2); g2.lineTo(x + r * 1.6, y - r * 4.2); g2.stroke();
      }
    }
  }
}

function gem(x, y, rx, ry, lane, star, miss, s) {
  if (OPT.note === 'bar') {                                  // note skin: a rounded bar across the lane
    const c = miss ? '#4a4447' : star ? '#f4ecd2' : COLORS[lane], w = rx * 2.1, h = ry * 1.3, gr = g2.createLinearGradient(0, y - h / 2, 0, y + h / 2);
    if (!miss) { g2.fillStyle = hexA(star ? '#ffffff' : c, .22); g2.beginPath(); g2.roundRect(x - w / 2 - 5 * s, y - h / 2 - 5 * s, w + 10 * s, h + 10 * s, h / 2 + 5 * s); g2.fill(); }
    gr.addColorStop(0, miss ? '#6a6468' : star ? '#ffffff' : LIGHT[lane]); gr.addColorStop(.55, c); gr.addColorStop(1, miss ? '#221f21' : star ? '#9a7a35' : DARK[lane]);
    g2.fillStyle = gr; g2.beginPath(); g2.roundRect(x - w / 2, y - h / 2, w, h, h / 2); g2.fill();
    g2.strokeStyle = miss ? '#4a4447' : star ? COLORS[lane] : 'rgba(255,255,255,.85)'; g2.lineWidth = Math.max(1.2, (star ? 3.5 : 2) * s); g2.stroke();
    if (!miss) cbMark(x, y, ry * .42, lane);
    return;
  }
  const dep = OPT.note === 'disc' ? 0 : ry * .55,           // note skin: a flat disc has no side
 c = miss ? '#4a4447' : star ? '#f4ecd2' : COLORS[lane], dk = miss ? '#221f21' : star ? '#9a7a35' : DARK[lane];
  if (!miss) {                                             // glow under the note
    g2.globalCompositeOperation = 'lighter';
    const halo = g2.createRadialGradient(x, y + dep * .5, 0, x, y + dep * .5, rx * 1.7);
    halo.addColorStop(0, hexA(star ? '#ffffff' : c, .32)); halo.addColorStop(1, 'rgba(0,0,0,0)');
    g2.fillStyle = halo; g2.beginPath(); g2.ellipse(x, y + dep * .5, rx * 1.7, ry * 1.7, 0, 0, Math.PI * 2); g2.fill();
    g2.globalCompositeOperation = 'source-over';
  }
  g2.fillStyle = 'rgba(0,0,0,.5)';                         // shadow on the highway
  g2.beginPath(); g2.ellipse(x, y + dep + ry * .25, rx * 1.02, ry * .8, 0, 0, Math.PI * 2); g2.fill();
  const side = g2.createLinearGradient(x - rx, 0, x + rx, 0);   // the puck's side band
  side.addColorStop(0, dk); side.addColorStop(.45, c); side.addColorStop(1, dk);
  g2.fillStyle = side;
  g2.beginPath(); g2.ellipse(x, y + dep, rx, ry, 0, 0, Math.PI); g2.lineTo(x - rx, y); g2.ellipse(x, y, rx, ry, 0, Math.PI, 0, true); g2.closePath(); g2.fill();
  const body = g2.createRadialGradient(x - rx * .3, y - ry * .5, rx * .08, x, y, rx * 1.05);
  if (miss) { body.addColorStop(0, '#6a6468'); body.addColorStop(1, '#2a2629'); }
  else if (star) { body.addColorStop(0, '#ffffff'); body.addColorStop(.6, '#f4ecd2'); body.addColorStop(1, '#c9a75a'); }
  else { body.addColorStop(0, LIGHT[lane]); body.addColorStop(.5, COLORS[lane]); body.addColorStop(1, DARK[lane]); }
  g2.fillStyle = body;
  g2.beginPath(); g2.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g2.fill();
  g2.strokeStyle = miss ? '#4a4447' : star ? COLORS[lane] : 'rgba(255,255,255,.85)';
  g2.lineWidth = Math.max(1.5, (star ? 4 : 2.5) * s);
  g2.beginPath(); g2.ellipse(x, y, rx * (star ? .8 : .97), ry * (star ? .8 : .97), 0, 0, Math.PI * 2); g2.stroke();
  g2.fillStyle = 'rgba(255,255,255,.55)';                  // gloss
  g2.beginPath(); g2.ellipse(x - rx * .12, y - ry * .4, rx * .55, ry * .24, 0, 0, Math.PI * 2); g2.fill();
  if (star && !miss && !REDUCED) {                         // a twinkle on Boost-phrase notes
    const k = (performance.now() / 300) % (Math.PI * 2), r = rx * .55;
    g2.save(); g2.translate(x + rx * .55, y - ry * .7); g2.rotate(k); g2.fillStyle = 'rgba(255,255,255,.9)';
    g2.beginPath();
    for (let i = 0; i < 8; i++) { const rr = i % 2 ? r * .18 : r * .6, a = i * Math.PI / 4; g2.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    g2.closePath(); g2.fill(); g2.restore();
  }
  if (!miss) cbMark(x, y, ry * .5, lane);
}

// ---------- Fire ----------
// A flame is a stream of soft puffs added as light. Each puff starts white-hot and cools through yellow, orange and
// red as it rises, sways and narrows into a tongue; embers are tiny long-lived sparks, smoke is a dark puff that
// grows. The puffs are drawn once here, one per temperature step.
const FIRE_SPR = (() => {
  const hot = [[255, 250, 235], [255, 226, 140], [255, 184, 70], [255, 128, 30], [230, 72, 18], [140, 28, 10]], out = [];
  const sprite = (c, mid) => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const x = cv.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, `rgba(${c},1)`); gr.addColorStop(.35, `rgba(${c},${mid})`); gr.addColorStop(1, `rgba(${c},0)`);
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return cv;
  };
  for (let i = 0; i < 16; i++) {
    const f = i / 15 * (hot.length - 1), a = hot[Math.floor(f)], b = hot[Math.min(hot.length - 1, Math.floor(f) + 1)];
    out.push(sprite(a.map((v, j) => Math.round(v + (b[j] - v) * (f % 1))), .55));
  }
  out.smoke = sprite([46, 40, 40], .4);
  return out;
})();
// kind: 0 flame, 1 ember, 2 smoke. Speeds in px/s; lift is how fast hot air speeds it upward, sway its flicker.
function puff(list, x, y, vx, vy, r, life, kind, lift, sway) {
  if (list.length < 600) list.push({x, y, vx, vy, r, life: life * (.75 + Math.random() * .5), age: 0, kind, lift, sway, seed: Math.random() * 6.3});
}
// move every puff by dt seconds and draw it: smoke under, fire over it in additive light; burnt-out puffs are dropped
function burn(list, dt) {
  let n = 0;
  for (const f of list) {
    f.age += dt;
    if (f.age >= f.life) continue;
    f.vy -= f.lift * dt; f.vx *= 1 - Math.min(1, 1.5 * dt);
    f.x += (f.vx + Math.sin(f.age * (f.kind === 1 ? 7 : 11) + f.seed) * f.sway) * dt; f.y += f.vy * dt;
    list[n++] = f;
  }
  list.length = n;
  for (const f of list) {
    if (f.kind !== 2) continue;
    const k = f.age / f.life, w = f.r * 2 * (1 + 1.4 * k);
    g2.globalAlpha = .12 * (1 - k) * Math.min(1, k * 4);
    g2.drawImage(FIRE_SPR.smoke, f.x - w / 2, f.y - w / 2, w, w);
  }
  g2.globalCompositeOperation = 'lighter';
  for (const f of list) {
    if (f.kind === 2) continue;
    const k = f.age / f.life, spr = FIRE_SPR[Math.min(15, k * 16 | 0)];
    const w = f.r * 2 * (f.kind === 1 ? 1 : 1.05 - .75 * k), h = f.kind === 1 ? w : w * 1.8;
    g2.globalAlpha = (f.kind === 1 ? 1 : .8) * Math.min(1, (1 - k) * 1.6, f.age * 25);
    g2.drawImage(spr, f.x - w / 2, f.y - h * .62, w, h);
  }
  g2.globalAlpha = 1; g2.globalCompositeOperation = 'source-over';
}

// Highway looks, picked in the song menu: surface from far to near, lane lines, beat lines and far fog (r,g,b)
const SKINS = {
  classic: {name: 'Classic', top: 'rgba(8,6,10,.9)', mid: 'rgba(22,17,26,.95)', near: 'rgba(38,29,44,.97)', lane: 'rgba(255,255,255,.07)', beat: '255,246,226', fog: '8,6,10'},
  neon: {name: 'Neon', top: 'rgba(2,3,10,.92)', mid: 'rgba(6,8,26,.96)', near: 'rgba(14,10,44,.97)', lane: 'rgba(120,220,255,.3)', beat: '140,230,255', fog: '2,3,10', glow: true},
  wood: {name: 'Fretboard', top: 'rgba(20,11,6,.94)', mid: 'rgba(54,30,15,.97)', near: 'rgba(88,50,25,.98)', lane: 'rgba(232,224,206,.24)', beat: '228,228,234', fog: '14,8,5', grain: true}
};
let skin = load('rock-skin', 'classic');
if (!SKINS[skin]) skin = 'classic';
$('d-skin').replaceChildren(...Object.entries(SKINS).map(([k, v]) => new Option(v.name, k)));
$('d-skin').value = skin;
$('d-skin').addEventListener('change', e => { skin = e.target.value; save('rock-skin', skin); });

// Boost: electric arcs crawl along both rails and now and then jump across the highway. The bolts are rebuilt
// from new random points about 16 times a second, which is what makes them crackle.
function lightning(p, E, Y, Sz, L, now) {
  if (!p.bolts || now - p.boltT > 60) {
    p.boltT = now; p.bolts = [];
    for (const k of [0, L]) for (let n = 0; n < 2; n++) {       // two strands a rail: one tight, one wild
      const pts = [];
      for (let z = -.12; z <= 1.001; z += .07) { const s = Sz(z); pts.push([E(k, z) + (Math.random() - .5) * (n ? 30 : 12) * s, Y(z) + (Math.random() - .5) * 6 * s]); }
      p.bolts.push(pts);
    }
    if (Math.random() < .35) {                                   // an arc from rail to rail
      const z = Math.random() * .8, s = Sz(z), pts = [];
      for (let i = 0; i <= 8; i++) pts.push([E(L * i / 8, z), Y(z) + (i % 8 ? (Math.random() - .5) * 28 * s : 0)]);
      p.bolts.push(pts);
    }
  }
  g2.save();
  g2.globalCompositeOperation = 'lighter'; g2.lineJoin = g2.lineCap = 'round';
  const fl = .7 + .3 * Math.random();
  for (const [w, c] of [[9, `rgba(60,220,210,${.16 * fl})`], [4, `rgba(140,240,255,${.4 * fl})`], [1.4, `rgba(240,255,255,${.95 * fl})`]]) {
    g2.strokeStyle = c; g2.lineWidth = w;
    for (const pts of p.bolts) { g2.beginPath(); pts.forEach(([x, y], i) => (i ? g2.lineTo(x, y) : g2.moveTo(x, y))); g2.stroke(); }
  }
  g2.restore();
}

function highway(p, t, vx, vw, e) {
  const sk = SKINS[skin];
  const L = p.D.lanes, slow = Number($('d-speed')?.value) || 0, travel = p.D.travel / (1 - slow), yHit = H * .82, yTop = H * .07, F = 3;
  const wb = Math.min(vw * (p.ghost ? .96 : .62), L * 150, H * 1.05), cx = vx + vw / 2, yv = (yTop * (1 + F) - yHit) / F;
  const Sz = z => 1 / (1 + F * z), Y = z => yv + (yHit - yv) * Sz(z);
  const X = (lane, z) => cx + (lane + .5 - L / 2) * (wb / L) * Sz(z);
  const E = (edge, z) => cx + (edge - L / 2) * (wb / L) * Sz(z);
  p.geo = {cx, wb, X, Y};
  const zt = tt => (tt - t) / travel, z0 = -.18, now = performance.now();
  const baseMult = Math.min(4, 1 + Math.floor(p.stats.combo / 10)), rail = p.surgeOn ? '#56d6c9' : MULT_COL[baseMult - 1];
  g2.save();
  if (p.shake > .02) { g2.translate((Math.random() - .5) * 3 * p.shake, (Math.random() - .5) * 2 * p.shake); p.shake *= .88; }
  // Boost: the highway leans in with a small punch as it starts, and eases back when it ends
  const cdt = Math.min(.05, (now - (p.camT || now)) / 1000);
  p.camT = now;
  if (p.surgeOn && !p.camOn) p.camKick = 1;
  p.camOn = p.surgeOn; p.camKick = (p.camKick || 0) * Math.exp(-cdt * 6);
  p.cam = (p.cam || 0) + ((p.surgeOn ? 1 : 0) - (p.cam || 0)) * Math.min(1, cdt * 5);
  if (!REDUCED && (p.cam > .003 || p.camKick > .01)) { const k = 1 + .035 * p.cam + .05 * p.camKick; g2.translate(cx, yHit); g2.scale(k, k); g2.translate(-cx, -yHit); }

  // surface, lane tints and moving fret lines
  const quad = (e0, e1, za, zb) => { g2.beginPath(); g2.moveTo(E(e0, za), Y(za)); g2.lineTo(E(e1, za), Y(za)); g2.lineTo(E(e1, zb), Y(zb)); g2.lineTo(E(e0, zb), Y(zb)); g2.closePath(); };
  quad(0, L, z0, 1);
  const hw = g2.createLinearGradient(0, Y(1), 0, Y(z0));
  hw.addColorStop(0, sk.top); hw.addColorStop(.6, p.surgeOn ? 'rgba(10,40,38,.95)' : sk.mid); hw.addColorStop(1, p.surgeOn ? 'rgba(16,64,60,.97)' : sk.near);
  g2.fillStyle = hw; g2.fill();
  if (p.surgeOn) { g2.fillStyle = `rgba(86,214,201,${.04 + .07 * (G.kick || 0)})`; g2.fill(); }   // Boost: the surface breathes with the beat
  if (sk.grain) {                                            // wood grain: dark streaks running the length of the board
    g2.lineWidth = 1;
    for (let i = 1; i < 14; i++) {
      const ed = L * ((i * .618) % 1);
      g2.strokeStyle = `rgba(18,9,4,${.16 + (i % 3) * .09})`; g2.beginPath(); g2.moveTo(E(ed, z0), Y(z0)); g2.lineTo(E(ed, 1), Y(1)); g2.stroke();
    }
  }
  quad(L * .3, L * .7, z0, 1);                               // soft sheen down the middle
  const sheen = g2.createLinearGradient(E(L * .3, 0), 0, E(L * .7, 0), 0);
  sheen.addColorStop(0, 'rgba(255,255,255,0)'); sheen.addColorStop(.5, `rgba(255,255,255,${.035 + .03 * e})`); sheen.addColorStop(1, 'rgba(255,255,255,0)');
  g2.fillStyle = sheen; g2.fill();
  for (let l = 0; l < L; l++) {
    quad(l + .04, l + .96, z0, .14);
    g2.fillStyle = hexA(COLORS[l], (sk.glow ? .13 : .07) + .25 * p.flash[l]); g2.fill();
  }
  // beat lines: a soft glow under a crisp core, a little brighter on the first beat of a bar
  // and for a moment as they cross the strike line, so the eye feels the pulse without chasing it
  const beatLine = (z, bar) => {
    if (z > 1 || z < z0) return;
    const near = Math.max(0, 1 - Math.abs(z) / .06), k = Sz(z), x0 = E(.02, z), x1 = E(L - .02, z), y = Y(z);
    g2.strokeStyle = `rgba(${sk.beat},${((bar ? .11 : .08) + .05 * near) * MIX.beat / 100})`; g2.lineWidth = (bar ? 9 : 7) * k;
    g2.beginPath(); g2.moveTo(x0, y); g2.lineTo(x1, y); g2.stroke();
    g2.strokeStyle = `rgba(${sk.beat},${((bar ? .58 : .42) + .2 * near) * MIX.beat / 100})`; g2.lineWidth = Math.max(1, (bar ? 2.8 : 2) * k);
    g2.beginPath(); g2.moveTo(x0, y); g2.lineTo(x1, y); g2.stroke();
  };
  g2.lineCap = 'round';
  if (G.beats?.length) {                                     // Clone Hero songs: the chart's own tempo map
    const from = t + z0 * travel;
    let i = G.beatPtr || 0;
    while (i > 0 && G.beats[i - 1].t >= from) i--;
    while (i < G.beats.length && G.beats[i].t < from) i++;
    G.beatPtr = i;
    for (; i < G.beats.length && zt(G.beats[i].t) <= 1; i++) beatLine(zt(G.beats[i].t), G.beats[i].bar);
  } else {
    const step = G.noBeats || G.video ? .5 : G.spb, beat0 = Math.ceil((t + z0 * travel) / step);
    for (let b = beat0; zt(b * step) <= 1; b++) beatLine(zt(b * step), !G.noBeats && !G.video && (b - COUNT) % 4 === 0);
  }
  g2.lineCap = 'butt';
  for (let k = 1; k < L; k++) {
    g2.beginPath(); g2.moveTo(E(k, z0), Y(z0)); g2.lineTo(E(k, 1), Y(1));
    if (sk.glow) { g2.strokeStyle = 'rgba(120,220,255,.09)'; g2.lineWidth = 8; g2.stroke(); }   // neon tubes between the lanes
    g2.strokeStyle = sk.lane; g2.lineWidth = sk.grain ? 2.2 : 1.5; g2.stroke();
  }
  quad(0, L, .72, 1);
  const fog = g2.createLinearGradient(0, Y(1), 0, Y(.72));
  fog.addColorStop(0, `rgba(${sk.fog},.95)`); fog.addColorStop(1, `rgba(${sk.fog},0)`);
  g2.fillStyle = fog; g2.fill();
  // rails glow in the multiplier's colour; flames at ×4; lightning during Boost
  for (const k of [0, L]) {
    g2.strokeStyle = hexA(rail, .22 + .3 * e); g2.lineWidth = 12;
    g2.beginPath(); g2.moveTo(E(k, z0), Y(z0)); g2.lineTo(E(k, 1), Y(1)); g2.stroke();
    g2.strokeStyle = rail; g2.lineWidth = 5;
    g2.beginPath(); g2.moveTo(E(k, z0), Y(z0)); g2.lineTo(E(k, 1), Y(1)); g2.stroke();
    g2.strokeStyle = 'rgba(255,255,255,.55)'; g2.lineWidth = 1.5;   // chrome highlight on the rail
    g2.beginPath(); g2.moveTo(E(k, z0), Y(z0)); g2.lineTo(E(k, 1), Y(1)); g2.stroke();
  }
  if (p.surgeOn && !REDUCED && !OPT.low) lightning(p, E, Y, Sz, L, now);
  // streak fire along the whole outer rails, from the bottom edge to the far end: small flames at ×4, a steady
  // burn from a 50-note streak, taller with a few embers and wisps of smoke from 100. A broken streak stops new
  // flames; the ones already lit burn out on their own.
  const combo = p.stats.combo, tier = baseMult < 4 ? 0 : combo >= 100 ? 3 : combo >= 50 ? 2 : 1;
  const fdt = Math.min(.05, (now - (p.fireT || now)) / 1000), u = H / 800;
  p.fireT = now; p.fire ||= [];
  if (tier && !REDUCED && !OPT.low) {
    const [rate, size, life] = [null, [30, .6, .4], [100, 1, .5], [150, 1.15, .6]][tier];
    p.fireAcc = (p.fireAcc || 0) + rate * fdt;
    for (; p.fireAcc >= 1; p.fireAcc--) {
      // an even spread along the rail's length on screen: pick a height, then the depth that sits there
      const yy = Y(1) + Math.random() * (Math.min(Y(z0), H + 10) - Y(1)), z = ((yHit - yv) / (yy - yv) - 1) / F;   // the near end runs off the screen
      const side = Math.random() < .5 ? 0 : L, dir = side ? 1 : -1, s = Sz(z) * u;
      const x = E(side, z) + dir * Math.random() * 5 * s, y = Y(z);
      puff(p.fire, x, y, (dir * 12 + (Math.random() - .5) * 16) * s, -(55 + Math.random() * 55) * s * Math.sqrt(size), (8 + Math.random() * 8) * size * s, life, 0, 90 * s, 20 * s);
      if (tier === 3 && Math.random() < .07) puff(p.fire, x, y, dir * 26 * s, -(120 + Math.random() * 70) * s, (1.4 + Math.random() * 1.2) * s, 1.2, 1, 50 * s, 34 * s);
      if (tier === 3 && Math.random() < .04) puff(p.fire, x + dir * 8 * s, y - 16 * s, dir * 10 * s, -(26 + Math.random() * 18) * s, 13 * size * s, 1.1, 2, 22 * s, 12 * s);
    }
  }
  if (tier >= 2 && !OPT.low) {                               // a faint heat glow hugging the burning rails
    const fl = REDUCED ? .85 : .75 + .25 * Math.sin(now / 53) * Math.sin(now / 131 + 1);
    const hg = g2.createLinearGradient(0, Y(z0), 0, Y(1));
    hg.addColorStop(0, `rgba(255,140,40,${(tier === 3 ? .16 : .1) * fl})`); hg.addColorStop(1, 'rgba(255,90,20,.02)');
    g2.globalCompositeOperation = 'lighter'; g2.strokeStyle = hg; g2.lineCap = 'round';
    for (const k of [0, L]) for (const w of tier === 3 ? [24, 10] : [18, 8]) {
      g2.lineWidth = w * u; g2.beginPath(); g2.moveTo(E(k, z0), Y(z0)); g2.lineTo(E(k, 1), Y(1)); g2.stroke();
    }
    g2.globalCompositeOperation = 'source-over'; g2.lineCap = 'butt';
  }
  if (p.fire.length) burn(p.fire, fdt);

  // targets with a light column when hit
  g2.font = '600 15px Figtree, sans-serif'; g2.textAlign = 'center'; g2.textBaseline = 'middle';
  for (let l = 0; l < L; l++) {
    const x = X(l, 0), y = Y(0), rx = wb / L * .38;
    if (p.flash[l] > .02) {
      g2.globalCompositeOperation = 'lighter';
      const col = g2.createLinearGradient(0, y, 0, Y(.7));
      col.addColorStop(0, hexA(COLORS[l], .45 * p.flash[l])); col.addColorStop(1, 'rgba(0,0,0,0)');
      g2.fillStyle = col;
      g2.beginPath(); g2.moveTo(X(l, 0) - rx, y); g2.lineTo(X(l, 0) + rx, y); g2.lineTo(X(l, .7) + rx * Sz(.7), Y(.7)); g2.lineTo(X(l, .7) - rx * Sz(.7), Y(.7)); g2.closePath(); g2.fill();
      g2.globalCompositeOperation = 'source-over';
      p.flash[l] *= .86;
    }
    const down = p.pressed[l] ? rx * .1 : 0, dep = rx * .22;
    if (p.pressed[l]) {
      g2.globalCompositeOperation = 'lighter';
      const halo = g2.createRadialGradient(x, y, 0, x, y, rx * 1.8);
      halo.addColorStop(0, hexA(COLORS[l], .55)); halo.addColorStop(1, 'rgba(0,0,0,0)');
      g2.fillStyle = halo; g2.beginPath(); g2.ellipse(x, y, rx * 1.8, rx * .95, 0, 0, Math.PI * 2); g2.fill();
      g2.globalCompositeOperation = 'source-over';
    }
    g2.fillStyle = '#0a080b';                                // housing under the button
    g2.beginPath(); g2.ellipse(x, y + dep, rx * 1.12, rx * .58, 0, 0, Math.PI * 2); g2.fill();
    const rim = g2.createLinearGradient(x - rx, 0, x + rx, 0);
    rim.addColorStop(0, DARK[l]); rim.addColorStop(.5, COLORS[l]); rim.addColorStop(1, DARK[l]);
    g2.fillStyle = rim; g2.beginPath(); g2.ellipse(x, y + down + dep * .55, rx * 1.04, rx * .54, 0, 0, Math.PI * 2); g2.fill();
    const tg = g2.createRadialGradient(x, y + down - rx * .2, 2, x, y + down, rx);
    if (p.pressed[l]) { tg.addColorStop(0, '#ffffff'); tg.addColorStop(.35, LIGHT[l]); tg.addColorStop(1, COLORS[l]); } else { tg.addColorStop(0, '#3a3140'); tg.addColorStop(1, '#120e15'); }
    g2.fillStyle = tg; g2.strokeStyle = COLORS[l]; g2.lineWidth = 4;
    g2.beginPath(); g2.ellipse(x, y + down, rx * .9, rx * .45, 0, 0, Math.PI * 2); g2.fill(); g2.stroke();
    g2.strokeStyle = 'rgba(255,255,255,.3)'; g2.lineWidth = 1.5;
    g2.beginPath(); g2.ellipse(x, y + down - 1, rx * .62, rx * .28, 0, Math.PI * 1.1, Math.PI * 1.9); g2.stroke();
    if (p.ghost) continue;                                   // a partner's view has no key caps
    const kl = p.layout.letters[l], kw = Math.max(26, g2.measureText(kl).width + 16), ky = y + rx * .5 + 26;
    g2.fillStyle = p.pressed[l] ? COLORS[l] : 'rgba(20,16,22,.85)'; g2.strokeStyle = hexA(COLORS[l], .6); g2.lineWidth = 1.5;
    g2.beginPath(); g2.roundRect(x - kw / 2, ky - 12, kw, 24, 7); g2.fill(); g2.stroke();
    g2.fillStyle = p.pressed[l] ? '#141014' : '#efe9e1';
    g2.fillText(kl, x, ky + 1);
  }

  // notes: holds first, then chord bars, then gems far to near
  const gems = p.gems;
  while (p.vis < gems.length && gems[p.vis].t + gems[p.vis].tail < t - .6) p.vis++;
  let lastI = p.vis;
  while (lastI < gems.length && zt(gems[lastI].t) <= 1) lastI++;
  for (let k = p.vis; k < lastI; k++) {
    const g = gems[k];
    if (!g.tail || (g.hit && g.hit !== 'miss' && !g.holding && !g.dropped)) continue;
    const zEnd = Math.min(1, zt(g.t + g.tail)), zHead = Math.max(z0, g.holding ? 0 : zt(g.t));
    if (zEnd <= zHead) continue;
    const dead = g.dropped || g.hit === 'miss', col = dead ? '#5a5458' : COLORS[g.lane];
    for (const [wMul, alpha, c] of [[.3, .35, col], [.12, 1, col], [.05, g.holding ? .9 : 0, '#ffffff']]) {
      if (!alpha) continue;
      const w0 = wb / L * wMul * Sz(zHead), w1 = wb / L * wMul * Sz(zEnd), wob = g.holding && !REDUCED ? Math.sin(now / 28) * (p.whammy ? 3 : .625) : 0;
      g2.globalAlpha = dead ? .5 : alpha * (g.holding ? 1 : .85); g2.fillStyle = c;
      g2.beginPath();
      g2.moveTo(X(g.lane, zHead) - w0 + wob, Y(zHead)); g2.lineTo(X(g.lane, zHead) + w0 + wob, Y(zHead));
      g2.lineTo(X(g.lane, zEnd) + w1, Y(zEnd)); g2.lineTo(X(g.lane, zEnd) - w1, Y(zEnd)); g2.closePath(); g2.fill();
    }
    g2.globalAlpha = 1;
    if (g.holding) {                                         // where a held note meets the line it burns white-hot and flickers
      const x = X(g.lane, 0), y = Y(0), r = wb / L * (.44 + (REDUCED ? 0 : .08 * Math.sin(now / 37))), fg = g2.createRadialGradient(x, y, 0, x, y, r);
      fg.addColorStop(0, 'rgba(255,255,255,.9)'); fg.addColorStop(.35, hexA(COLORS[g.lane], .6)); fg.addColorStop(1, 'rgba(0,0,0,0)');
      g2.globalCompositeOperation = 'lighter'; g2.fillStyle = fg; g2.beginPath(); g2.ellipse(x, y, r, r * .62, 0, 0, Math.PI * 2); g2.fill(); g2.globalCompositeOperation = 'source-over';
    }
    if (g.holding && !REDUCED && Math.random() < .35) spark(p, g.lane);
  }
  for (let k = p.vis; k < lastI; k++) {                // a bar joins the notes of a chord
    const g = gems[k], nx = gems[k + 1];
    if (!nx || Math.abs(nx.t - g.t) > .001 || (g.hit && g.hit !== 'miss')) continue;
    let j = k + 1;
    while (j + 1 < lastI && Math.abs(gems[j + 1].t - g.t) <= .001) j++;
    const z = zt(g.t);
    if (z < z0 || (z < .34 && G.mods?.hidden && !p.ghost)) continue;
    g2.strokeStyle = 'rgba(255,255,255,.35)'; g2.lineWidth = 7 * Sz(z); g2.lineCap = 'round';
    g2.beginPath(); g2.moveTo(X(g.lane, z), Y(z)); g2.lineTo(X(gems[j].lane, z), Y(z)); g2.stroke();
    k = j;
  }
  for (let k = lastI - 1; k >= p.vis; k--) {
    const g = gems[k], z = zt(g.t);
    if (z < z0 || (g.hit && g.hit !== 'miss')) continue;
    const rx = wb / L * .38 * Sz(z), fade = G.mods?.hidden && !p.ghost ? Math.max(0, Math.min(1, (z - .16) / .18)) : 1;   // hidden notes: gone before the line
    if (!fade) continue;
    g2.globalAlpha = fade;
    gem(X(g.lane, z), Y(z), rx, rx * .52, g.lane, g.surge !== null, g.hit === 'miss', Sz(z));
    g2.globalAlpha = 1;
  }

  // hit effects
  g2.globalCompositeOperation = 'lighter';
  for (const s of p.sparks) {
    s.x += s.vx; s.y += s.vy; s.vy += .32; s.life -= .04;
    if (s.life <= 0) continue;
    g2.globalAlpha = s.life; g2.strokeStyle = s.c; g2.lineWidth = s.w;
    g2.beginPath(); g2.moveTo(s.x, s.y); g2.lineTo(s.x - s.vx * 2.2, s.y - s.vy * 2.2); g2.stroke();
  }
  g2.globalAlpha = 1; g2.globalCompositeOperation = 'source-over';
  p.sparks = p.sparks.filter(s => s.life > 0);
  for (const f of p.fx || []) {
    const age = (now - f.t0) / 1000;
    if (f.kind === 'ring' && age < .35) {
      const k = age / .35, rx = wb / L * .38 * (1 + .65 * k), x = X(f.lane, 0), y = Y(0), gold = f.grade === 'perfect';
      g2.strokeStyle = hexA(gold ? '#ffe9a8' : COLORS[f.lane], 1 - k); g2.lineWidth = 2.5 * (1 - k) + .5;
      g2.beginPath(); g2.ellipse(x, y, rx, rx * .5, 0, 0, Math.PI * 2); g2.stroke();
      g2.globalCompositeOperation = 'lighter';
      if (age < .14) {                                         // the strike itself: a white-hot flash in the lane's colour
        const a = 1 - age / .14, r0 = wb / L * .55, fg = g2.createRadialGradient(x, y, 0, x, y, r0);
        fg.addColorStop(0, `rgba(255,255,255,${.7 * a})`); fg.addColorStop(.4, hexA(gold ? '#ffd166' : COLORS[f.lane], .5 * a)); fg.addColorStop(1, 'rgba(0,0,0,0)');
        g2.fillStyle = fg; g2.beginPath(); g2.ellipse(x, y, r0, r0 * .6, 0, 0, Math.PI * 2); g2.fill();
      }
      if (gold && !REDUCED) {                                  // a perfect hit throws a golden star and a second, wider ring
        const len = wb / L * (.45 + .6 * k);
        g2.strokeStyle = `rgba(255,236,170,${(1 - k) ** 2})`; g2.lineWidth = 2.5 * (1 - k) + .5;
        g2.beginPath(); g2.moveTo(x - len, y); g2.lineTo(x + len, y); g2.moveTo(x, y - len * .9); g2.lineTo(x, y + len * .3); g2.stroke();
        g2.beginPath(); g2.ellipse(x, y, rx * 1.35, rx * .68, 0, 0, Math.PI * 2); g2.stroke();
      }
      g2.globalCompositeOperation = 'source-over';
    } else if (f.kind === 'bad' && age < .3) {
      const rx = wb / L * .4;
      g2.strokeStyle = `rgba(229,72,77,${1 - age / .3})`; g2.lineWidth = 5;
      g2.beginPath(); g2.ellipse(X(f.lane, 0), Y(0), rx, rx * .5, 0, 0, Math.PI * 2); g2.stroke();
    } else if (f.kind === 'word' && age < .55) {
      const k = age / .55, [txt, col] = JUDGE[f.grade];
      g2.globalAlpha = 1 - k * k; g2.fillStyle = col;
      g2.font = `800 ${Math.round(13 + 7 * (1 - k) ** 3 + Math.min(4, wb / 160))}px Figtree, sans-serif`;
      g2.fillText(txt, X(f.lane, 0), Y(0) - 46 - 34 * k);
      if (f.off) { g2.font = '800 11px Figtree, sans-serif'; g2.fillStyle = f.off < 0 ? '#8fe8ff' : '#ff9f43'; g2.fillText(f.off < 0 ? '▲ EARLY' : '▼ LATE', X(f.lane, 0), Y(0) - 30 - 34 * k); }
      g2.globalAlpha = 1;
    } else if (f.kind === 'boost' && age < 1.1) {
      const k = age / 1.1;
      if (age < .5 && !REDUCED) {                              // a wave of light runs up the highway as Boost kicks in
        const z = age / .5 * .9;
        g2.globalCompositeOperation = 'lighter'; g2.strokeStyle = `rgba(140,240,255,${1 - age / .5})`; g2.lineWidth = 12 * Sz(z);
        g2.beginPath(); g2.moveTo(E(0, z), Y(z)); g2.lineTo(E(L, z), Y(z)); g2.stroke(); g2.globalCompositeOperation = 'source-over';
      }
      g2.globalAlpha = 1 - k; g2.fillStyle = '#8fe8ff';
      g2.font = `800 ${Math.round(Math.min(90, vw / 7) * (1 + .3 * (1 - k)))}px Figtree, sans-serif`;
      g2.fillText('BOOST!', cx, H * .42);
      g2.globalAlpha = 1;
    }
  }
  if (p.fx) p.fx = p.fx.filter(f => now - f.t0 < 1200);
  g2.restore();
  if (!p.ghost) playerHud(p, t, vx, vw, baseMult);
}

// ---------- Room partners, live: a small highway for each of them, top left ----------
// Each player sends what a watcher needs about 15 times a second: the lanes held down, the streak, and how the
// notes around the line were judged. The watcher builds the same chart and plays it back a quarter second
// behind, so a result has arrived by the time its note reaches the line. (Inside a Claude artifact the room only
// carries presence, so there it updates about 3 times a second.)
const GHOST_LAG = .25;
// Reactions: keys 1-4 during an online song; each floats up over your little highway on the others' screens
const EMOTES = ['🔥', '👏', '😂', '😱'];
function sendEmote(i) {
  if (!G || G.video) return;
  G.emote = [i, (G.emote?.[1] || 0) + 1];                    // [which, count]: sent with the live play, a new count means a new one
  G.players[0].emote = {i, t0: performance.now()};
}
function emoteAt(em, x, y, size) {
  const age = em ? (performance.now() - em.t0) / 1800 : 1;
  if (age >= 1) return;
  g2.save();
  g2.globalAlpha = Math.min(1, (1 - age) * 3); g2.font = `${Math.round(size * (1 + .25 * Math.min(1, age * 6)))}px serif`; g2.textAlign = 'center'; g2.textBaseline = 'middle';
  g2.fillText(EMOTES[em.i], x, y - (REDUCED ? 0 : 30 * age));
  g2.restore();
}
function livePacket(t) {
  const p = G.players[0], gs = p.gems, a = Math.min(p.vis, gs.length);   // p.vis: the first note still on screen
  let r = '';
  for (let i = a; i < gs.length && gs[i].t <= t + .25 && r.length < 400; i++) {
    const g = gs[i], c = !g.hit ? '-' : g.hit === 'miss' ? 'm' : g.dropped ? 'd' : g.hit === 'good' ? 'o' : g.hit[0];   // p g o: perfect, great, good
    r += g.holding ? c.toUpperCase() : c;                      // capital: still held
  }
  return {s: G.liveSeq = (G.liveSeq || 0) + 1, run: G.runId, t: +t.toFixed(3), part: p.part, diff: DIFFS.indexOf(p.D), inst: p.c.inst, n: gs.length, a, r, mir: G.mods?.mirror ? 1 : 0, e: G.emote,
          d: p.pressed.reduce((m, on, l) => m | (on ? 1 << l : 0), 0), c: p.stats.combo, b: p.surgeOn ? 1 : 0, f: p.failed ? 1 : 0};
}
// what arrives comes from another browser: check its shape before using it
const okLive = lv => lv && typeof lv === 'object' && typeof lv.r === 'string' && lv.r.length <= 400 && Number.isInteger(lv.a) && lv.a >= 0 && lv.a < 1e5
  && Number.isInteger(lv.diff) && !!DIFFS[lv.diff] && typeof lv.t === 'number' && typeof lv.part === 'string';
function makeGhost(lv, key) {
  const s = LIST[songIdx], inst = S.byId(lv.inst);
  const gems = s.ch ? chGems(s.ch, lv.part, lv.diff) : inst && ['lead', 'bass', 'drums'].includes(lv.part) ? chart(songIdx, lv.diff, inst, lv.part).map(g => ({...g, hit: null, holding: false, dropped: false})) : [];
  if (lv.mir) for (const g of gems) g.lane = DIFFS[lv.diff].lanes - 1 - g.lane;
  return {ghost: true, key, D: DIFFS[lv.diff], gems, vis: 0, ptr: 0, res: [], q: [], stats: {combo: 0}, flash: Array(5).fill(0), pressed: Array(5).fill(false), sparks: [], surgeOn: false, failed: false};
}
function drawGhosts(t, e) {
  if (mode !== 'online' || !room) return;
  const spec = !!G.spec, list = roomPeers.filter(p => !p.isMe && p.presence.run === G.runId && ['play', 'failed'].includes(p.presence.st)).slice(0, spec ? 4 : 3);
  if (!list.length) return;
  G.ghosts ||= new Map();
  const tg = t - GHOST_LAG, wbMain = G.players[0].geo?.wb || W * .5, head = spec ? 28 : 18, top = 46, gap = spec ? 14 : 8;
  // sized to stay clear of your own highway, which is narrow up there
  // a spectator gets everyone large, side by side; a player gets small panels clear of their own highway
  const pw = spec ? Math.min((W - 32) / list.length - gap, (H - top - head - 20) / 1.3) : Math.max(72, Math.min(H * .13, (W / 2 - wbMain * .27 - 24) / list.length - 8));
  const ph = pw * 1.3, sc = ph / H, x0 = spec ? (W - list.length * (pw + gap) + gap) / 2 : 16;   // small on purpose: a glance, not a second screen
  list.forEach((peer, k) => {
    let gh = G.ghosts.get(peer.id);
    for (const lv of room.liveOf ? room.liveOf(peer.id) : [peer.presence.lv]) {
      if (!okLive(lv) || lv.run !== G.runId) continue;
      const key = `${lv.part}|${lv.diff}|${lv.inst}|${lv.mir ? 1 : 0}`;
      if (!gh || gh.key !== key) G.ghosts.set(peer.id, gh = makeGhost(lv, key));
      gh.bad = gh.gems.length !== lv.n;                        // a different chart over there: nothing honest to show
      if (gh.bad || lv.s === gh.seq) continue;
      gh.seq = lv.s;                                           // a new packet: note results now, keys and streak when their moment comes
      if (Array.isArray(lv.e) && lv.e[1] !== gh.eSeq) { gh.eSeq = lv.e[1]; gh.emote = {i: lv.e[0] & 3, t0: performance.now()}; }
      for (let i = 0; i < lv.r.length; i++) gh.res[lv.a + i] = lv.r[i];
      gh.q.push([lv.t, lv.d | 0, lv.c | 0, !!lv.b, !!lv.f]);
      if (gh.q.length > 80) gh.q.shift();
    }
    if (!gh || gh.bad || !gh.gems.length) return;
    const gs = gh.gems;
    while (gh.q.length && gh.q[0][0] <= tg) {
      const [, d, c, b, f] = gh.q.shift();
      gh.pressed = gh.pressed.map((_, l) => !!(d >> l & 1)); gh.stats.combo = c; gh.surgeOn = b; gh.failed = f;
    }
    while (gh.ptr < gs.length && gs[gh.ptr].t + (gs[gh.ptr].tail || 0) < tg - 1) gh.ptr++;
    for (let i = gh.ptr; i < gs.length && gs[i].t <= tg + .05; i++) {
      const g = gs[i], r = gh.res[i];
      if (!r || r === '-') continue;                           // not judged over there yet
      if (r === 'm') { if (!g.hit && tg > g.t + WIN.good) g.hit = 'miss'; continue; }
      if (tg < g.t - .02) continue;                            // hit a touch early: shown as the note reaches the line
      if (!g.hit) {
        g.hit = {p: 'perfect', g: 'great', o: 'good'}[r.toLowerCase()] || 'good';
        if (gh.geo) { gh.flash[g.lane] = 1; fx(gh, {kind: 'ring', lane: g.lane, grade: g.hit}); spark(gh, g.lane, g.hit === 'perfect'); }
      }
      g.holding = r !== r.toLowerCase(); g.dropped = r === 'd';
    }
    const x = x0 + k * (pw + gap), score = Number(peer.presence.score) || 0;
    g2.save();
    g2.fillStyle = 'rgba(12,9,12,.8)'; g2.beginPath(); g2.roundRect(x, top, pw, ph + head, 8); g2.fill();
    g2.strokeStyle = 'rgba(216,180,108,.35)'; g2.lineWidth = 1.5; g2.stroke();
    g2.font = `600 ${spec ? 15 : 10}px Figtree, sans-serif`; g2.textBaseline = 'middle';
    g2.textAlign = 'right'; g2.fillStyle = '#ffd166'; g2.fillText(score.toLocaleString(), x + pw - 6, top + head / 2 + 1);
    g2.textAlign = 'left'; g2.fillStyle = '#efe9e1'; g2.fillText(peerName(peer), x + 6, top + head / 2 + 1, Math.max(10, pw - 18 - g2.measureText(score.toLocaleString()).width));
    g2.beginPath(); g2.roundRect(x + 1, top + head, pw - 2, ph - 1, [0, 0, 7, 7]); g2.clip();
    g2.translate(x, top + head); g2.scale(sc, sc);
    highway(gh, tg, 0, pw / sc, e);
    g2.restore();
    if (gh.failed) {
      g2.fillStyle = 'rgba(5,4,5,.65)'; g2.beginPath(); g2.roundRect(x, top + head, pw, ph, [0, 0, 8, 8]); g2.fill();
      g2.fillStyle = '#e5484d'; g2.font = '800 11px Figtree, sans-serif'; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.fillText('FAILED', x + pw / 2, top + head + ph / 2, pw - 6);
    }
    emoteAt(gh.emote, x + pw / 2, top + head + ph * .5, 30);
  });
}

// Score, multiplier, streak and stars to the left of the highway; Boost and crowd meters to the right
function playerHud(p, t, vx, vw, baseMult) {
  const {cx, wb} = p.geo, st = p.stats;
  const m = mult(p), ring = m >= (p.surgeOn ? 8 : 4) ? 1 : (st.combo % 10) / 10, mc = p.surgeOn ? '#56d6c9' : MULT_COL[baseMult - 1];
  const total = G.coop ? bandScore() : st.score;
  p.shown = (p.shown || 0) + (total - (p.shown || 0)) * .25;   // the score rolls up
  if (G.players.length > 1) {
    g2.fillStyle = '#efe9e1'; g2.font = '700 15px Figtree, sans-serif'; g2.textAlign = 'center';
    g2.fillText(`Player ${p.k + 1} · ${p.inst.title} · ${p.D.label}`, cx, H * .035);
  }
  const glass = (x, y, w, h) => {                            // a dark glass card with a gold edge
    const gr = g2.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, 'rgba(32,25,30,.82)'); gr.addColorStop(1, 'rgba(12,9,12,.86)');
    g2.fillStyle = gr; g2.beginPath(); g2.roundRect(x, y, w, h, 16); g2.fill();
    g2.strokeStyle = 'rgba(216,180,108,.35)'; g2.lineWidth = 1.5; g2.stroke();
    g2.strokeStyle = 'rgba(255,255,255,.08)'; g2.beginPath(); g2.moveTo(x + 16, y + 1.5); g2.lineTo(x + w - 16, y + 1.5); g2.stroke();
  };
  // score card, left of the highway (scaled down when space is tight)
  const roomL = cx - wb / 2 - vx - 24, scL = Math.max(.5, Math.min(1, roomL / 200, H * .42 / 232));   // fits short phone screens too
  g2.save(); g2.translate(cx - wb / 2 - 22 - 190 * scL, H * .44); g2.scale(scL, scL);
  glass(0, 0, 190, 232);
  g2.textAlign = 'left'; g2.textBaseline = 'alphabetic';
  g2.fillStyle = '#a89f95'; g2.font = '700 12px Figtree, sans-serif'; g2.fillText(G.coop ? 'BAND SCORE' : 'SCORE', 18, 28);
  g2.fillStyle = '#efe9e1'; g2.font = '800 34px Figtree, sans-serif'; g2.fillText(Math.floor(p.shown).toLocaleString(), 18, 64, 156);
  const mx = 52, my = 124;
  if (m > 1) { g2.fillStyle = hexA(mc, .18); g2.beginPath(); g2.arc(mx, my, 44, 0, Math.PI * 2); g2.fill(); }
  g2.fillStyle = '#100c10'; g2.beginPath(); g2.arc(mx, my, 31, 0, Math.PI * 2); g2.fill();
  g2.strokeStyle = '#2a2427'; g2.lineWidth = 7; g2.beginPath(); g2.arc(mx, my, 36, 0, Math.PI * 2); g2.stroke();
  g2.strokeStyle = mc; g2.lineCap = 'round'; g2.beginPath(); g2.arc(mx, my, 36, -Math.PI / 2, -Math.PI / 2 + ring * Math.PI * 2); g2.stroke(); g2.lineCap = 'butt';
  g2.fillStyle = m > 1 ? mc : '#efe9e1'; g2.font = '800 24px Figtree, sans-serif'; g2.textAlign = 'center'; g2.textBaseline = 'middle';
  g2.fillText('×' + m, mx, my);
  g2.textAlign = 'left'; g2.fillStyle = '#a89f95'; g2.font = '700 12px Figtree, sans-serif'; g2.fillText('STREAK', 100, my - 14);
  g2.fillStyle = st.combo >= 10 ? mc : '#efe9e1'; g2.font = '800 26px Figtree, sans-serif'; g2.fillText(String(st.combo), 100, my + 12);
  const sc = starCount(p);                                   // five stars, earned ones lit
  for (let i = 0; i < 5; i++) {
    const sx = 26 + i * 34, sy = 200, on = i < sc;
    g2.save(); g2.translate(sx, sy);
    if (on) { g2.fillStyle = 'rgba(255,209,102,.16)'; g2.beginPath(); g2.arc(0, 0, 17, 0, Math.PI * 2); g2.fill(); }
    g2.beginPath();
    for (let j = 0; j < 10; j++) { const rr = j % 2 ? 5.5 : 13, a = -Math.PI / 2 + j * Math.PI / 5; g2.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    g2.closePath(); g2.fillStyle = on ? '#ffd166' : '#2c2529'; g2.fill();
    g2.restore();
  }
  const sr = st.score / Math.max(1, p.base), sk = sc >= 5 ? 1 : Math.max(0, Math.min(1, (sr - STAR_AT[sc - 1]) / (STAR_AT[sc] - STAR_AT[sc - 1])));
  g2.fillStyle = '#2c2529'; g2.beginPath(); g2.roundRect(18, 219, 154, 4, 2); g2.fill();   // how close the next star is
  g2.fillStyle = '#ffd166'; g2.beginPath(); g2.roundRect(18, 219, 154 * sk, 4, 2); g2.fill();
  g2.restore();
  emoteAt(p.emote, cx - wb / 2 - 22 - 95 * scL, H * .44 - 22, 34);   // your own reaction, over your score
  // Boost and Crowd meters, right of the highway, in their own card (kept clear of the touch Boost button)
  const roomR = vx + vw - (cx + wb / 2) - 24, scR = Math.max(.5, Math.min(1, roomR / 144, H * .5 / 286)), mh = 230, by0 = 18;
  const crowd = G.coop ? G.band : p.crowd, cardY = H * (TOUCH ? .2 : .36);
  // solo: how much of it has been hit so far, as a percentage, just above the meters (beside the highway, never on it)
  const solo = soloNow(p, t);
  if (solo) {
    const hits = solo.gems.filter(g => g.hit && g.hit !== 'miss').length, pct = Math.round(hits / solo.gems.length * 100);
    if (hits === solo.gems.length && solo.boomT == null) solo.boomT = t;   // every note of the solo hit: the box goes up in flames
    const age = solo.boomT == null ? -1 : t - solo.boomT, bw = 132, bh = 76, sdt = Math.max(0, Math.min(.05, t - (solo.lastT ?? t)));
    solo.lastT = t;
    g2.save(); g2.translate(cx + wb / 2 + 22, Math.max(H * .02, cardY - 90 * scR)); g2.scale(scR, scR);
    if (age >= 0 && age < .3 && !REDUCED) {                  // a short punch as it ignites
      const k = 1 + .08 * Math.sin(age / .3 * Math.PI);
      g2.translate(bw / 2, bh / 2); g2.scale(k, k); g2.translate(-bw / 2, -bh / 2);
    }
    glass(0, 0, bw, bh);
    g2.textAlign = 'center'; g2.textBaseline = 'alphabetic';
    g2.fillStyle = '#a89f95'; g2.font = '700 11px Figtree, sans-serif'; g2.fillText('SOLO', 66, 22);
    if (age < 0) { g2.fillStyle = '#ffd166'; g2.font = '800 32px Figtree, sans-serif'; g2.fillText(pct + '%', 66, 60); }
    else soloFire(solo, age, sdt, bw, bh, scR, t);
    g2.restore();
  }
  g2.save(); g2.translate(cx + wb / 2 + 22, cardY); g2.scale(scR, scR);
  glass(0, 0, 132, mh + 56);
  [['BOOST', p.surge, '#56d6c9', '#c9fff8'], ['CROWD', crowd, ...(crowd < .33 ? ['#e5484d', '#ff9a9e'] : crowd < .66 ? ['#f2c94c', '#fff0b3'] : ['#3fbf6f', '#b7f5cd'])]].forEach(([label, v, c0, c1], k) => {
    const x = 26 + k * 56, by = 18, bh = mh - 6;
    g2.fillStyle = '#0c090c'; g2.beginPath(); g2.roundRect(x, by, 24, bh, 12); g2.fill();
    for (let q = 1; q < 4; q++) { g2.fillStyle = 'rgba(255,255,255,.08)'; g2.fillRect(x + 4, by + bh * q / 4, 16, 1.5); }
    const gr = g2.createLinearGradient(0, by + bh, 0, by); gr.addColorStop(0, c0); gr.addColorStop(1, c1);
    g2.fillStyle = hexA(c0, .18 * v); g2.beginPath(); g2.roundRect(x - 5, by + bh * (1 - v) - 5, 34, Math.max(0, bh * v) + 10, 16); g2.fill();
    g2.fillStyle = gr; g2.beginPath(); g2.roundRect(x, by + bh * (1 - v), 24, Math.max(0, bh * v), 12); g2.fill();
    if (k === 0 && p.surge >= .5 && !p.surgeOn) {
      g2.strokeStyle = `rgba(86,214,201,${.5 + .5 * Math.sin(performance.now() / 150)})`; g2.lineWidth = 3;
      g2.beginPath(); g2.roundRect(x - 4, by - 4, 32, bh + 8, 15); g2.stroke();
    }
    g2.fillStyle = '#a89f95'; g2.font = '700 11px Figtree, sans-serif'; g2.textAlign = 'center'; g2.textBaseline = 'middle';
    g2.fillText(label, x + 12, by + bh + 20);
  });
  if (p.surge >= .5 && !p.surgeOn) { g2.fillStyle = '#8fe8ff'; g2.font = '800 12px Figtree, sans-serif'; g2.fillText(p.layout.surgeKey.toUpperCase(), 38, by0 + mh + 34); }
  g2.restore();
  // count-in, notices, failed
  g2.textAlign = 'center'; g2.textBaseline = 'middle';
  if (!G.video && !G.noBeats && t < COUNT * G.spb && t > 0) {
    const beat = t / G.spb, k = beat - Math.floor(beat);
    g2.globalAlpha = 1 - k * .6; g2.fillStyle = '#ffd166';
    g2.font = `800 ${Math.round(H * .14 * (1.3 - .3 * k))}px Figtree, sans-serif`;
    g2.fillText(String(Math.min(COUNT, Math.floor(beat) + 1)), cx, H * .4);
    g2.globalAlpha = 1;
  }
  if (p.note && performance.now() - p.note.t < 1800) {
    const age = performance.now() - p.note.t, pop = Math.min(1, age / 140);
    g2.globalAlpha = 1 - Math.max(0, (age - 1200) / 600);
    g2.fillStyle = '#ffd166'; g2.font = `800 ${Math.round(Math.min(40, vw / 15) * (.7 + .3 * pop))}px Figtree, sans-serif`;
    g2.fillText(p.note.text, cx, H * .2);
    g2.globalAlpha = 1;
  }
  if (p.failed) {
    g2.fillStyle = 'rgba(5,4,5,.65)'; g2.fillRect(cx - wb / 2, H * .1, wb, H * .8);
    g2.fillStyle = '#e5484d'; g2.font = `800 ${Math.round(Math.min(52, vw / 11))}px Figtree, sans-serif`;
    g2.fillText('FAILED', cx, H * .45);
  }
}
// A player's solos: the notes of each, shown from just before the first until 2 s after the last (the final %)
function soloNow(p, t) {
  if (!p.solos) {
    const by = new Map();
    for (const g of p.gems) if (g.solo != null) (by.get(g.solo) || by.set(g.solo, []).get(g.solo)).push(g);
    p.solos = [...by.values()].map(gems => ({gems, t0: Math.min(...gems.map(g => g.t)), t1: Math.max(...gems.map(g => g.t + (g.tail || 0)))}));
  }
  // a solo on now wins; a 100% one stays up 2.6 s after it ignites so its fire can play out
  return p.solos.find(s => t > s.t0 - 1 && t < s.t1 + 2) || p.solos.find(s => s.boomT != null && t - s.boomT >= 0 && t - s.boomT < 2.6);
}
// A solo hit at 100%: fire bursts out of the box's edges and licks off its top for a moment, a shockwave rings out,
// and the 100% lights up as a neon tube (flickering on, then a steady glow). Drawn in the box's own units.
function soloFire(solo, age, dt, bw, bh, sc, t) {
  const dpr = Math.min(2, devicePixelRatio || 1), blur = v => v * sc * dpr;   // shadow blur ignores the canvas transform
  if (!solo.burst) {
    solo.burst = [];
    if (!REDUCED) for (let i = 0; i < 84; i++) {
      const per = Math.random() * 2 * (bw + bh), ember = i >= 70;
      const [x, y, nx, ny] = per < bw ? [per, 0, 0, -1] : per < 2 * bw ? [per - bw, bh, 0, 1] : per < 2 * bw + bh ? [0, per - 2 * bw, -1, 0] : [bw, per - 2 * bw - bh, 1, 0];
      const v = ember ? 150 + Math.random() * 170 : 80 + Math.random() * 160;
      puff(solo.burst, x, y, nx * v + (Math.random() - .5) * 40, ny * v - 60, ember ? 1.5 + Math.random() * 1.5 : 9 + Math.random() * 11, ember ? 1.2 : .55 + Math.random() * .45, ember ? 1 : 0, 140, 30);
    }
  }
  if (!REDUCED && age < 1.6) {                               // flames keep licking off the top, dying down
    solo.lick = (solo.lick || 0) + 50 * (1 - age / 1.6) * dt;
    for (; solo.lick >= 1; solo.lick--) puff(solo.burst, 10 + Math.random() * (bw - 20), 0, (Math.random() - .5) * 20, -(60 + Math.random() * 60), 7 + Math.random() * 7, .5, 0, 120, 26);
  }
  const box = () => { g2.beginPath(); g2.roundRect(0, 0, bw, bh, 16); };
  if (!REDUCED && age < .45) {                               // shockwave
    const k = age / .45, gr = 30 * (1 - (1 - k) ** 3);
    g2.strokeStyle = `rgba(255,170,80,${.7 * (1 - k)})`; g2.lineWidth = 3 * (1 - k) + .5;
    g2.beginPath(); g2.roundRect(-gr, -gr, bw + 2 * gr, bh + 2 * gr, 16 + gr); g2.stroke();
  }
  burn(solo.burst, dt);
  const on = REDUCED || age > .45 || Math.sin(age * 70) > -.3, glow = (on ? 1 : .2) * (.85 + .15 * Math.sin(t * 6));
  const hot = Math.max(0, 1 - age / 1.4);
  box(); g2.lineWidth = 2;
  if (hot > 0) { g2.shadowColor = `rgba(255,140,40,${hot})`; g2.shadowBlur = blur(18); g2.strokeStyle = `rgba(255,170,70,${hot})`; g2.stroke(); }
  g2.shadowColor = `rgba(86,214,201,${.6 * glow})`; g2.shadowBlur = blur(10);
  g2.strokeStyle = `rgba(86,214,201,${.55 * glow * Math.min(1, age / .5)})`; g2.stroke();
  g2.font = '800 34px Figtree, sans-serif'; g2.fillStyle = `rgba(86,214,201,${glow})`; g2.shadowColor = `rgba(86,214,201,${glow})`;
  g2.shadowBlur = blur(22); g2.fillText('100%', bw / 2, 61);
  g2.shadowBlur = blur(8); g2.fillText('100%', bw / 2, 61);
  g2.shadowBlur = 0; g2.fillStyle = on ? '#effffc' : 'rgba(239,255,252,.35)'; g2.fillText('100%', bw / 2, 61);
}
const STAR_AT = [0, .6, 1.2, 2, 2.8];   // score, as a multiple of the chart's plain value, that earns each star
const starCount = p => { const r = p.stats.score / Math.max(1, p.base); return STAR_AT.filter(v => r >= v).length; };
const pctOf = p => Math.round((p.stats.perfect + p.stats.great + p.stats.good) / Math.max(1, p.gems.length) * 100);
function topHud(t) {
  const a = G.prac ? G.prac.from : 0, w = Math.max(0, Math.min(100, (t - a) / (G.endT - a) * 100)).toFixed(1) + '%';
  if (w !== G.hudKey) { G.hudKey = w; $('h-prog').style.width = w; }
  const ly = G.lyrics;
  if (ly && ly.length && OPT.lyrics) {                       // the line being sung, the part already sung in gold
    let k = G.lyI || 0;
    while (k < ly.length - 1 && ly[k].t1 < t) k++;
    G.lyI = k;
    const l = ly[k], on = t >= l.t0 - 1.2 && t <= l.t1, n = on ? l.parts.filter(x => x.t <= t).length : -1, key = on ? k * 1000 + n : -1;
    if (key !== G.lyKey) {
      G.lyKey = key; $('h-lyr').hidden = !on;
      if (on) { $('h-lyr-a').textContent = l.parts.slice(0, n).map(x => x.text).join(''); $('h-lyr-b').textContent = l.parts.slice(n).map(x => x.text).join(''); }
    }
  }
  const secs = G.sections;
  if (!secs) return;
  let i = G.secI || 0;
  while (i + 1 < secs.length && secs[i + 1].t <= t) i++;
  if (i !== G.secShown && t >= secs[i].t) { G.secI = G.secShown = i; $('h-sec').textContent = secs[i].name; $('h-sec').classList.remove('in'); void $('h-sec').offsetWidth; $('h-sec').classList.add('in'); }
}
// A song's named sections: a tick on the progress bar where each one starts (the whole song only)
function hudSections() {
  $('h-sec').textContent = ''; $('h-lyr').hidden = true;
  if (G) { G.auto = autoNext; G.spec = specNext; autoNext = specNext = false; stageFor(); }
  if (G) G.pal = G.video ? null : LIST[songIdx].pal;         // the stage lights take the cover's colours
  $('h-marks').innerHTML = G?.sections && !G.prac ? G.sections.slice(1).map(s => `<i style="left:${(s.t / G.endT * 100).toFixed(2)}%"></i>`).join('') : '';
}
// Practice loops the chosen part until the player leaves; each run's result shows at the start of the next
function pracAgain() {
  const prac = G.prac;
  prac.last = pctOf(G.players[0]); prac.runs = (prac.runs || 0) + 1; prac.top = Math.max(prac.top || 0, prac.last);
  if (prac.last === 100 && G.players[0].gems.length >= 10) unlock('prac100');
  prac.up = prac.trainer && prac.last >= 95 && prac.rate < 1;   // speed trainer: a clean run earns 5% more speed
  if (prac.up) prac.rate = Math.min(1, Math.round((prac.rate + .05) * 100) / 100);
  playCH(.6, null, prac);
}
function startPractice(a, b) {
  const s = LIST[songIdx];
  if (!s.ch?.buffers || !s.ch.sections) return;
  mode = 'solo';
  playCH(1.2, null, {a: Math.min(a, b), b: Math.max(a, b), rate: +$('pr-rate').value || 1, trainer: $('pr-trainer').checked});
}
// where the player's hits land on average: a steady lean one way usually means the sound arrives late or early
function timingLine(st) {
  if (!st.offN) return '';
  const ms = Math.round(st.offSum / st.offN * 1000), a = Math.abs(ms);
  return `<p class="r-sub">Timing: ${a < 8 ? 'right on the beat' : `${a} ms ${ms < 0 ? 'early' : 'late'} on average`}${a >= 30 ? '. If every song feels like that, fix it once with Timing calibration in the song menu.' : ''}</p>`;
}
// hit % of each section a player reached: what to practise next
function sectionRows(p) {
  const secs = G.sections;
  if (!secs || G.players.length > 1) return '';
  const rows = secs.map((s, i) => {
    const t0 = i ? s.t : -1, t1 = secs[i + 1]?.t ?? Infinity, gs = p.gems.filter(g => g.t >= t0 && g.t < t1 && g.hit);
    return gs.length ? {i, name: s.name, pct: Math.round(gs.filter(g => g.hit !== 'miss').length / gs.length * 100)} : null;
  }).filter(Boolean);
  if (rows.length < 2) return '';
  return `<div class="r-secs"><h5>By section <span>click one to practise it</span></h5>${rows.map(r =>
    `<button data-sec="${r.i}" class="${r.pct >= 95 ? 'hi' : r.pct >= 80 ? 'mid' : 'lo'}"><span></span><i><i style="width:${r.pct}%"></i></i><b>${r.pct}%</b></button>`).join('')}</div>`;
}

// ---------- Career: totals and achievements, kept in this browser ----------
const career = {songs: 0, notes: 0, perfect: 0, time: 0, fc: 0, streak: 0, solos: 0, boosts: 0, online: 0, meme: 0, anime: 0, ...load('rock-career', {})};
const ach = load('rock-ach', {});
// Player level: every song earns experience (notes hit, stars, a full combo); the total sets the rank
const RANKS = [[0, 'Garage band'], [2000, 'Bar band'], [6000, 'Club act'], [15000, 'Support act'], [35000, 'Headliner'], [70000, 'Arena act'], [150000, 'Stadium legend']];
const rankOf = xp => { let i = 0; while (i + 1 < RANKS.length && xp >= RANKS[i + 1][0]) i++; return i; };
career.xp ??= career.notes + career.songs * 100;             // careers from before levels start with what they already played
const rankName = () => RANKS[rankOf(career.xp)][1];
const renderRank = () => { $('g-rank').textContent = `${rankName()} · ${Math.floor(career.xp).toLocaleString()} XP`; };
renderRank();
// The stage follows the player's rank: garage, bar, club, theatre, festival, arena, stadium
const VENUES = ['venue-garage', 'venue-bar', 'venue-club', 'venue-theatre', 'crowd-night', 'arena', 'venue-stadium'];
function stageFor() { const src = `assets/${VENUES[rankOf(career.xp)]}.webp`; if (!STAGE_IMG.src.endsWith(src)) STAGE_IMG.src = src; }
stageFor();
$('g-rank').addEventListener('click', () => $('d-career').click());
// Stats: what the Career window's charts are drawn from. days: 60 at most; plays: song id -> [times, title]
const stats = {days: {}, plays: {}, genres: {}, ...load('rock-stats', {})};
// One bar chart as plain elements: tall bars for a run of days, wide bars for a ranking. Names go in as text only.
function barChart(title, rows, tall) {
  const box = document.createElement('figure'), cap = document.createElement('figcaption'), body = document.createElement('div'), max = Math.max(1, ...rows.map(r => r[1]));
  cap.textContent = title; body.className = tall ? 'bars tall' : 'bars';
  body.setAttribute('role', 'img'); body.setAttribute('aria-label', `${title}: ${rows.map(r => `${r[0]} ${r[2]}`).join(', ')}`);
  for (const [label, value, shown] of rows) {
    const row = document.createElement('div'), name = document.createElement('span'), bar = document.createElement('i'), num = document.createElement('b');
    name.textContent = label; name.setAttribute('data-raw', ''); num.textContent = shown; row.title = `${label}: ${shown}`;
    bar.style.setProperty('--v', `${Math.max(value ? 3 : 0, value / max * 100)}%`);
    row.append(name, bar, num); body.append(row);
  }
  box.append(cap, body);
  return box;
}
function renderStats() {
  const last = Array.from({length: 14}, (_, i) => dayKey(i - 13)), d = k => stats.days[k] || {hit: 0, all: 0, songs: 0}, short = k => `${+k.slice(8)}/${+k.slice(5, 7)}`;
  const top = Object.values(stats.plays).sort((a, b) => b[0] - a[0]).slice(0, 5), gen = Object.entries(stats.genres).sort((a, b) => b[1] - a[1]).slice(0, 6);
  if (!Object.keys(stats.days).length) { $('ca-charts').replaceChildren(Object.assign(document.createElement('p'), {className: 'g-help', textContent: 'Finish a song and your charts start here.'})); return; }
  $('ca-charts').replaceChildren(
    barChart('Notes hit per day, last 14 days', last.map(k => [short(k), d(k).hit, d(k).hit.toLocaleString()]), true),
    barChart('Notes hit out of notes played, per day', last.map(k => [short(k), d(k).all ? d(k).hit / d(k).all * 100 : 0, d(k).all ? Math.round(d(k).hit / d(k).all * 100) + '%' : '–']), true),
    barChart('Most played songs', top.map(p => [p[1], p[0], String(p[0])])),
    barChart('Notes hit by genre', gen.map(([g, n]) => [tx(g), n, n.toLocaleString()])));
}
const unlock = id => { if (!ach[id]) { ach[id] = Date.now(); save('rock-ach', ach); } };   // for achievements earned outside a song's results
// The last 10 runs of each song, part and level: [when, score, % hit, stars]
const hist = load('rock-hist', {});
function histLine() {
  const runs = hist[bestKey(songIdx, cfg[0])] || [], el = $('d-hist');
  if (runs.length < 2) { el.replaceChildren(); return; }
  const w = 220, h = 40, lo = Math.max(0, Math.min(...runs.map(r => r[2])) - 8);
  const x = i => (6 + i * (w - 12) / (runs.length - 1)).toFixed(1), y = p => (h - 6 - (p - lo) / Math.max(1, 100 - lo) * (h - 12)).toFixed(1);
  // numbers only, so this markup is safe to build as text
  el.innerHTML = `<span>Your last ${runs.length} runs: ${runs[0][2]}% → <b>${runs.at(-1)[2]}%</b></span>
    <svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="Notes hit in your last ${runs.length} runs: ${runs.map(r => r[2] + '%').join(', ')}">
    <polyline points="${runs.map((r, i) => `${x(i)},${y(r[2])}`).join(' ')}"/>${runs.map((r, i) => `<circle cx="${x(i)}" cy="${y(r[2])}" r="${i === runs.length - 1 ? 4 : 2.5}"><title>${new Date(r[0]).toLocaleDateString()}: ${r[2]}%, ${Number(r[1]).toLocaleString()} points</title></circle>`).join('')}</svg>`;
}
// ---------- Daily song: one library song a day (the same on every PC with the same library) and a goal ----------
const dayKey = (off = 0) => { const d = new Date(Date.now() + off * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const daily = {last: '', streak: 0, ...load('rock-daily', {})};
const dailyStreak = () => (daily.last === dayKey() || daily.last === dayKey(-1) ? daily.streak : 0);   // a skipped day starts over
const DAILY_GOALS = [['earn 4 stars or more', r => r.stars >= 4], ['hit 90% of the notes', r => r.pct >= 90], ['finish with 10 misses or fewer', r => r.st.miss <= 10]];
function dailyPick() {
  const pool = LIST.filter(s => s.ch && s.local).sort((a, b) => (a.id < b.id ? -1 : 1));
  if (!pool.length) return null;
  const h = parseInt(hashStr('daily ' + dayKey()), 36);
  return {s: pool[h % pool.length], goal: DAILY_GOALS[(h >>> 8) % DAILY_GOALS.length]};
}
function renderDaily() {
  const d = dailyPick();
  $('daily').hidden = !d || mode === 'video';
  if (!d) return;
  const n = dailyStreak();
  $('daily-text').textContent = `Today’s song: ${d.s.title} — ${d.s.band}. Goal: ${d.goal[0]}.${n ? ` Streak: ${n} day${n > 1 ? 's' : ''}.` : ''}`;
  $('daily-go').textContent = daily.last === dayKey() ? '✓ Done today' : 'Go to it';
}
$('daily-go').addEventListener('click', () => {
  const d = dailyPick(), i = d ? LIST.indexOf(d.s) : -1;
  if (i < 0) return;
  songIdx = i; detail(); loadWatch();
  $('g-songs').querySelector('[aria-current=true]')?.scrollIntoView({block: 'center'});
});
// ---------- Backup: everything the game keeps in this browser, in one file. Never the GitHub key. ----------
const backupKey = k => /^rock-[a-z0-9-]+$/.test(k) && k !== 'rock-gh';
let pendingBackup = null;
$('ca-save').addEventListener('click', () => {
  const data = {};
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (backupKey(k)) data[k] = localStorage.getItem(k); }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({app: 'rock-stage', saved: new Date().toISOString(), data})], {type: 'application/json'}));
  a.download = `rock-stage-backup-${dayKey()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  $('ca-msg').textContent = 'Backup saved to your downloads. Load it in another browser from this same window.';
});
$('ca-file').addEventListener('change', async e => {
  const f = e.target.files[0];
  e.target.value = ''; pendingBackup = null; $('ca-apply').hidden = true;
  if (!f) return;
  try {
    const o = JSON.parse(await f.text()), keys = o && o.app === 'rock-stage' && o.data && typeof o.data === 'object' ? Object.keys(o.data).filter(k => backupKey(k) && typeof o.data[k] === 'string') : [];
    if (!keys.length) throw new Error('empty');
    for (const k of keys) JSON.parse(o.data[k]);             // every saved value is JSON: a broken one refuses the whole file
    pendingBackup = Object.fromEntries(keys.map(k => [k, o.data[k]]));
    const when = new Date(o.saved);
    $('ca-msg').textContent = `This backup${isNaN(when) ? '' : ' from ' + when.toLocaleDateString()} holds ${keys.length} saved items. Loading it replaces the scores and settings in this browser.`;
    $('ca-apply').hidden = false;
  } catch { $('ca-msg').textContent = 'That file isn’t a Rock stage backup.'; }
});
$('ca-apply').addEventListener('click', () => {
  if (!pendingBackup) return;
  for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (backupKey(k)) localStorage.removeItem(k); }
  for (const k in pendingBackup) localStorage.setItem(k, pendingBackup[k]);
  location.reload();
});
const fiveCount = () => { progOf(''); return [...prog.values()].filter(p => p.stars >= 5).length; };
// [id, name, how to earn it, test(career, this run), progress(career) -> [now, goal]]
const ACH = [
  ['first', 'Opening act', 'Finish your first song', c => c.songs >= 1],
  ['s10', 'Regular', 'Finish 10 songs', c => c.songs >= 10, c => [c.songs, 10]],
  ['s50', 'Headliner', 'Finish 50 songs', c => c.songs >= 50, c => [c.songs, 50]],
  ['s100', 'World tour', 'Finish 100 songs', c => c.songs >= 100, c => [c.songs, 100]],
  ['n10k', 'Ten thousand notes', 'Hit 10,000 notes in all', c => c.notes >= 1e4, c => [c.notes, 1e4]],
  ['n100k', 'A hundred thousand notes', 'Hit 100,000 notes in all', c => c.notes >= 1e5, c => [c.notes, 1e5]],
  ['hours', 'Ten hours on stage', 'Play for 10 hours in all', c => c.time >= 36000, c => [Math.floor(c.time / 360) / 10, 10]],
  ['st100', 'On a roll', 'Reach a 100-note streak', (c, r) => r.max >= 100],
  ['st500', 'Unstoppable', 'Reach a 500-note streak', (c, r) => r.max >= 500],
  ['fc', 'Flawless', 'Full combo: every note, no extra presses', (c, r) => r.fc],
  ['fc10', 'Flawless ten', 'Get 10 full combos', c => c.fc >= 10, c => [c.fc, 10]],
  ['five', 'Five stars', 'Earn 5 stars on a song', (c, r) => r.done && r.stars >= 5],
  ['five25', 'Star collector', 'Earn 5 stars on 25 different songs', () => fiveCount() >= 25, () => [fiveCount(), 25]],
  ['solo', 'Shredder', 'Hit every note of a solo', (c, r) => r.solo],
  ['solo25', 'Solo artist', 'Play 25 perfect solos', c => c.solos >= 25, c => [c.solos, 25]],
  ['ext', 'Extreme', 'Finish a song on Extreme', (c, r) => r.done && r.diff === 3],
  ['extfc', 'Extreme flawless', 'Full combo on Extreme', (c, r) => r.fc && r.diff === 3],
  ['boost5', 'Turbo', 'Use Boost 5 times in one song', (c, r) => r.boosts >= 5],
  ['long', 'Marathon', 'Finish a song longer than 7 minutes', (c, r) => r.done && r.len >= 420],
  ['sharp', 'Metronome', 'Finish with 90% of your hits Perfect (100 notes or more)', (c, r) => r.done && r.sharp],
  ['band', 'Bandmates', 'Finish a co-op song with someone', (c, r) => r.done && r.coop],
  ['master', 'Superfan', 'Earn 5 stars on every song of a band (3 songs or more)', (c, r) => r.master],
  ['onwin', 'Battle of the bands', 'Win an online versus song', () => false],
  ['on10', 'Touring band', 'Finish 10 songs online', c => c.online >= 10, c => [c.online, 10]],
  ['set3', 'Short set', 'Finish a setlist of 3 songs or more', (c, r) => r.set >= 3],
  ['set5', 'Full show', 'Finish a setlist of 5 songs or more', (c, r) => r.set >= 5],
  ['daily1', 'Song of the day', 'Complete a daily song', (c, r) => r.daily >= 1],
  ['daily7', 'A week on the road', 'Complete the daily song 7 days in a row', (c, r) => r.daily >= 7, () => [dailyStreak(), 7]],
  ['sudden', 'Nerves of steel', 'Finish a song in sudden death', (c, r) => r.done && !!r.mods.sudden],
  ['blind', 'Blindfolded', 'Earn 4 stars with hidden notes', (c, r) => r.done && !!r.mods.hidden && r.stars >= 4],
  ['fast', 'Overdrive', 'Finish a song at 125% speed', (c, r) => r.done && r.mods.speed >= 1.25],
  ['mirror', 'Mirror image', 'Earn 4 stars with mirror lanes', (c, r) => r.done && !!r.mods.mirror && r.stars >= 4],
  ['meme10', 'Meme lord', 'Finish 10 meme songs', c => c.meme >= 10, c => [c.meme, 10]],
  ['anime10', 'Opening theme', 'Finish 10 anime songs', c => c.anime >= 10, c => [c.anime, 10]],
  ['encore', 'Encore', 'Play the same song 5 times', (c, r) => r.plays >= 5],
  ['comeback', 'Comeback', 'Earn 3 stars after the crowd nearly booed you off', (c, r) => r.done && r.low && r.stars >= 3],
  ['prac100', 'Rehearsed', 'Hit every note of a practice run', () => false],
  ['calib', 'In tune', 'Run the timing calibration test', () => false],
  ['fav10', 'Collector', 'Mark 10 songs as favorites', () => false, () => [Object.keys(fav).length, 10]]
];
// After a run: add it to the totals and return the achievements it unlocked
function careerUpdate(r, extra = {}) {
  const st = r.st, done = !r.p.failed, hits = st.perfect + st.great + st.good, solos = (r.p.solos || []).filter(s => s.boomT != null).length;
  career.notes += hits; career.perfect += st.perfect; career.boosts += st.surges; career.solos += solos;
  career.time += Math.max(0, Math.min(G.lastT, G.endT)); career.streak = Math.max(career.streak, st.max);
  const fc = done && r.pct === 100 && st.over === 0;
  if (done) {
    career.songs++;
    if (fc) career.fc++;
    const cat = !G.video && LIST[songIdx].cat;
    if (cat === 'meme') career.meme++;
    if (cat === 'anime') career.anime++;
    if (mode === 'online' && room && roomPeers.length > 1) career.online++;
  }
  const was = rankOf(career.xp);
  extra.xp = done ? hits + 60 * r.stars + (fc ? 200 : 0) : Math.round(hits / 2);
  career.xp += extra.xp;
  extra.rankUp = rankOf(career.xp) > was;
  save('rock-career', career);
  renderRank();
  const here = G.video ? null : LIST[songIdx], sameBand = here ? LIST.filter(x => x.band.trim().toLowerCase() === here.band.trim().toLowerCase()) : [];
  // what was played today, and of what: the Stats charts are drawn from this
  const day = stats.days[dayKey()] ||= {hit: 0, all: 0, songs: 0};
  day.hit += hits; day.all += r.p.gems.filter(g => g.hit).length; day.songs++;
  for (const k of Object.keys(stats.days).sort().slice(0, -60)) delete stats.days[k];
  if (here) {
    const p = stats.plays[here.id] ||= [0, here.title.slice(0, 60)];
    p[0]++;
    if (here.genre) stats.genres[here.genre] = (stats.genres[here.genre] || 0) + hits;
  }
  save('rock-stats', stats);
  const run = {master: sameBand.length >= 3 && sameBand.every(x => (progOf(x.id)?.stars || 0) >= 5), mods: G.mods || {}, low: !!r.p.low, set: extra.set || 0, daily: extra.daily || 0, plays: extra.plays || 0, done, fc, stars: r.stars, max: st.max, diff: DIFFS.indexOf(r.p.D), len: G.video ? 0 : G.endT, boosts: st.surges, solo: solos > 0,
               sharp: hits >= 100 && st.perfect / hits >= .9, coop: !!G.coop && (G.players.length > 1 || (mode === 'online' && room && roomPeers.length > 1))};
  const fresh = ACH.filter(([id, , , test]) => !ach[id] && test(career, run));
  for (const [id] of fresh) ach[id] = Date.now();
  if (fresh.length) save('rock-ach', ach);
  return fresh;
}
function renderCareer() {
  const h = Math.floor(career.time / 3600), m = Math.floor(career.time % 3600 / 60), got = ACH.filter(([id]) => ach[id]).length;
  $('ca-stats').innerHTML = [['Songs finished', career.songs], ['Notes hit', career.notes.toLocaleString()], ['Time on stage', `${h} h ${m} min`], ['Full combos', career.fc],
    ['Best streak', career.streak], ['5-star songs', fiveCount()], ['Perfect solos', career.solos], ['Achievements', `${got} of ${ACH.length}`],
    [rankOf(career.xp) + 1 < RANKS.length ? `${(RANKS[rankOf(career.xp) + 1][0] - Math.floor(career.xp)).toLocaleString()} XP to ${RANKS[rankOf(career.xp) + 1][1]}` : 'Top rank', rankName()]]
    .map(([k, v]) => `<li><b>${v}</b>${k}</li>`).join('');
  renderStats();
  $('ca-ach').innerHTML = ACH.map(([id, name, how, , prog]) => {
    const [now, goal] = prog ? prog(career) : [0, 0];
    return `<li class="${ach[id] ? 'got' : ''}"><b>${name}</b><span>${how}</span>${ach[id] ? `<em>Unlocked ${new Date(ach[id]).toLocaleDateString()}</em>`
      : prog ? `<i><i style="width:${Math.min(100, now / goal * 100)}%"></i></i><em>${now.toLocaleString()} of ${goal.toLocaleString()}</em>` : ''}</li>`;
  }).join('');
}
$('d-career').addEventListener('click', () => { renderCareer(); $('career').hidden = false; });
$('ca-close').addEventListener('click', () => { $('career').hidden = true; });

// ---------- Endings ----------
const grade = r => (r.p.failed ? 'F' : r.pct === 100 && r.st.over === 0 ? 'S' : r.pct >= 95 ? 'A' : r.pct >= 85 ? 'B' : r.pct >= 70 ? 'C' : 'D');
function finish() {
  if (G.record || G.auto) { stopRun(); menu(); return; }
  const s = G.video ? {title: G.v.title} : LIST[songIdx], ps = G.players;
  const rows = ps.map(p => {
    const st = p.stats, pct = pctOf(p), stars = p.failed ? 0 : starCount(p), score = Math.floor(st.score);
    const key = G.video ? `${G.v.id}|video|${p.D.id}` : bestKey(songIdx, p.c), isBest = !p.failed && score > (best[key]?.score || 0);
    const fc = !p.failed && pct === 100 && st.over === 0;
    if (isBest) best[key] = {score, stars, pct, fc: fc || !!best[key]?.fc}; else if (fc && best[key]) best[key].fc = true;
    if (isBest || fc) { save('rock-best2', best); prog = null; }
    (hist[key] ||= []).push([Date.now(), score, pct, stars]);
    if (hist[key].length > 10) hist[key].shift();
    return {p, st, pct, stars, score, isBest, plays: hist[key].length};
  });
  save('rock-hist', hist);
  const solo = rows.length === 1, r0 = rows[0], extra = {set: 0, plays: r0.plays};
  const dp = !G.video && dailyPick();
  if (dp && dp.s === s && !r0.p.failed && daily.last !== dayKey() && dp.goal[1](r0)) {   // today's song, goal met
    daily.streak = dailyStreak() + 1; daily.last = dayKey(); save('rock-daily', daily); extra.daily = daily.streak;
  }
  if (setRun) {                                              // one more song of the setlist done
    setRun.rows.push({title: s.title, score: r0.score, pct: r0.pct, failed: r0.p.failed});
    const n = setRun.ids.length, last = setRun.i + 1 >= n || r0.p.failed, h = document.createElement('h5'), ol = document.createElement('ol'), tot = document.createElement('p');
    h.textContent = r0.p.failed ? 'The setlist ends here' : last ? 'Setlist complete!' : `Setlist · song ${setRun.i + 1} of ${n}`;
    ol.append(...setRun.rows.map(r => { const li = document.createElement('li'); li.textContent = `${r.title} — ${r.score.toLocaleString()} · ${r.pct}%${r.failed ? ' · failed' : ''}`; return li; }));
    tot.textContent = `Total: ${setRun.rows.reduce((a, r) => a + r.score, 0).toLocaleString()}`;
    $('r-set').replaceChildren(h, ol, tot);
    $('r-retry').textContent = last ? 'Play again' : `Next song (${setRun.i + 2} of ${n})`;
    if (last) { if (!r0.p.failed) extra.set = setRun.rows.length; setRun = null; }
  } else {
    $('r-set').replaceChildren();
    $('r-retry').textContent = mode === 'online' && room ? 'Rematch for the room' : 'Play again';
  }
  $('r-ach').innerHTML = (extra.daily ? `<p><b>Daily song done!</b><span>Streak: ${extra.daily} day${extra.daily > 1 ? 's' : ''}</span></p>` : '')
    + careerUpdate(r0, extra).map(([, name, how]) => `<p><b>Achievement unlocked: ${name}</b><span>${how}</span></p>`).join('')
    + `<p><b>+${extra.xp.toLocaleString()} XP</b><span>${extra.rankUp ? 'New rank: ' : ''}${rankName()}</span></p>`;
  lastCard = {title: s.title, band: s.band || '', sub: `${r0.p.D.label}${modText(G.mods)}`, grade: grade(r0), stars: r0.p.failed ? 0 : r0.stars, score: r0.score, pct: r0.pct, max: r0.st.max, art: !G.video && LIST[songIdx].art};
  if (G.coop) {
    $('r-head').textContent = r0.p.failed ? `The band failed at ${Math.round(r0.p.failedAt / G.endT * 100)}%` : 'Band complete!';
  } else if (solo) {
    $('r-head').textContent = r0.p.failed ? `Song failed at ${Math.round(r0.p.failedAt / G.endT * 100)}%` : r0.pct === 100 && r0.st.over === 0 ? 'Full combo!' : r0.pct >= 90 ? 'Great show!' : 'Song complete';
  } else {
    const w = rows.slice().sort((a, b) => b.score - a.score)[0];
    $('r-head').textContent = rows[0].score === rows[1].score ? 'A tie!' : `Player ${w.p.k + 1} wins!`;
  }
  $('r-song').textContent = `${s.title}${solo ? ` · ${r0.p.D.label}${G.video ? '' : ' · ' + r0.p.inst.title}` : ''}${G.coop ? ` · Band score ${Math.floor(bandScore()).toLocaleString()}` : ''}${modText(G.mods)}`;
  $('r-players').innerHTML = rows.map(r => `<div class="r-card">
      ${solo ? '' : `<h4>Player ${r.p.k + 1}</h4><p class="r-sub">${r.p.inst.title} · ${r.p.D.label}</p>`}
      <div class="r-grade g-${grade(r)}">${grade(r)}</div>
      <p class="r-stars">${[...starText(r.p.failed ? 0 : r.stars)].map((c, i) => `<span style="animation-delay:${.25 + i * .18}s">${c}</span>`).join('')}</p>
      <p class="r-score"><span class="n" data-n="${r.score}">${REDUCED ? r.score.toLocaleString() : '0'}</span>${r.isBest ? '<span> · </span><span>new best</span>' : ''}</p>
      <div class="r-bar" title="Perfect, great, good, missed">${[['perfect', r.st.perfect], ['great', r.st.great], ['good', r.st.good], ['miss', r.st.miss]].map(([k, v]) => `<i class="${k}" style="flex:${v}"></i>`).join('')}</div>
      <ul>${[['Notes hit', r.pct + '%'], ['Best streak', r.st.max], ['Perfect', r.st.perfect], ['Great', r.st.great], ['Good', r.st.good], ['Missed', r.st.miss], ['Extra presses', r.st.over], ['Boosts', r.st.surges]]
        .map(([k, v]) => `<li><b>${v}</b>${k}</li>`).join('')}</ul>${timingLine(r.st)}${sectionRows(r.p)}</div>`).join('');
  $('r-players').querySelectorAll('[data-sec]').forEach(b => { b.firstChild.textContent = G.sections[+b.dataset.sec].name; });   // names come from files: text only
  if (mode === 'online' && room) {
    presence({st: 'done', score: r0.score, pct: r0.pct, stars: r0.stars, max: r0.st.max});
    renderBoard($('r-board'));
  }
  $('r-board').hidden = !(mode === 'online' && room);
  stopRun();
  view('g-result');
  if (!REDUCED) {                                            // the score rolls up from zero, half a second after the grade lands
    const t0 = performance.now(), tick = () => {
      const k = Math.min(1, (performance.now() - t0 - 500) / 1100), e = k <= 0 ? 0 : 1 - (1 - k) ** 3;
      for (const el of document.querySelectorAll('.r-score .n')) el.textContent = Math.round(+el.dataset.n * e).toLocaleString();
      if (k < 1 && !$('g-result').hidden) setTimeout(tick, 30);
    };
    tick();
  }
  if (rows.some(r => r.stars >= 4 || (r.pct === 100 && r.st.over === 0 && !r.p.failed))) confetti();
}

// Share card: the last result as a 1200 x 630 picture, saved to the downloads folder
let lastCard = null;
async function shareCard() {
  const d = lastCard;
  if (!d) return;
  const paint = async art => {
    const c = document.createElement('canvas'), x = c.getContext('2d'), w = c.width = 1200, h = c.height = 630;
    const bg = x.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#241a20'); bg.addColorStop(1, '#0b080b');
    x.fillStyle = bg; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#d8b46c66'; x.lineWidth = 3; x.strokeRect(22, 22, w - 44, h - 44);
    let left = 80;
    if (art) {
      const img = new Image();
      img.src = art; await img.decode();
      x.save(); x.beginPath(); x.roundRect(80, 115, 400, 400, 24); x.clip(); x.drawImage(img, 80, 115, 400, 400); x.restore();
      left = 540;
    }
    const wide = w - left - 80;
    x.textBaseline = 'alphabetic'; x.textAlign = 'left';
    x.fillStyle = '#d8b46c'; x.font = '800 22px Figtree, sans-serif'; x.fillText('ROCK STAGE', left, 120);
    x.fillStyle = '#efe9e1'; x.font = '600 64px "Cormorant Garamond", Georgia, serif'; x.fillText(d.title, left, 200, wide);
    x.fillStyle = '#a89f95'; x.font = '400 28px Figtree, sans-serif'; x.fillText(d.band, left, 244, wide);
    x.font = '400 22px Figtree, sans-serif'; x.fillText(d.sub, left, 282, wide);
    x.fillStyle = '#ffd166'; x.font = '48px Figtree, sans-serif'; x.fillText(starText(d.stars), left, 360);
    x.fillStyle = '#efe9e1'; x.font = '800 72px Figtree, sans-serif'; x.fillText(d.score.toLocaleString(), left, 450, wide - 170);
    x.fillStyle = '#a89f95'; x.font = '400 26px Figtree, sans-serif'; x.fillText(tx(`${d.pct}% of the notes · best streak ${d.max}`), left, 500, wide);
    x.textAlign = 'right'; x.fillStyle = d.grade === 'F' ? '#e5484d' : '#ffd166'; x.font = '800 170px Figtree, sans-serif'; x.fillText(d.grade, w - 80, 470);
    return new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('no picture'))), 'image/png'));
  };
  let blob;
  try { blob = await paint(d.art); } catch { blob = await paint(null); }   // a cover this page may not read is left out
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `rock-stage-${d.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'score'}.png`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
$('r-share').addEventListener('click', shareCard);
const tx = s => (window.RockLang ? window.RockLang.tx(s) : s);   // the Portuguese option's translator, when it is on

// A short burst of confetti over the results
function confetti() {
  if (REDUCED) return;
  const c = $('r-confetti'), g = c.getContext('2d'), w = c.width = c.clientWidth, h = c.height = c.clientHeight;
  const bits = Array.from({length: 160}, () => ({x: Math.random() * w, y: -20 - Math.random() * h * .5, vx: (Math.random() - .5) * 3, vy: 2 + Math.random() * 4,
    r: Math.random() * 6, s: 4 + Math.random() * 6, c: COLORS[Math.floor(Math.random() * 5)]}));
  const t0 = performance.now();
  const tick = () => {
    const age = performance.now() - t0;
    g.clearRect(0, 0, w, h);
    for (const b of bits) {
      b.x += b.vx; b.y += b.vy; b.r += .1;
      g.save(); g.translate(b.x, b.y); g.rotate(b.r); g.fillStyle = b.c; g.globalAlpha = Math.max(0, 1 - age / 4000);
      g.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2); g.restore();
    }
    if (age < 4000 && !$('g-result').hidden) requestAnimationFrame(tick); else g.clearRect(0, 0, w, h);
  };
  requestAnimationFrame(tick);
}

// ---------- Video play-along (YouTube): you record the notes to the clip, then play them ----------
// YouTube only plays inside the local version (claude.ai artifacts can't embed other sites).
// The clip sits beside the highway, never under it, as YouTube's embed rules ask.
const videos = load('rock-videos', []);
let vIdx = 0, ytLoading = null;
const saveVideos = () => save('rock-videos', videos);
const vmsg = text => { $('v-msg').textContent = text; };
function loadYT() {
  if (window.YT && window.YT.Player) return Promise.resolve();
  if (ytLoading) return ytLoading;
  ytLoading = new Promise((res, rej) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { if (prev) prev(); res(); };
    const sc = document.createElement('script');
    sc.src = 'https://www.youtube.com/iframe_api';
    sc.onerror = () => { ytLoading = null; rej(new Error('blocked')); };
    document.head.append(sc);
    setTimeout(() => { if (!(window.YT && window.YT.Player)) { ytLoading = null; rej(new Error('timeout')); } }, 15000);
  });
  return ytLoading;
}
const NO_YT = 'YouTube can’t load here. Video mode works in the local version: open “abrir-local.bat” in the studio folder.';
const parseYT = url => {
  const id = (url.match(/(?:[?&]v=|youtu\.be\/|embed\/|shorts\/)([A-Za-z0-9_-]{11})/) || [])[1] || (/^[A-Za-z0-9_-]{11}$/.test(url) ? url : null);
  const list = (url.match(/[?&]list=([A-Za-z0-9_-]+)/) || [])[1] || null;
  return {id, list};
};
// A hidden player reads the playlist's videos and their titles
function readPlaylist(list, first) {
  return new Promise(res => {
    const host = document.createElement('div'), inner = document.createElement('div');
    host.style.cssText = 'position:fixed;left:-10000px;top:0;width:320px;height:180px';
    host.append(inner); document.body.append(host);
    let done = false, pl = null;
    const end = out => { if (done) return; done = true; try { pl.destroy(); } catch {} host.remove(); res(out); };
    const titles = async ids => {
      const out = [];
      for (const vid of ids.slice(0, 50)) {
        pl.cueVideoById(vid);
        let title = '';
        for (let k = 0; k < 15 && !title; k++) { await new Promise(r => setTimeout(r, 150)); const d = pl.getVideoData && pl.getVideoData(); if (d && d.video_id === vid) title = d.title || ''; }
        out.push({vid, title});
      }
      end(out);
    };
    pl = new YT.Player(inner, {width: '320', height: '180', videoId: first || undefined, playerVars: {listType: 'playlist', list},
      events: {
        onReady: () => {
          let n = 0;
          const poll = setInterval(() => {
            const ids = pl.getPlaylist && pl.getPlaylist();
            if ((ids && ids.length) || ++n > 30) { clearInterval(poll); ids && ids.length ? titles(ids) : end(null); }
          }, 200);
        },
        onError: () => end(null)
      }});
    setTimeout(() => end(null), 60000);
  });
}
$('v-add').addEventListener('click', async () => {
  const {id, list} = parseYT($('v-url').value.trim());
  if (!id && !list) { vmsg('That doesn’t look like a YouTube link.'); return; }
  vmsg('Reading YouTube…');
  try { await loadYT(); } catch { vmsg(NO_YT); return; }
  let found = id ? [{vid: id, title: ''}] : [];
  if (list) { vmsg('Reading the playlist and its titles…'); found = (await readPlaylist(list, id)) || found; }
  let added = 0;
  for (const f of found) {
    if (videos.some(v => v.vid === f.vid)) continue;
    videos.push({id: 'v-' + f.vid, vid: f.vid, title: (f.title || `Video ${videos.length + 1}`).slice(0, 80), chart: null, offset: 0});
    added++;
  }
  saveVideos();
  vmsg(added ? `Added ${added} video${added > 1 ? 's' : ''}. Pick one and record its notes.` : 'Those videos are already in your list.');
  detail(); loadWatch();
});
$('v-list').addEventListener('click', e => { const b = e.target.closest('.song'); if (b) { vIdx = +b.dataset.v; detail(); loadWatch(); } });
$('v-record').addEventListener('click', () => playVideo(true));
$('v-remove').addEventListener('click', () => { if (!videos[vIdx]) return; videos.splice(vIdx, 1); vIdx = 0; saveVideos(); detail(); loadWatch(); });
$('v-offset').addEventListener('input', e => {
  const v = videos[vIdx];
  if (!v) return;
  v.offset = +e.target.value; $('v-off').textContent = `${Math.round(v.offset * 1000)} ms`; saveVideos();
});

function detailVideo() {
  const v = videos[vIdx];
  const ul = $('v-list');
  ul.innerHTML = '';
  videos.forEach((x, i) => {                         // titles come from YouTube: text only
    const li = document.createElement('li'), b = document.createElement('button'), t = document.createElement('b'), sp = document.createElement('span'), em = document.createElement('em');
    b.className = 'song'; b.dataset.v = i; b.setAttribute('aria-current', i === vIdx);
    t.textContent = x.title;
    sp.textContent = x.chart ? `${x.chart.length} notes recorded` : 'No notes yet';
    const bk = best[`${x.id}|video|${DIFFS[cfg[0].diff].id}`];
    em.textContent = bk ? starText(bk.stars) : '';
    b.append(t, sp, em); li.append(b); ul.append(li);
  });
  $('d-title').textContent = v ? v.title : 'Play along with a video';
  $('d-band').textContent = v ? 'YouTube video' : '';
  $('d-meta').textContent = v ? (v.chart ? `${v.chart.length} notes recorded${v.dur ? ' · ' + fmt(v.dur) : ''}` : 'Record the notes first: play the clip and press the keys in time with it.') : 'Paste a YouTube video or playlist link, then add it.';
  $('d-diffs').innerHTML = DIFFS.map((D, d) => {
    const b = v && best[`${v.id}|video|${D.id}`], n = v && v.chart ? videoChart(v, d).length : 0, r = v && v.dur ? Math.max(1, Math.min(5, Math.round(n / v.dur / 1.1))) : 1;
    return `<button role="radio" data-d="${d}" aria-checked="${d === cfg[0].diff}"><b>${D.label}</b><span class="dots">${'●'.repeat(r)}${'○'.repeat(5 - r)}</span><span>${b ? starText(b.stars) + ' · ' + b.score.toLocaleString() : 'Not played'}</span></button>`;
  }).join('');
  $('v-record').disabled = !v;
  $('v-record').textContent = v && v.chart ? 'Record the notes again' : 'Record the notes';
  $('v-remove').hidden = !v;
  $('v-offset').value = v ? v.offset : 0;
  $('v-off').textContent = `${Math.round((v ? v.offset : 0) * 1000)} ms`;
  $('d-play').textContent = 'Play';
  $('d-keys').textContent = 'Recording uses all five lanes, D F J K L: hold a key for a long note. Easier levels are made from your recording.';
  if (window.claude && !window.YT) vmsg(NO_YT);
}

// The recorded notes, thinned for easier levels (fewer notes, fewer lanes, no chords below Hard)
function videoChart(v, d) {
  const D = DIFFS[d], gap = [.5, .3, .16, 0][d], map = D.lanes === 5 ? [0, 1, 2, 3, 4] : D.lanes === 4 ? [0, 1, 2, 3, 3] : [0, 0, 1, 2, 2];
  const out = [], seen = {};
  let lastT = -9;
  for (const n of v.chart) {
    const chord = Math.abs(n.t - lastT) < .03;
    if (chord ? d < 2 : n.t - lastT < gap) continue;
    const lane = map[n.lane], key = lane + ':' + Math.round(n.t * 50);
    if (seen[key]) continue;
    seen[key] = 1;
    out.push({t: n.t, lane, tail: n.d || 0, surge: null, hit: null});
    if (!chord) lastT = n.t;
  }
  out.sort((a, b) => a.t - b.t || a.lane - b.lane);
  const next = {};
  for (let k = out.length - 1; k >= 0; k--) {        // a hold never runs into the next note in its lane
    const g = out[k];
    if (next[g.lane] !== undefined && g.t + g.tail > next[g.lane] - .1) g.tail = Math.max(0, next[g.lane] - .1 - g.t);
    if (g.tail < .3) g.tail = 0;
    g.tailBeats = g.tail * 2;
    next[g.lane] = g.t;
  }
  out.forEach((g, i) => { const k = Math.floor(i / 8); g.surge = k % 5 === 2 ? k : null; });   // every fifth run of eight is a Surge phrase
  return out;
}

// The clip's own clock, smoothed between YouTube's coarse time reports
const vclock = {t: 0, perf: 0, playing: false, last: -1};
function pollVideo() {
  const yt = G.yt;
  if (!yt || !yt.getCurrentTime) return;
  const now = performance.now(), s = yt.getCurrentTime() || 0, playing = yt.getPlayerState && yt.getPlayerState() === 1;
  if (!playing || !vclock.playing) { vclock.t = s; vclock.perf = now; vclock.playing = playing; vclock.last = s; return; }
  if (s !== vclock.last) {
    const err = s - (vclock.t + (now - vclock.perf) / 1000);
    if (Math.abs(err) > .25) { vclock.t = s; vclock.perf = now; } else vclock.t += err * .1;
    vclock.last = s;
  }
}
const videoNow = perf => (vclock.playing ? vclock.t + (perf - vclock.perf) / 1000 : vclock.t);

async function playVideo(record) {
  const v = videos[vIdx];
  if (!v || (!record && !v.chart)) return;
  stopRun();
  try { await loadYT(); } catch { vmsg(NO_YT); return; }
  const D = record ? DIFFS[3] : DIFFS[cfg[0].diff], gems = record ? [] : videoChart(v, cfg[0].diff);
  linkChords(gems);
  const byLane = Array.from({length: D.lanes}, () => []);
  gems.forEach(g => byLane[g.lane].push(g));
  const phrases = {};
  for (const g of gems) if (g.surge !== null) (phrases[g.surge] ||= {total: 0, hit: 0, broken: false}).total++;
  const p = {
    k: 0, c: {...cfg[0]}, inst: {title: 'Video'}, part: 'video', D, gems, byLane, ptr: byLane.map(() => 0), vis: 0, phrases,
    layout: layoutsFor('solo')[0], bus: null, stem: [], base: gems.reduce((a, g) => a + 50 + g.tailBeats * 25, 0),
    holding: Array(5).fill(null), pressed: Array(5).fill(false), flash: Array(5).fill(0), sparks: [],
    stats: {score: 0, combo: 0, max: 0, perfect: 0, great: 0, good: 0, miss: 0, over: 0, surges: 0},
    crowd: .6, surge: 0, surgeOn: false, muted: false, failed: false, note: null, geo: null
  };
  Object.assign(vclock, {t: 0, perf: performance.now(), playing: false, last: -1});
  view('g-play');
  $('g-play').classList.add('with-video');
  $('g-board').hidden = true; $('g-pause').hidden = true;
  $('g-title').textContent = record ? `Recording · ${v.title}` : `${v.title} · ${D.label}`;
  $('h-song').textContent = record ? 'Press D F J K L in time with the music; hold for long notes. P pauses; Song list stops and saves.' : v.title;
  $('g-video').innerHTML = '<div id="g-video-inner"></div>';
  G = {video: true, record, v, players: [p], spb: .5, endT: 1e9, ended: false, paused: false, lastT: 0, lastPresence: 0, hudKey: '',
       time: perf => videoNow(perf) - (record ? 0 : v.offset), rec: [], recOpen: {}};
  hudSections();
  if (record) notice(p, 'Recording');
  const run = G;
  run.yt = new YT.Player('g-video-inner', {
    width: '100%', height: '100%', videoId: v.vid,
    playerVars: {autoplay: 1, controls: 1, rel: 0, playsinline: 1, disablekb: 1, fs: 0, iv_load_policy: 3},
    events: {
      onReady: e => {
        if (G !== run) return;
        const d = e.target.getDuration();
        if (d) { run.endT = d + .5; v.dur = d; }
        const title = e.target.getVideoData && e.target.getVideoData().title;
        if (title) { v.title = title.slice(0, 80); saveVideos(); }
        e.target.setVolume(ytVol());
        e.target.playVideo();
      },
      onStateChange: e => { if (G === run && e.data === 0) run.ended = true; },
      onError: () => {
        if (G !== run) return;
        stopRun(); menu();
        vmsg('This video can’t be played here: its owner doesn’t allow playing it on other sites. Try another upload of the song.');
      }
    }});
  resize();
  requestAnimationFrame(frame);
}
function saveRecording() {
  const g = G;
  if (!g || !g.record || g.saved) return;
  g.saved = true;
  const notes = g.rec.map(n => ({t: +n.t.toFixed(3), lane: n.lane, d: n.d >= .35 ? +n.d.toFixed(3) : 0})).sort((a, b) => a.t - b.t);
  if (notes.length >= 4) { g.v.chart = notes; saveVideos(); vmsg(`Saved ${notes.length} notes for “${g.v.title}”. Pick a level and press Play.`); }
  else vmsg('Too few notes were recorded, so nothing was saved.');
}

// ---------- Online versus: players in a room with a code, live scoreboard ----------
// Inside a shared Claude artifact the room is Claude's `room` capability. Everywhere else (the GitHub site) browsers
// connect straight to each other (WebRTC data channels). PeerJS's free public server (no account) only carries the
// handshake, a few messages per player; nicknames, scores and starts then go browser to browser.
// A room code has 4 seats (rockstage-<code>-1..4 on that server): a newcomer takes the first free seat and calls the others.
const SIGNAL = 'wss://0.peerjs.com/peerjs?key=peerjs&version=1.5.4', ROOM_MAX = 4;
const ICE = [{urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478']}];
const gathered = pc => new Promise(done => {          // send the offer once its network routes are known (max 3 s)
  if (pc.iceGatheringState === 'complete') return done();
  pc.addEventListener('icegatheringstatechange', () => pc.iceGatheringState === 'complete' && done());
  setTimeout(done, 3000);
});
// Same shape as Claude's room: presence(patch), onPeers(cb, onClose), leave(). Each peer also carries `offset`,
// how far its clock is ahead of ours, so a start time means the same moment on every PC.
// shortcut: if the PeerJS server drops us mid-game, players already connected keep playing but nobody new can join.
function p2pJoin(name) {
  const base = 'rockstage-' + name.replace(/[^a-z0-9-]/g, '') + '-', peers = new Map();
  let mine = {}, onChange = () => {}, ws = null, me = '', beat = null, left = false, myK = 0, reopening = false;
  const retries = new Map();                                 // seat -> how many times we have called it back
  // the server only relays messages shaped like the PeerJS client's own
  const sig = (type, dst, sdp) => ws && ws.readyState === 1 && ws.send(JSON.stringify({type, dst,
    payload: {sdp, type: 'data', connectionId: 'dc_rock', label: 'rock', serialization: 'json', reliable: true, browser: 'chrome'}}));
  const list = () => [{id: me, isMe: true, offset: 0, presence: mine},
    ...[...peers].filter(([, p]) => p.open).map(([id, p]) => ({id, isMe: false, offset: p.offset || 0, presence: p.presence || {}}))];
  const changed = () => onChange({peers: list()});
  const send = (p, m) => { if (p.dc.readyState === 'open') p.dc.send(JSON.stringify(m)); };
  const drop = id => {
    const p = peers.get(id);
    if (!p) return;
    peers.delete(id); p.pc.close();
    if (p.open) changed();
    // a player who vanished without a goodbye may only have blinked: the lower seat calls back, a few times
    const n = retries.get(id) || 0;
    if (!left && !p.gone && (p.open || n) && me && me < id && n < 4) {
      retries.set(id, n + 1);
      setTimeout(() => { if (!left && !peers.has(id)) call(id).catch(() => drop(id)); }, 2000 * (n + 1));
    } else retries.delete(id);
  };
  // the handshake server dropped us: take the same seat again (it frees after a few seconds), then call whoever is missing
  const reopen = () => {
    if (reopening || left) return;
    reopening = true;
    setTimeout(async () => {
      reopening = false;
      if (left) return;
      try {
        if (!(await seat(myK))) { reopen(); return; }
        for (let j = 1; j <= ROOM_MAX; j++) if (j !== myK && !peers.has(base + j)) call(base + j).catch(() => drop(base + j));
      } catch { reopen(); }
    }, 4000);
  };
  const link = id => {
    const pc = new RTCPeerConnection({iceServers: ICE}), dc = pc.createDataChannel('rock', {negotiated: true, id: 0});
    const p = {pc, dc, open: false, rtt: Infinity};
    peers.set(id, p);
    const ping = () => send(p, {ping: Date.now()});
    dc.onopen = () => { p.open = true; retries.delete(id); send(p, {p: mine}); ping(); setTimeout(ping, 1500); setTimeout(ping, 4000); changed(); };
    dc.onclose = () => { if (peers.get(id) === p) drop(id); };
    dc.onmessage = e => {
      let m;
      try { m = JSON.parse(e.data); } catch { return; }
      if (!m || typeof m !== 'object') return;
      if (m.p && typeof m.p === 'object') { p.presence = m.p; changed(); }
      else if (m.l && typeof m.l === 'object') { (p.live ||= []).push(m.l); if (p.live.length > 60) p.live.shift(); }   // a partner's live play: every packet is kept until the next frame reads it, no redraw
      else if (typeof m.ping === 'number') send(p, {pong: m.ping, t: Date.now()});
      else if (typeof m.pong === 'number' && typeof m.t === 'number') {
        const now = Date.now(), rtt = now - m.pong;
        if (rtt < p.rtt) { p.rtt = rtt; p.offset = m.t + rtt / 2 - now; }   // the fastest round trip gives the best estimate
      } else if (m.bye) { p.gone = true; drop(id); }
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' && peers.get(id) === p) { drop(id); onlineStatus('A player couldn’t connect directly (their network blocks it).'); }
    };
    setTimeout(() => { if (!p.open && peers.get(id) === p) drop(id); }, 25000);
    return p;
  };
  const call = async id => {
    const p = link(id);
    p.calling = true;
    await p.pc.setLocalDescription(await p.pc.createOffer());
    await gathered(p.pc);
    if (peers.get(id) === p) sig('OFFER', id, p.pc.localDescription.toJSON());
  };
  const signal = async m => {
    const sdp = m.payload && m.payload.sdp, src = m.src;
    if (typeof src !== 'string' || !src.startsWith(base)) return;
    if (m.type === 'OFFER' && sdp && sdp.type === 'offer') {
      const old = peers.get(src);
      if (old && (old.open || (old.calling && me < src))) return;   // both called at once: the lower seat's call wins
      if (old) drop(src);
      const p = link(src);
      await p.pc.setRemoteDescription(sdp);
      await p.pc.setLocalDescription(await p.pc.createAnswer());
      await gathered(p.pc);
      if (peers.get(src) === p) sig('ANSWER', src, p.pc.localDescription.toJSON());
    } else if (m.type === 'ANSWER' && sdp && sdp.type === 'answer' && peers.get(src)?.calling) {
      await peers.get(src).pc.setRemoteDescription(sdp);
    } else if ((m.type === 'EXPIRE' || m.type === 'LEAVE') && !peers.get(src)?.open) drop(src);   // nobody in that seat
  };
  const seat = k => new Promise((resolve, reject) => {
    const s = new WebSocket(`${SIGNAL}&id=${base + k}&token=${Math.random().toString(36).slice(2)}`);
    let opened = false;
    s.onmessage = e => {
      let m;
      try { m = JSON.parse(e.data); } catch { return; }
      if (m.type === 'OPEN') { opened = true; ws = s; me = base + k; resolve(true); }
      else if (m.type === 'ID-TAKEN') { s.close(); resolve(false); }
      else if (ws === s) signal(m).catch(() => drop(m.src));
    };
    s.onerror = s.onclose = () => { if (!opened) reject(new Error('signal server unreachable')); else if (ws === s) reopen(); };
  });
  const room = {
    name,
    presence(patch) {
      mine = {...mine, ...patch};
      for (const p of peers.values()) send(p, {p: mine});
      changed();
      return Promise.resolve();
    },
    onPeers(cb) { onChange = cb; changed(); },
    live(data) { for (const p of peers.values()) send(p, {l: data}); },
    liveOf(id) { const p = peers.get(id), l = p?.live || []; if (p) p.live = []; return l; },   // the packets that came since the last read
    leave() {
      left = true;
      for (const p of peers.values()) { send(p, {bye: 1}); p.pc.close(); }
      peers.clear(); clearInterval(beat); ws?.close();
      return Promise.resolve();
    },
  };
  return (async () => {
    let k = 1;
    while (k <= ROOM_MAX && !(await seat(k))) k++;
    if (k > ROOM_MAX) throw new Error('full');
    myK = k;
    beat = setInterval(() => ws.readyState === 1 && ws.send(JSON.stringify({type: 'HEARTBEAT'})), 20000);
    for (let j = 1; j <= ROOM_MAX; j++) if (j !== k && !peers.has(base + j)) call(base + j).catch(() => drop(base + j));
    return room;
  })();
}

let roomApi = null, room = null, roomPeers = [], lastStart = null, lastPrep = null;
// Versus or co-op, for 2 players here and for online rooms (whoever starts a song sets it for the whole room).
// Co-op: one band score, and one crowd meter, the average of everyone's; when it empties the whole band fails.
let teamMode = load('rock-team', 'vs');
const coopOn = () => teamMode === 'coop' && (mode === 'duo' || (mode === 'online' && !!room));
function setTeam(v) { teamMode = v === 'coop' ? 'coop' : 'vs'; $('d-team').value = teamMode; save('rock-team', teamMode); }
setTeam(teamMode);
$('d-team').addEventListener('change', e => setTeam(e.target.value));
const bandPeers = () => (mode === 'online' && room && G ? roomPeers.filter(p => !p.isMe && p.presence.run === G.runId && p.presence.st !== 'watch') : []);
const bandScore = () => G.players.reduce((a, p) => a + p.stats.score, 0) + bandPeers().reduce((a, p) => a + (Number(p.presence.score) || 0), 0);
function bandCrowd() {
  const v = [...G.players.map(p => p.crowd), ...bandPeers().map(p => (typeof p.presence.crowd === 'number' ? p.presence.crowd : .6))];
  return v.reduce((a, b) => a + b, 0) / v.length;
}
let nick = load('rock-nick', '') || 'Player ' + Math.floor(Math.random() * 900 + 100);
$('o-nick').value = nick;
const direct = typeof RTCPeerConnection === 'function' ? {join: p2pJoin} : null;
const roomReady = window.claude && window.claude.use ? window.claude.use('room') : Promise.resolve(direct);
roomReady.then(r => { roomApi = r; onlineStatus(); }, () => onlineStatus());
// An invite link (…?room=code) opens the game straight in that room
const invited = (new URLSearchParams(location.search).get('room') || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12);
if (invited) roomReady.then(() => { $('games-btn').click(); mode = 'online'; $('o-code').value = invited; detail(); loadWatch(); if (roomApi && !room) $('o-join').click(); }, () => {});
function onlineStatus(text) {
  $('o-status').textContent = text || (room ? `In room ${room.name.replace(/^rock-/, '')}. Pick a song and start it for everyone.`
    : roomApi ? `Pick a nickname and a room code, then join. Up to ${ROOM_MAX} players who join the same code play against each other.`
    : 'This browser can’t play online. Use 2 players here instead.');
  $('o-join').textContent = room ? 'Leave room' : 'Join room';
  $('o-join').disabled = !roomApi;
  $('o-tools').hidden = !room; $('o-say').hidden = !room;
}
function connectRoom() { onlineStatus(); }
// Lobby chat: each player's latest line rides their presence; a new stamp means a new line
const chat = [], said = new Map();
function chatAdd(name, text) {
  chat.push([name, text]);
  if (chat.length > 30) chat.shift();
  $('o-chat').replaceChildren(...chat.map(([n, t]) => { const li = document.createElement('li'), b = document.createElement('b'); b.textContent = n + ': '; li.append(b, t); return li; }));   // other players' words: text only
  $('o-chat').scrollTop = 1e6;
}
$('o-say').addEventListener('keydown', e => {
  const t = e.target.value.trim().slice(0, 120);
  if (e.code !== 'Enter' || !t || !room) return;
  e.target.value = '';
  presence({say: {n: Date.now(), t}});
  chatAdd(nick, t);
});
// Friends' bests: when a room song ends, each partner's result is kept with that song (this browser only)
const friends = load('rock-friends', {});
let lastRunSong = null, specNext = false;
function friendSave(song, name, pr) {
  const score = Math.floor(Number(pr.score)) || 0;
  if (!song || score <= 0 || ['__proto__', 'constructor', 'prototype'].includes(name)) return;
  const f = friends[song] ||= {};
  if (f[name] && f[name].score >= score) return;
  f[name] = {score, stars: Math.max(0, Math.min(5, Math.floor(Number(pr.stars)) || 0)), diff: typeof pr.diff === 'string' ? pr.diff.slice(0, 12) : ''};
  const names = Object.keys(f);
  if (names.length > 8) delete f[names.sort((a, b) => f[a].score - f[b].score)[0]];
  save('rock-friends', friends);
}
function onRoom() {                                          // runs whenever anyone's presence changes
  for (const p of roomPeers) {
    if (p.isMe) continue;
    const s = p.presence.say;
    if (s && typeof s.t === 'string' && typeof s.n === 'number' && said.get(p.id) !== s.n) { said.set(p.id, s.n); chatAdd(peerName(p), s.t.slice(0, 120)); }
    if (p.presence.st === 'done' && p.presence.run === lastStart && lastRunSong) friendSave(lastRunSong, peerName(p), p.presence);
  }
}
let ready = false;                                           // "I'm ready" in the lobby; a song starting clears it
const showReady = () => { $('o-ready').textContent = ready ? '✓ Ready (click to undo)' : 'I’m ready'; $('o-ready').setAttribute('aria-pressed', ready); };
function presence(patch) {
  if (!room) return;
  if (patch.st === 'play' && ready) { ready = false; showReady(); }
  if (patch.st === 'play' && G?.spec) patch = {...patch, st: 'watch', run: null};   // a spectator is in the room but not in the song
  room.presence({nick: nick.slice(0, 24), rdy: ready, rank: rankName(), ...patch}).catch(() => {});
}
$('o-ready').addEventListener('click', () => { ready = !ready; showReady(); presence({}); });
$('o-invite').addEventListener('click', async () => {
  if (!room) return;
  const link = `${location.origin}${location.pathname}?room=${room.name.replace(/^rock-/, '')}`;
  try { await navigator.clipboard.writeText(link); onlineStatus('Invite link copied. Send it to your friends: it opens the game in this room.'); }
  catch { onlineStatus('Copy this link for your friends: ' + link); }
});
$('o-nick').addEventListener('change', e => { nick = e.target.value.trim().slice(0, 24) || nick; save('rock-nick', nick); presence({}); });
$('o-join').addEventListener('click', async () => {
  if (!roomApi) return;
  if (room) { await room.leave().catch(() => {}); room = null; roomPeers = []; ready = false; showReady(); renderPeers(); onlineStatus(); detail(); return; }
  const code = $('o-code').value.trim().toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12);
  if (!code) { onlineStatus('Type a room code first (letters and numbers).'); return; }
  onlineStatus('Joining…');
  try {
    room = await roomApi.join('rock-' + code);
    room.onPeers(ch => { roomPeers = ch.peers; onRoom(); renderPeers(); checkStart(); if (G) renderBoard(); else if (!$('g-result').hidden && !$('r-board').hidden) renderBoard($('r-board')); }, () => { room = null; onlineStatus('The room closed. Join again.'); });
    presence({st: 'lobby', inst: S.byId(cfg[0].inst).title, diff: DIFFS[cfg[0].diff].label});
    onlineStatus(); detail();
  } catch (e) {
    room = null; onlineStatus(e && e.message === 'full' ? `That room already has ${ROOM_MAX} players. Try another code.` : 'Could not join the room right now. Try again in a moment.');
  }
});
// Everyone in a room sees each player's presence: nickname, state, live score
const peerName = p => (typeof p.presence.nick === 'string' && p.presence.nick.trim() ? p.presence.nick.slice(0, 24) : 'Player');
function renderPeers() {
  const ul = $('o-peers');
  ul.innerHTML = '';
  for (const p of roomPeers) {
    const li = document.createElement('li'), pr = p.presence;
    li.textContent = `${peerName(p)}${p.isMe ? ' (you)' : ''} · ${pr.st === 'play' ? 'playing' : pr.st === 'watch' ? 'watching' : pr.st === 'done' ? 'finished' : 'in the lobby'}${pr.rdy === true && pr.st !== 'play' ? ' · ready ✓' : ''}${typeof pr.inst === 'string' ? ' · ' + pr.inst.slice(0, 24) : ''}${RANKS.some(r => r[1] === pr.rank) ? ' · ' + pr.rank : ''}`;
    ul.append(li);
  }
}
function renderBoard(el = $('g-board')) {
  const rows = roomPeers.filter(p => p.presence.st !== 'watch' && !(p.isMe && G?.spec) && (G ? p.presence.run === G.runId : p.presence.run === lastStart))
    .map(p => ({name: peerName(p), me: p.isMe, score: Number(p.presence.score) || 0, pct: Number(p.presence.pct) || 0, st: p.presence.st, stars: Math.max(0, Math.min(5, Number(p.presence.stars) || 0)), max: Number(p.presence.max) || 0}))
    .sort((a, b) => b.score - a.score);
  el.innerHTML = '';
  // on the results screen everyone gets a card; the winner's is crowned once all have finished (versus only)
  const cards = el.id === 'r-board', coop = G?.coop || (!G && teamMode === 'coop'), won = cards && !coop && rows.length > 1 && rows.every(r => r.st !== 'play');
  el.classList.toggle('cards', cards);
  const h = document.createElement('h4');
  h.textContent = G?.coop || (!G && teamMode === 'coop') ? `Band · ${rows.reduce((a, r) => a + r.score, 0).toLocaleString()}` : 'Room';
  el.append(h);
  rows.forEach((r, i) => {
    const d = document.createElement('div');
    d.className = (cards ? 'ob ' : '') + (r.me ? 'me' : '') + (won && i === 0 ? ' win' : '');
    if (cards) {
      for (const [tag, text] of [['b', `${won && i === 0 ? '👑 ' : ''}${r.name}${r.me ? ' (you)' : ''}`], ['span', r.st === 'play' ? 'still playing…' : starText(r.stars)], ['strong', r.score.toLocaleString()], ['small', `${r.pct}% · streak ${r.max}`]]) {
        const x = document.createElement(tag); x.textContent = text; d.append(x);   // names come from other players: text only
      }
    } else d.textContent = `${i + 1}. ${r.name}${r.me ? ' (you)' : ''} — ${r.score.toLocaleString()} · ${r.pct}%${r.st === 'failed' ? ' · failed' : ''}`;
    el.append(d);
  });
  if (won && rows[0].me) unlock('onwin');
}
// Songs from the song library (local folder or GitHub) exist on every page that opened the same library
const shareable = s => !s.imported || !!(s.ch && s.local);
// A library song's audio takes a while to download, so it starts in two steps: everyone loads it and says ready, then
// the starter sets the start time. Built-in songs start straight away.
async function prepare(s) {
  if (!s.ch) return needed().every(S.isLoaded);
  await chResolve(s);
  if (s.ch.error) return false;
  await chDecode(s);
  return !!s.ch.buffers;
}
function startPressed() {
  if (mode === 'video') { playVideo(false); return; }
  if (mode !== 'online' || !room) { play(); return; }
  const s = LIST[songIdx], id = Math.random().toString(36).slice(2, 10);
  if (!shareable(s)) { onlineStatus('Imported songs live only in your browser, so they can’t be started for the room. Pick another song.'); return; }
  const coop = teamMode === 'coop';
  if (!s.ch) { presence({start: {song: s.id, at: Date.now() + 5000, id, coop}}); return; }
  presence({start: {song: s.id, at: 0, id, coop}});
  const t0 = Date.now(), wait = setInterval(() => {
    const ready = roomPeers.every(p => p.presence.ready === id);
    if (!room || (!ready && Date.now() - t0 < 60000)) { if (!room) clearInterval(wait); return; }
    clearInterval(wait);   // everyone is ready, or a minute passed: whoever is ready plays
    presence({start: {song: s.id, at: Date.now() + 4000, id, coop}});
  }, 500);
}
function checkStart() {
  if (G || $('game').hidden) return;
  for (const p of roomPeers) {
    const s = p.presence.start;
    if (!s || typeof s !== 'object' || typeof s.id !== 'string' || s.id === lastStart || typeof s.at !== 'number') continue;
    const idx = LIST.findIndex(x => x.id === s.song && shareable(x));
    if (s.at === 0) {
      if (s.id === lastPrep) continue;
      lastPrep = s.id;
      if (idx < 0) { onlineStatus(`${peerName(p)} picked a song this page doesn’t have. Open the same song library first.`); continue; }
      songIdx = idx; renderSongs(); detail();
      onlineStatus(`${peerName(p)} picked ${LIST[idx].title}. Loading it…`);
      prepare(LIST[idx]).then(ok => { if (ok) { presence({ready: s.id}); onlineStatus(`Ready. Waiting for everyone to load ${LIST[idx].title}…`); } });
      continue;
    }
    const wait = s.at - (p.offset || 0) - Date.now();    // the starter's clock, moved onto ours
    if (wait < -2000 || wait > 60000) continue;
    lastStart = s.id;
    if (idx < 0) { onlineStatus('Someone started a song this page doesn’t have.'); return; }
    const song = LIST[idx];
    if (song.ch ? !song.ch.buffers : !needed().every(S.isLoaded)) { onlineStatus('A song started, but it’s still loading here. Join the next one.'); return; }
    songIdx = idx;
    if (typeof s.coop === 'boolean') setTeam(s.coop ? 'coop' : 'vs');
    lastRunSong = song.id;
    if ($('o-watch').checked) autoNext = specNext = true;      // just watching: the game holds this seat's keys, unseen
    onlineStatus(`${peerName(p)} started ${song.title}${s.coop ? ' (co-op)' : ''}…`);
    play(Math.max(.4, wait / 1000), s.id);
    return;
  }
}
// Portuguese, when chosen: translate what is on the page now and whatever is written later (i18n.js)
window.RockLang?.start($('game'));
}
