/*
  Instrument studio: audio engine, the ten instruments and the main controls.

  Sounds: real recordings streamed when an instrument is first picked
  (Salamander Grand Piano; the nbrosowsky/tonejs-instruments set for guitars,
  bass, violin, cello, harp and xylophone; the Tone.js acoustic drum kit). The
  electric triangle, the theremin and the cymbals are synthesized.

  Each instrument is drawn as itself (views.js), with a keyboard view as an option.
  Mouse wheel: guitars and harp bend the strings, violin and cello draw the bow,
  the theremin moves the pitch.

  window.Studio is the API the rock game (game.js) uses to play a full band
  at exact audio times.
*/
{
// ---------- Notes ----------
const FIRST = 21, LAST = 108;            // A0 .. C8, the 88 keys
const NO_DAMPER = 90;                    // piano: F#6 and up ring on, like a real piano
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const PCS = {C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11};
const name = m => NAMES[m % 12] + (Math.floor(m / 12) - 1);
const isBlack = m => [1, 3, 6, 8, 10].includes(m % 12);
const hz = m => 440 * 2 ** ((m - 69) / 12);
const toMidi = s => {
  const [, l, a, o] = /^([A-G])(#|s|b)?(-?\d)$/.exec(s);
  return PCS[l] + (a === 'b' ? -1 : a ? 1 : 0) + 12 * (+o + 1);
};
console.assert(toMidi('A0') === 21 && toMidi('Cs4') === 61 && toMidi('Bb3') === 58 && toMidi('C8') === 108, 'note parsing');
const $ = id => document.getElementById(id);

// ---------- Audio graph: voices -> bus -> (dry + reverb) -> compressor -> volume ----------
const ctx = new (window.AudioContext || window.webkitAudioContext)({latencyHint: 'interactive'});
const bus = ctx.createGain(), wet = ctx.createGain(), verb = ctx.createConvolver();
const comp = ctx.createDynamicsCompressor(), master = ctx.createGain(), scope = ctx.createAnalyser();
const noiseBuffer = sec => {
  const n = ctx.sampleRate * sec, b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  }
  return b;
};
verb.buffer = (() => {                    // synthetic hall: decaying stereo noise
  const b = noiseBuffer(2.6);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    for (let i = 0; i < d.length; i++) d[i] *= (1 - i / d.length) ** 4;
  }
  return b;
})();
const noise = noiseBuffer(2);
comp.threshold.value = -12; comp.ratio.value = 4;
bus.connect(comp); bus.connect(verb).connect(wet).connect(comp);
comp.connect(master).connect(ctx.destination);
master.connect(scope);
scope.fftSize = 1024;
master.gain.value = +$('vol').value;
wet.gain.value = +$('room').value;

// Amp drive: pre-gain into a soft clipper, then a speaker-like band-pass
function makeDrive(dest, amount) {
  const pre = ctx.createGain(), sh = ctx.createWaveShaper(), hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), post = ctx.createGain();
  const curve = new Float32Array(1024);
  for (let i = 0; i < curve.length; i++) { const x = i / 511.5 - 1; curve[i] = Math.tanh(x * 3) / Math.tanh(3); }
  sh.curve = curve; sh.oversample = '4x';
  hp.type = 'highpass'; hp.frequency.value = 90;
  lp.type = 'lowpass'; lp.frequency.value = 4800;
  pre.connect(sh).connect(hp).connect(lp).connect(post).connect(dest);
  const set = a => { pre.gain.value = 1 + a * 14; post.gain.value = .5 / (1 + a * 1.6); };
  set(amount);
  return {input: pre, set};
}
const drive = makeDrive(bus, +$('drive').value);

// "Electric" triangle chain: tremolo + echo
function makeTri(dest) {
  const input = ctx.createGain(), trem = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain();
  const echo = ctx.createDelay(1), fb = ctx.createGain(), echoOut = ctx.createGain();
  lfo.frequency.value = 6; depth.gain.value = .35; trem.gain.value = .65;
  lfo.connect(depth).connect(trem.gain); lfo.start();
  echo.delayTime.value = .19; fb.gain.value = .35; echoOut.gain.value = .5;
  input.connect(trem); trem.connect(dest);
  trem.connect(echo); echo.connect(fb).connect(echo); echo.connect(echoOut).connect(dest);
  return input;
}
const triIn = makeTri(bus);

// ---------- Instruments ----------
const TJ = 'https://nbrosowsky.github.io/tonejs-instruments/samples/';
const every3 = [];
for (let m = FIRST; m <= LAST; m += 3) every3.push(name(m).replace('#', 's'));
const BEND_HINT = 'Scroll the mouse wheel up to bend the strings, down to let them back.';
const BOW_HINT = 'Press a spot on the fingerboard (or a key) for the note, then scroll the mouse wheel to draw the bow: faster strokes play louder and brighter. Scrolling alone bows the last note.';
const INST = [
  {id: 'piano', label: 'Piano', title: 'Grand piano', base: 'https://tonejs.github.io/audio/salamander/', files: every3,
   range: [21, 108], release: 'damper', hint: 'All 88 keys of a recorded concert grand. Click lower on a key to play louder; hold Space for the sustain pedal.'},
  {id: 'guitar', label: 'Guitar', title: 'Electric guitar', base: TJ + 'guitar-electric/', drive: true,
   files: 'A2 A3 A4 A5 C3 C4 C5 C6 Cs2 Ds3 Ds4 Ds5 E2 Fs2 Fs3 Fs4 Fs5', range: [40, 86], release: .08, wheel: 'bend',
   hint: 'Click any string at any fret. ' + BEND_HINT + ' Turn up the amp drive for a rock tone.'},
  {id: 'acoustic', label: 'Acoustic', title: 'Acoustic guitar', base: TJ + 'guitar-acoustic/',
   files: 'A2 A3 A4 As2 As3 As4 B2 B3 B4 C3 C4 C5 Cs3 Cs4 Cs5 D2 D3 D4 D5 Ds2 Ds3 Ds4 E2 E3 E4 F2 F3 F4 Fs2 Fs3 Fs4 G2 G3 G4 Gs2 Gs3 Gs4',
   range: [40, 79], release: .1, wheel: 'bend', hint: 'Click any string at any fret. ' + BEND_HINT},
  {id: 'violin', label: 'Violin', title: 'Violin', base: TJ + 'violin/', files: 'A3 A4 A5 A6 C4 C5 C6 C7 E4 E5 E6 G3 G4 G5 G6',
   range: [55, 100], bow: true, wheel: 'bow', hint: BOW_HINT},
  {id: 'cello', label: 'Cello', title: 'Cello', base: TJ + 'cello/',
   files: 'A2 A3 A4 As2 As3 B2 B3 B4 C2 C3 C4 C5 Cs3 Cs4 D2 D3 D4 Ds2 Ds3 Ds4 E2 E3 E4 F2 F3 F4 Fs3 Fs4 G2 G3 G4 Gs2 Gs3 Gs4',
   range: [36, 76], bow: true, wheel: 'bow', hint: BOW_HINT},
  {id: 'triangle', label: 'Triangle', title: 'Electric triangle', synth: 'triangle', range: [72, 108],
   hint: 'Strike anywhere along the bar: the pitch rises as you go round it, from the open corner up the left side, down the right and along the bottom. It runs through a tremolo and an echo, so let it ring.'},
  {id: 'xylophone', label: 'Xylophone', title: 'Xylophone', base: TJ + 'xylophone/', files: 'C5 C6 C7 C8 G4 G5 G6 G7',
   range: [65, 108], release: null, hint: 'Rosewood bars struck with hard mallets: naturals in front, sharps behind. Strike lower on a bar to hit harder.'},
  {id: 'harp', label: 'Harp', title: 'Concert harp', base: TJ + 'harp/',
   files: 'A2 A4 A6 B1 B3 B5 B6 C3 C5 D2 D4 D6 D7 E1 E3 E5 F2 F4 F6 F7 G1 G3 G5', range: [24, 103], release: null, wheel: 'bend',
   hint: 'Pluck the strings, or drag across them for a glissando (red strings are C, blue are F). Scroll the mouse wheel up to bend the ringing strings, down to let them back.'},
  {id: 'theremin', label: 'Theremin', title: 'Theremin', synth: 'theremin', range: [36, 96], wheel: 'pitch',
   hint: 'Hold the mouse in the field: left to right is pitch, top is loud. The mouse wheel moves your hand toward the pitch antenna; hold 1 to 9 for loudness, or a note key to glide to that note.'},
  {id: 'drums', label: 'Drums', title: 'Drum kit', drums: true, base: 'https://tonejs.github.io/audio/drum-samples/acoustic-kit/',
   files: 'kick snare hihat tom1 tom2 tom3', hint: 'Hit the drums and cymbals with the mouse or the keys shown. Space is the kick drum.'},
  {id: 'bass', title: 'Bass guitar', hidden: true, base: TJ + 'bass-electric/', release: .06,
   files: 'As1 As2 As3 As4 Cs1 Cs2 Cs3 Cs4 Cs5 E1 E2 E3 E4 G1 G2 G3 G4', range: [28, 67]}
];
INST.forEach(i => { if (typeof i.files === 'string') i.files = i.files.split(' '); });
const byId = id => INST.find(i => i.id === id);
const DRUMS = byId('drums');
const PADS = [
  {id: 'crash', label: 'Crash', key: 'KeyI', gm: [49, 57], cym: true},
  {id: 'ride', label: 'Ride', key: 'KeyO', gm: [51, 53, 59], cym: true},
  {id: 'hho', label: 'Open hi-hat', key: 'KeyE', gm: [46], cym: true},
  {id: 'hhc', label: 'Hi-hat', key: 'KeyD', gm: [42, 44], file: 'hihat', cym: true},
  {id: 'snare', label: 'Snare', key: 'KeyF', gm: [37, 38, 40], file: 'snare'},
  {id: 'tom1', label: 'High tom', key: 'KeyJ', gm: [48, 50], file: 'tom1'},
  {id: 'tom2', label: 'Mid tom', key: 'KeyK', gm: [45, 47], file: 'tom2'},
  {id: 'tom3', label: 'Floor tom', key: 'KeyL', gm: [41, 43], file: 'tom3'},
  {id: 'kick', label: 'Kick', key: 'Space', gm: [35, 36], file: 'kick'}
];
let cur = INST[0];

// ---------- Loading (each instrument's recordings load the first time they're needed) ----------
const status = $('status');
const isLoaded = inst => !inst.files || inst.state === 'ready';
const showStatus = () => {
  const n = cur.files ? cur.files.length : 0, title = cur.title.toLowerCase();
  if (cur.state === 'building') status.textContent = `Building ${title} sounds… ${cur.built} of ${cur.toBuild}`;
  else if (cur.state === 'loading') status.textContent = `Loading ${title} recordings… ${cur.ok} of ${n}`;
  else if (ctx.state !== 'running') status.textContent = 'Ready. Click or press a key to start the sound.';
  else status.textContent = cur.synthetic ? 'Ready · built-in sound (the recordings can’t load here)' : cur.bad ? `Ready · ${cur.bad} recordings missing` : 'Ready.';
};
// Fetch the recordings; if none can be fetched (offline, or inside a shared artifact), build sounds instead
function load(inst) {
  if (inst.state) return;
  inst.state = inst.files ? 'loading' : 'ready';
  inst.buf = {}; inst.ok = 0; inst.bad = 0;
  (inst.files || []).forEach(f =>
    fetch(inst.base + f + '.mp3')
      .then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(a => ctx.decodeAudioData(a))
      .then(b => { inst.buf[inst.drums ? f : toMidi(f)] = b; inst.ok++; })
      .catch(() => inst.bad++)
      .finally(() => {
        if (inst.ok + inst.bad === inst.files.length) {
          if (inst.ok) inst.state = 'ready'; else buildSynth(inst);
        }
        if (inst === cur) showStatus();
      }));
}

// ---------- Built-in sounds: physically modelled notes rendered into buffers ----------
// They stand in for the recordings note for note, so the rest of the engine is unchanged.
const SR = ctx.sampleRate;
const toBuffer = data => { const b = ctx.createBuffer(1, data.length, SR); b.getChannelData(0).set(data); return b; };
const normalize = (d, peak = .9) => { let m = 0; for (const x of d) m = Math.max(m, Math.abs(x)); if (m) for (let i = 0; i < d.length; i++) d[i] *= peak / m; return d; };

// Plucked string (Karplus-Strong): a burst of noise circulating in a delay the length of one period
function pluck(m, {dur = 3, bright = .5, ring = .05, pos = .13}) {
  const f = hz(m), N = Math.max(2, Math.round(SR / f)), out = new Float32Array(Math.floor(SR * dur)), buf = new Float32Array(N);
  let lp = 0;
  for (let i = 0; i < N; i++) { lp += bright * (Math.random() * 2 - 1 - lp); buf[i] = lp; }
  const shift = Math.max(1, Math.round(N * pos)), ex = buf.slice();
  for (let i = 0; i < N; i++) buf[i] = ex[i] - ex[(i + shift) % N];     // pick position shapes the tone
  const loss = ring ** (1 / f);                                        // amplitude left after one second = ring
  for (let i = 0, k = 0; i < out.length; i++) {
    const nx = (k + 1) % N;
    out[i] = buf[k];
    buf[k] = loss * .5 * (buf[k] + buf[nx]);
    k = nx;
  }
  return {data: normalize(out), pitch: 69 + 12 * Math.log2(SR / N / 440)};   // true pitch of the integer delay
}

// Piano: stretched (inharmonic) partials, two slightly detuned strings, a felt-hammer thump
function piano(m) {
  const f = hz(m), dur = m < 48 ? 4 : m < 72 ? 3 : 2, out = new Float32Array(Math.floor(SR * dur));
  const B = .00025 * 2 ** ((m - 48) / 18);
  for (let k = 1; k <= 10; k++) {
    const fk = f * k * Math.sqrt(1 + B * k * k);
    if (fk > 6000) break;
    const amp = 1 / k ** 1.25, tau = dur * .5 / (1 + (k - 1) * .3);
    for (const det of m < 76 ? [.9994, 1.0006] : [1]) {   // two strings per note, one in the top octaves
      const w = 2 * Math.PI * fk * det / SR, cw = Math.cos(w), sw = Math.sin(w), dk = Math.exp(-1 / (SR * tau));
      let c = 1, s = 0, e = amp * .5;
      for (let i = 0; i < out.length; i++) { const nc = c * cw - s * sw; s = s * cw + c * sw; c = nc; out[i] += s * e; e *= dk; }
    }
  }
  for (let i = 0, lp = 0; i < SR * .03; i++) { lp += .2 * (Math.random() * 2 - 1 - lp); out[i] += lp * .25 * (1 - i / (SR * .03)); }
  return {data: normalize(out), pitch: m};
}

// Bowed string: a sawtooth-like stack shaped by body resonances, with vibrato after the attack
function bowed(m, cello) {
  const f = hz(m), out = new Float32Array(Math.floor(SR * 2.6));
  const peaks = cello ? [[220, 1, 90], [600, .6, 220], [1600, .35, 600]] : [[290, .8, 90], [500, 1, 160], [2800, .7, 900]];
  const body = x => .25 + peaks.reduce((a, [F, A, W]) => a + A / (1 + ((x - F) / W) ** 2), 0);
  // one period of the tone, computed once, then read at the vibrato-wobbled pitch (cheap)
  const T = 2048, table = new Float32Array(T + 1);
  for (let k = 1; k <= 24 && f * k < 9000; k++) {
    const a = body(f * k) / k;
    for (let j = 0; j <= T; j++) table[j] += a * Math.sin(2 * Math.PI * k * j / T);
  }
  let ph = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SR, vib = 1 + .005 * Math.min(1, Math.max(0, (t - .3) / .4)) * Math.sin(2 * Math.PI * 5.6 * t);
    ph += f * vib / SR * T;
    if (ph >= T) ph -= T;
    const j = ph | 0;
    out[i] = (table[j] + (table[j + 1] - table[j]) * (ph - j)) * Math.min(1, t / .08) + (Math.random() - .5) * .02;
  }
  return {data: normalize(out, .8), pitch: m};
}

// Struck bar (xylophone): tuned partials at 1, 3 and about 6.3 times the note, very short decay
function mallet(m) {
  const f = hz(m), out = new Float32Array(Math.floor(SR * 1.3));
  for (const [r, a, tau] of [[1, 1, .45], [3, .35, .18], [6.27, .12, .08]]) {
    const w = 2 * Math.PI * f * r / SR;
    if (f * r > SR * .45) continue;
    for (let i = 0; i < out.length; i++) out[i] += a * Math.sin(w * i) * Math.exp(-i / (SR * tau));
  }
  for (let i = 0; i < SR * .004; i++) out[i] += (Math.random() * 2 - 1) * .4;
  return {data: normalize(out), pitch: m};
}

// Drums: swept sines for kick and toms, filtered noise for snare and hi-hat
function drumSound(name) {
  const out = new Float32Array(Math.floor(SR * (name === 'hihat' ? .25 : .9)));
  const sweep = (f0, f1, tau, amp) => {
    let ph = 0;
    for (let i = 0; i < out.length; i++) { const t = i / SR; ph += 2 * Math.PI * (f1 + (f0 - f1) * Math.exp(-t / .04)) / SR; out[i] += amp * Math.sin(ph) * Math.exp(-t / tau); }
  };
  const hiss = (tau, amp, hp) => {
    let prev = 0, lp = 0;
    for (let i = 0; i < out.length; i++) { const n = Math.random() * 2 - 1, h = hp ? n - prev : n; prev = n; lp += .5 * (h - lp); out[i] += amp * lp * Math.exp(-i / (SR * tau)); }
  };
  if (name === 'kick') { sweep(160, 48, .32, 1); hiss(.004, .4, false); }
  if (name === 'snare') { sweep(240, 180, .08, .5); hiss(.13, .8, true); }
  if (name === 'hihat') hiss(.035, 1, true);
  if (name.startsWith('tom')) sweep({tom1: 240, tom2: 175, tom3: 120}[name] * 1.4, {tom1: 240, tom2: 175, tom3: 120}[name], .3, 1);
  return {data: normalize(out), pitch: 0};
}

const SYNTH = {
  piano: m => piano(m),
  guitar: m => pluck(m, {bright: .45, ring: .08, pos: .2}),
  acoustic: m => pluck(m, {bright: .75, ring: .05, pos: .12}),
  harp: m => pluck(m, {dur: 4, bright: .3, ring: .12, pos: .5}),
  bass: m => pluck(m, {dur: 2.5, bright: .25, ring: .04, pos: .25}),
  violin: m => bowed(m, false),
  cello: m => bowed(m, true),
  xylophone: m => mallet(m)
};
// Build one note at a time between frames, so the page never freezes
function buildSynth(inst) {
  inst.state = 'building'; inst.synthetic = true; inst.buf = {};
  const list = inst.drums ? inst.files.slice() : [];
  if (!inst.drums) for (let m = inst.range[0] - 2; m <= inst.range[1] + 3; m += 4) list.push(m);
  inst.toBuild = list.length; inst.built = 0;
  const next = () => {
    const t0 = performance.now();
    while (list.length && performance.now() - t0 < 30) {   // a few notes per slice, then let the page breathe
      const item = list.shift();
      const r = inst.drums ? drumSound(item) : SYNTH[inst.id](item);
      inst.buf[inst.drums ? item : r.pitch] = toBuffer(r.data);
      inst.built++;
    }
    if (!list.length) inst.state = 'ready';
    if (inst === cur) showStatus();
    if (list.length) setTimeout(next, 0);
  };
  setTimeout(next, 0);
}
const nearest = (inst, m) => {
  let best = null;
  for (const k in inst.buf) if (best === null || Math.abs(k - m) < Math.abs(best - m)) best = +k;
  return best;
};
const wake = () => { if (ctx.state !== 'running') ctx.resume().then(showStatus); };

// ---------- Sampled voices ----------
const voices = new Map();   // midi -> {src, g, f, rate, inst, held, hold}
const held = new Map();     // midi -> how many sources hold it (mouse, keys, MIDI)
const keyEl = {};
let sustain = false, bend = 0, lastNote = 60;

// One recorded note starting at `when`, into `dest`. Bowed notes loop their steady middle.
function voice(inst, m, vel, when, dest) {
  const s = nearest(inst, m);
  if (s === null) return null;
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  const rate = 2 ** ((m - s) / 12);
  src.buffer = inst.buf[s];
  src.playbackRate.value = rate * (inst.wheel === 'bend' ? 2 ** (bend / 12) : 1);
  f.type = 'lowpass';
  f.frequency.value = 900 + vel * vel * 15000;   // soft touch sounds darker, like a real hammer or pick
  g.gain.setValueAtTime(0, when);
  if (inst.bow) {
    const d = src.buffer.duration;
    src.loop = true; src.loopStart = Math.min(.35, d * .2); src.loopEnd = d * .85;
  } else {
    g.gain.linearRampToValueAtTime(vel ** 1.5, when + .004);
  }
  src.connect(f).connect(g).connect(dest);
  src.start(when);
  return {src, g, f, rate, inst, held: true, hold: .25 + vel * .45};
}

function stopVoice(m, tc) {
  const v = voices.get(m);
  if (!v) return;
  const t = ctx.currentTime;
  v.g.gain.cancelScheduledValues(t);
  v.g.gain.setValueAtTime(v.g.gain.value, t);
  v.g.gain.setTargetAtTime(0, t, tc);
  v.src.stop(t + tc * 8);
  voices.delete(m);
}

// What a released key does on each instrument
function release(m) {
  const v = voices.get(m);
  if (!v || v.inst.bow || sustain) return;       // bowed notes fade in the bow loop
  const r = v.inst.release;
  if (r === 'damper') { if (m < NO_DAMPER) stopVoice(m, .06 + (LAST - m) / 88 * .12); }  // bass strings damp slower
  else if (r) stopVoice(m, r);
}

// ---------- Lighting the drawn instrument ----------
const stageEl = $('stage');
let primary = {};
const lit = new Map();
function light(m, el) {
  keyEl[m]?.classList.add('on');
  const s = el || primary[m];
  if (s) { s.classList.add('on'); lit.set(m, s); }
  if (cur.synth === 'triangle') {
    const t = stageEl.querySelector('.tri');
    if (t) { t.classList.remove('ring'); void t.getBBox(); t.classList.add('ring'); }
  }
}
function unlight(m) {
  keyEl[m]?.classList.remove('on');
  lit.get(m)?.classList.remove('on');
  lit.delete(m);
}

function noteOn(m, vel, el) {
  const inst = cur;
  if (inst.drums || m < inst.range[0] || m > inst.range[1]) return;
  wake();
  held.set(m, (held.get(m) || 0) + 1);
  light(m, el);
  lastNote = m;
  showNow();
  if (inst.synth === 'theremin') { th.notes.add(m); th.freq = hz(m); thereminSet(); return; }
  if (inst.synth === 'triangle') { triangleHit(m, vel, ctx.currentTime, triIn); return; }
  stopVoice(m, .03);                     // re-striking a ringing string
  if (inst.wheel === 'bend') { bend = 0; showExtra(); }   // a fresh pick starts on an unbent string
  const v = voice(inst, m, vel, ctx.currentTime, inst.drive && +$('drive').value > .02 ? drive.input : bus);
  if (!v) return;
  voices.set(m, v);
  v.src.onended = () => { if (voices.get(m) === v) voices.delete(m); };
  if (inst.bow) startBow();
}

function noteOff(m) {
  if (!held.has(m)) return;
  const c = held.get(m) - 1;
  if (c > 0) { held.set(m, c); return; }
  held.delete(m);
  unlight(m);
  showNow();
  if (cur.synth === 'theremin') { th.notes.delete(m); thereminSet(); return; }
  const v = voices.get(m);
  if (v) v.held = false;
  release(m);
}

function setSustain(on) {
  sustain = on;
  $('sustain').setAttribute('aria-pressed', on);
  if (!on) for (const m of [...voices.keys()]) if (!held.has(m)) release(m);
}

const showNow = () => {
  $('now').textContent = [...held.keys()].sort((a, b) => a - b).map(name).join('  ') || ' ';
};
const showExtra = () => {
  const x = $('extra');
  stageEl.style.setProperty('--bend', bend);
  if (cur.wheel === 'bend') x.textContent = bend > .05 ? `Bend +${bend.toFixed(1)} semitones` : '';
  else if (cur.synth === 'theremin') {
    const m = 69 + 12 * Math.log2(th.freq / 440), r = Math.round(m), c = Math.round((m - r) * 100);
    x.textContent = `${Math.round(th.freq)} Hz · ${name(r)} ${c >= 0 ? '+' : ''}${c}¢`;
  } else x.textContent = '';
};

// ---------- Bowing (violin, cello): the wheel feeds energy, the loop turns it into level ----------
let energy = 0, bowing = false, bowY = 0;
function startBow() {
  if (bowing) return;
  bowing = true;
  requestAnimationFrame(bowLoop);
}
function bowLoop() {
  energy *= .9;
  const t = ctx.currentTime;
  let any = false;
  for (const [m, v] of [...voices]) {
    if (!v.inst.bow) continue;
    const level = Math.min(1.1, (v.held || sustain ? v.hold : 0) + energy);
    v.g.gain.setTargetAtTime(level, t, .04);
    v.f.frequency.setTargetAtTime(700 + level * 9000, t, .05);   // more bow speed = brighter tone
    if (!v.held && !sustain && energy < .02) stopVoice(m, .12);
    else any = true;
  }
  bowing = any;
  if (any) requestAnimationFrame(bowLoop);
}

// ---------- Electric triangle (synthesized: inharmonic partials of a steel bar) ----------
function triangleHit(m, vel, when, dest) {
  const f0 = hz(m);
  for (const [r, a, d] of [[1, 1, 3.2], [2.76, .55, 2.4], [5.4, .4, 1.6], [8.93, .28, 1.1], [13.34, .18, .7]]) {
    if (f0 * r > 16000) continue;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = f0 * r;
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(vel * a * .16, when + .002);
    g.gain.setTargetAtTime(0, when + .002, d / 4);
    o.connect(g).connect(dest);
    o.start(when); o.stop(when + d * 2);
  }
}

// ---------- Theremin (synthesized: sine + a little triangle, vibrato, portamento) ----------
function thereminVoice(dest) {
  const o = ctx.createOscillator(), o2 = ctx.createOscillator(), lfo = ctx.createOscillator();
  const lg = ctx.createGain(), g2 = ctx.createGain(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  o.type = 'sine'; o2.type = 'triangle';
  lfo.frequency.value = 5.6;
  lfo.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency);
  g2.gain.value = .18; o2.connect(g2).connect(g); o.connect(g);
  g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 3500;
  g.connect(f).connect(dest);
  [o, o2, lfo].forEach(x => x.start());
  return {
    freq(v, when, tc = .035) { for (const x of [o, o2]) x.frequency.setTargetAtTime(v, when, tc); lg.gain.setTargetAtTime(v * .007, when, .1); },
    level(v, when, tc = .05) { g.gain.setTargetAtTime(v, when, tc); },
    stop(when = ctx.currentTime) { g.gain.setTargetAtTime(0, when, .05); [o, o2, lfo].forEach(x => x.stop(when + .4)); }
  };
}
const th = {v: null, freq: 261.6, lvl: .6, levels: new Set(), notes: new Set(), mouse: null};
function thereminSet() {
  if (!th.v) { th.v = thereminVoice(bus); th.v.freq(th.freq, ctx.currentTime, .001); }
  const t = ctx.currentTime;
  th.v.freq(th.freq, t);
  const on = th.levels.size || th.notes.size || th.mouse !== null;
  const level = th.mouse !== null ? th.mouse : th.levels.size ? Math.max(...th.levels) / 9 : th.lvl;
  th.v.level(on ? level * .7 : 0, t, on ? .05 : .09);
  const hand = stageEl.querySelector('.hand');
  if (hand) {
    hand.setAttribute('cx', 40 + Math.log(th.freq / 65) / Math.log(2100 / 65) * 1120);
    hand.setAttribute('cy', 330 - (on ? level : 0) * 290);
    hand.classList.toggle('on', !!on);
  }
  showExtra();
}
function thereminStop() {
  th.levels.clear(); th.notes.clear(); th.mouse = null;
  if (th.v) th.v.stop();
  th.v = null;
}

// ---------- Drums: recorded shells, synthesized cymbals ----------
let openHat = null;
const padEl = {};
function padSound(id, vel, when, dest) {
  const p = PADS.find(x => x.id === id), g = ctx.createGain();
  g.connect(dest);
  if (id === 'hhc' && openHat) { openHat.gain.setTargetAtTime(0, when, .02); openHat = null; }  // closing the hi-hat chokes it
  if (p.file) {
    const b = DRUMS.buf && DRUMS.buf[p.file];
    if (!b) return;
    const s = ctx.createBufferSource();
    s.buffer = b; g.gain.value = vel ** 1.3 * 1.2;
    s.connect(g); s.start(when);
    return;
  }
  const [hp, dec, lvl] = {crash: [4500, .9, .5], ride: [7000, .55, .3], hho: [8000, .22, .35]}[id];
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
  s.buffer = noise; s.loop = true;
  f.type = 'highpass'; f.frequency.value = hp;
  g.gain.setValueAtTime(vel * lvl, when);
  g.gain.setTargetAtTime(0, when + .01, dec);
  s.connect(f).connect(g); s.start(when); s.stop(when + dec * 7);
  if (id === 'hho') openHat = g;
  if (id === 'ride') {                    // the ride's bell "ping"
    const o = ctx.createOscillator(), og = ctx.createGain();
    o.frequency.value = 4100;
    og.gain.setValueAtTime(vel * .06, when); og.gain.setTargetAtTime(0, when, .35);
    o.connect(og).connect(dest); o.start(when); o.stop(when + 3);
  }
}
function hitPad(p, vel) {
  wake();
  for (const el of [padEl[p.id], stageEl.querySelector(`[data-pad="${p.id}"]`)]) {
    if (!el) continue;
    el.classList.remove('hit'); void el.getBoundingClientRect(); el.classList.add('hit');
    setTimeout(() => el.classList.remove('hit'), 110);
  }
  padSound(p.id, vel, ctx.currentTime, bus);
}

// ---------- Build the keyboard, the drum pads and the menu ----------
const keys = $('keys');
{
  let whites = 0, html = '';
  for (let m = FIRST; m <= LAST; m++) {
    if (isBlack(m)) {
      html += `<div class="b" data-m="${m}" role="button" aria-label="${name(m)}" style="left:calc(var(--w) * ${whites} - var(--w) * .3)"><span class="pc"></span></div>`;
    } else {
      html += `<div class="w" data-m="${m}" role="button" aria-label="${name(m)}"><span class="pc"></span>${m % 12 === 0 ? `<span class="name">${name(m)}</span>` : ''}</div>`;
      whites++;
    }
  }
  keys.innerHTML = html;
  keys.querySelectorAll('[data-m]').forEach(k => { keyEl[+k.dataset.m] = k; });
}
const padsBox = $('pads');
const keyLabel = k => (k === 'Space' ? 'Space' : k.slice(3));
padsBox.innerHTML = PADS.map(p => `<div class="pad${p.cym ? ' cym' : ''}${p.id === 'kick' ? ' kick' : ''}" data-p="${p.id}" role="button" aria-label="${p.label}"><b>${p.label}</b><kbd>${keyLabel(p.key)}</kbd></div>`).join('');
padsBox.querySelectorAll('.pad').forEach(el => { padEl[el.dataset.p] = el; });
$('nav').innerHTML = INST.filter(i => !i.hidden).map(i => `<button data-id="${i.id}">${i.label}</button>`).join('');

// ---------- PC keyboard map (e.code, so it works on any layout) ----------
const LOW = ['KeyZ', 'KeyS', 'KeyX', 'KeyD', 'KeyC', 'KeyV', 'KeyG', 'KeyB', 'KeyH', 'KeyN', 'KeyJ', 'KeyM', 'Comma'];
const HIGH = ['KeyQ', 'Digit2', 'KeyW', 'Digit3', 'KeyE', 'KeyR', 'Digit5', 'KeyT', 'Digit6', 'KeyY', 'Digit7', 'KeyU',
              'KeyI', 'Digit9', 'KeyO', 'Digit0', 'KeyP', 'BracketLeft', 'Equal', 'BracketRight'];
const SHOW = {Comma: ',', BracketLeft: '[', BracketRight: ']', Equal: '='};
const label = c => SHOW[c] || c.replace(/^Key|^Digit/, '');
let octave = 3;
const codeToMidi = c => {
  if (cur.synth === 'theremin' && c.startsWith('Digit')) return null;   // digits are loudness on the theremin
  const lo = LOW.indexOf(c), hi = HIGH.indexOf(c);
  return lo >= 0 ? (octave + 1) * 12 + lo : hi >= 0 ? (octave + 2) * 12 + hi : null;
};
function setOctave(o) {
  octave = Math.max(0, Math.min(6, o));
  keys.querySelectorAll('.pc').forEach(s => { s.textContent = ''; });
  for (const c of [...LOW, ...HIGH]) {
    const m = codeToMidi(c);
    if (keyEl[m]) keyEl[m].querySelector('.pc').textContent = label(c);
  }
  const lo = Math.max(FIRST, (octave + 1) * 12), hi = Math.min(LAST, (octave + 2) * 12 + 19);
  $('octave').textContent = `${name(lo)}–${name(hi)}`;
  if (!$('scroller').hidden) keyEl[Math.min(LAST, (octave + 2) * 12)]?.scrollIntoView({inline: 'center', block: 'nearest', behavior: 'smooth'});
}

// ---------- Switching instruments and views ----------
const down = new Map();      // e.code -> midi it started (survives octave changes)
const pointers = new Map();  // pointerId -> midi under it
let paused = false;          // true while the game owns the keyboard
let kbView = false;
try { kbView = localStorage.getItem('studio-kb') === '1'; } catch {}

function releaseAll() {
  down.clear(); pointers.clear(); held.clear();
  for (const m of [...voices.keys()]) stopVoice(m, .05);
  for (const m of [...lit.keys()]) unlight(m);
  keys.querySelectorAll('.on').forEach(k => k.classList.remove('on'));
  setSustain(false);
  thereminStop();
  bend = 0; energy = 0;
  showNow(); showExtra();
}

// Show the drawn instrument, or the keyboard (piano always uses the keyboard; drums use pads)
function render() {
  const piano = cur.id === 'piano', keyboard = piano || (kbView && !cur.drums);
  $('scroller').hidden = !keyboard;
  padsBox.hidden = !(cur.drums && kbView);
  stageEl.hidden = keyboard || (cur.drums && kbView);
  $('viewbtn').hidden = piano;
  $('viewbtn').textContent = kbView ? 'Show the instrument' : cur.drums ? 'Show pads' : 'Show as keyboard';
  $('viewbtn').setAttribute('aria-pressed', kbView);
  for (const elId of ['octctl', 'keyhint', 'labelsctl']) $(elId).hidden = !keyboard;
  stageEl.innerHTML = piano ? '' : (cur.drums ? Views.drums(PADS) : Views[cur.id](cur)) + (cur.synth === 'theremin' ? '<canvas class="scope" width="260" height="80"></canvas>' : '');
  primary = {};
  stageEl.querySelectorAll('[data-p]').forEach(el => { primary[+el.dataset.m] = el; });
  stageEl.style.setProperty('--bow', bowY + 'px');
  if (cur.synth === 'theremin') { thereminSet(); drawScope(); }
  syncPan();
}

function select(id) {
  releaseAll();
  cur = byId(id) || INST[0];
  try { localStorage.setItem('studio-inst', cur.id); } catch {}
  document.title = cur.title;
  $('title').textContent = cur.title;
  $('hint').textContent = cur.hint;
  $('nav').querySelectorAll('button').forEach(b => b.setAttribute('aria-current', b.dataset.id === cur.id));
  $('sustain').hidden = !!cur.drums || cur.synth === 'theremin';
  $('drivectl').hidden = !cur.drive;
  if (!cur.drums) {
    const [lo, hi] = cur.range;
    for (let m = FIRST; m <= LAST; m++) keyEl[m].classList.toggle('out', m < lo || m > hi);
    octave = Math.max(0, Math.min(6, Math.round(((lo + hi) / 2 - 15) / 12) - 1));
  }
  render();
  showExtra();
  if (!cur.drums) setOctave(octave);
  load(cur);
  showStatus();
}
$('nav').addEventListener('click', e => { const b = e.target.closest('button'); if (b) select(b.dataset.id); });
$('viewbtn').addEventListener('click', () => {
  kbView = !kbView;
  try { localStorage.setItem('studio-kb', kbView ? '1' : '0'); } catch {}
  releaseAll(); render();
  if (!cur.drums) setOctave(octave);
});

// ---------- Oscilloscope on the theremin ----------
function drawScope() {
  const cv = stageEl.querySelector('.scope');
  if (!cv || cur.synth !== 'theremin' || stageEl.hidden) return;
  const g = cv.getContext('2d'), d = new Uint8Array(scope.fftSize);
  scope.getByteTimeDomainData(d);
  g.clearRect(0, 0, cv.width, cv.height);
  g.strokeStyle = '#d8b46c'; g.lineWidth = 2; g.beginPath();
  for (let i = 0; i < d.length; i += 4) {
    const x = i / d.length * cv.width, y = d[i] / 255 * cv.height;
    i ? g.lineTo(x, y) : g.moveTo(x, y);
  }
  g.stroke();
  requestAnimationFrame(drawScope);
}

// ---------- Mouse and touch on the keyboard and the drawn instruments ----------
const velAt = (e, el) => {
  const r = el.getBoundingClientRect();
  return r.height < 40 ? +$('vel').value : .3 + .7 * Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
};
const spotAt = e => document.elementFromPoint(e.clientX, e.clientY)?.closest('#keys [data-m], #stage [data-m]');
const fieldAt = (e, el) => {
  const r = el.getBoundingClientRect();
  th.freq = 65 * (2100 / 65) ** Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
  th.mouse = Math.min(1, Math.max(0, 1 - (e.clientY - r.top) / r.height));
  thereminSet();
};
for (const box of [keys, stageEl, padsBox]) {
  box.addEventListener('pointerdown', e => {
    const pad = e.target.closest('[data-pad], .pad');
    if (pad) { e.preventDefault(); hitPad(PADS.find(p => p.id === (pad.dataset.pad || pad.dataset.p)), velAt(e, pad)); return; }
    const field = e.target.closest('[data-field]');
    if (field) { e.preventDefault(); wake(); box.setPointerCapture(e.pointerId); pointers.set(e.pointerId, 'field'); fieldAt(e, field); return; }
    const k = spotAt(e);
    if (!k) return;
    e.preventDefault();
    box.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, +k.dataset.m);
    noteOn(+k.dataset.m, velAt(e, k), k);
  });
  box.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return;
    const prev = pointers.get(e.pointerId);
    if (prev === 'field') { fieldAt(e, stageEl.querySelector('[data-field]')); return; }
    const k = spotAt(e), m = k ? +k.dataset.m : null;
    if (m === prev) return;                    // dragging across strings or keys plays each one
    if (prev !== null) noteOff(prev);
    pointers.set(e.pointerId, m);
    if (m !== null) noteOn(m, velAt(e, k), k);
  });
  const lift = e => {
    if (!pointers.has(e.pointerId)) return;
    const m = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (m === 'field') { th.mouse = null; thereminSet(); return; }
    if (m !== null) noteOff(m);
  };
  box.addEventListener('pointerup', lift);
  box.addEventListener('pointercancel', lift);
}

// ---------- Computer keyboard ----------
addEventListener('keydown', e => {
  if (paused || e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.('select')) return;
  if (cur.drums) {
    const p = PADS.find(x => x.key === e.code);
    if (p) { e.preventDefault(); if (!e.repeat) hitPad(p, +$('vel').value); }
    return;
  }
  if (e.code === 'Space') { e.preventDefault(); if (!e.repeat && cur.synth !== 'theremin') setSustain(true); return; }
  if (e.target.matches?.('input[type=range]') && e.code.startsWith('Arrow')) return;
  if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') { e.preventDefault(); setOctave(octave + (e.code === 'ArrowRight' ? 1 : -1)); return; }
  if (cur.synth === 'theremin' && /^Digit\d$/.test(e.code)) {
    e.preventDefault();
    const n = +e.code[5];
    if (!e.repeat && n) { th.levels.add(n); th.lvl = n / 9; wake(); thereminSet(); }
    return;
  }
  const m = codeToMidi(e.code);
  if (m === null || e.repeat || down.has(e.code)) return;
  e.preventDefault();
  down.set(e.code, m);
  noteOn(m, +$('vel').value);
});
addEventListener('keyup', e => {
  if (paused || cur.drums) return;
  if (e.code === 'Space') { setSustain(false); return; }
  if (cur.synth === 'theremin' && /^Digit\d$/.test(e.code)) { th.levels.delete(+e.code[5]); thereminSet(); return; }
  if (down.has(e.code)) { noteOff(down.get(e.code)); down.delete(e.code); }
});
addEventListener('blur', () => { if (!paused) releaseAll(); });   // never leave notes stuck

// ---------- Mouse wheel ----------
addEventListener('wheel', e => {
  if (paused || !cur.wheel || !$('game').hidden) return;   // the game's lists scroll normally
  e.preventDefault();
  const dy = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1);   // lines/pages -> pixels
  const t = ctx.currentTime;
  if (cur.wheel === 'bend') {
    bend = Math.max(0, Math.min(2, bend - dy / 150));
    for (const v of voices.values()) v.src.playbackRate.setTargetAtTime(v.rate * 2 ** (bend / 12), t, .02);
    showExtra();
  } else if (cur.wheel === 'bow') {
    energy = Math.min(1, energy + Math.abs(dy) / 400);
    bowY = Math.max(-110, Math.min(110, bowY + dy * .4));
    stageEl.style.setProperty('--bow', bowY + 'px');
    if (![...voices.values()].some(v => v.inst.bow)) {     // scrolling alone bows the last note
      const m = Math.max(cur.range[0], Math.min(cur.range[1], lastNote));
      noteOn(m, .5);
      noteOff(m);
    }
    startBow();
  } else if (cur.wheel === 'pitch') {
    th.freq = Math.max(65, Math.min(2100, th.freq * 2 ** (-dy / 700)));
    wake();
    thereminSet();
  }
}, {passive: false});

// ---------- MIDI keyboard ----------
const onMidi = ({data: [s, n, v]}) => {
  if (paused) return;
  const c = s & 0xf0;
  if (cur.drums) {
    const p = PADS.find(x => x.gm.includes(n));
    if (c === 0x90 && v && p) hitPad(p, v / 127);
    return;
  }
  if (c === 0x90 && v) noteOn(n, v / 127);
  else if (c === 0x80 || c === 0x90) noteOff(n);
  else if (c === 0xb0 && n === 64) setSustain(v >= 64);
};
// inside a sandboxed frame MIDI may be refused outright, so a throw is as normal as a rejection
try { navigator.requestMIDIAccess?.().then(a => {
  const hook = () => {
    for (const i of a.inputs.values()) i.onmidimessage = onMidi;
    $('midi').textContent = a.inputs.size ? 'MIDI keyboard connected' : '';
  };
  hook();
  a.onstatechange = hook;
}, () => {}); } catch {}

// ---------- Controls ----------
$('sustain').addEventListener('click', () => { wake(); setSustain(!sustain); });
$('down').addEventListener('click', () => setOctave(octave - 1));
$('up').addEventListener('click', () => setOctave(octave + 1));
$('vol').addEventListener('input', e => { master.gain.value = +e.target.value; });
$('room').addEventListener('input', e => { wet.gain.value = +e.target.value; });
$('drive').addEventListener('input', e => drive.set(+e.target.value));
$('labels').addEventListener('change', e => keys.classList.toggle('nolabels', !e.target.checked));

// The keyboard can't be swiped (that would play notes), so narrow screens get a scroll slider
const scroller = $('scroller'), pan = $('pan');
function syncPan() {
  const max = scroller.scrollWidth - scroller.clientWidth;
  pan.hidden = scroller.hidden || max <= 0;
  pan.max = max;
  pan.value = scroller.scrollLeft;
}
pan.addEventListener('input', () => { scroller.scrollLeft = +pan.value; });
scroller.addEventListener('scroll', syncPan);
const ro = new ResizeObserver(syncPan);
ro.observe(scroller);

// ---------- API for the rock game: play the band at exact audio times ----------
// A note at `when` lasting `dur` seconds, on any instrument, into `dest`
function schedNote(inst, m, vel, when, dur, dest) {
  if (inst.synth === 'triangle') { triangleHit(m, vel, when, dest); return; }
  const v = voice(inst, m, vel, when, dest);
  if (!v) return;
  if (inst.bow) { v.g.gain.setTargetAtTime(.25 + vel * .55, when, .05); v.f.frequency.value = 1500 + vel * 6000; }
  const rel = inst.release === null ? .45 : inst.release === 'damper' ? .12 : inst.bow ? .12 : inst.release || .1;
  const end = when + Math.max(dur, .05);
  v.g.gain.setTargetAtTime(0, end, rel);
  v.src.stop(end + rel * 8);
}
// Map a performance.now() time to the audio clock as heard (accounts for output latency)
function ctxNow(perf = performance.now()) {
  const ts = ctx.getOutputTimestamp ? ctx.getOutputTimestamp() : null;
  if (ts && ts.performanceTime > 0) return ts.contextTime + (perf - ts.performanceTime) / 1000;
  return ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0) + (perf - performance.now()) / 1000;
}
// The dull "clunk" of a missed note
function clunk(dest = bus) {
  const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; f.type = 'lowpass'; f.frequency.value = 380;
  g.gain.setValueAtTime(.5, t); g.gain.setTargetAtTime(0, t, .04);
  s.connect(f).connect(g).connect(dest); s.start(t); s.stop(t + .3);
}
// A stick click for the count-in
function click(when, accent, dest = bus) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.value = accent ? 1900 : 1400;
  g.gain.setValueAtTime(accent ? .35 : .22, when); g.gain.setTargetAtTime(0, when, .015);
  o.connect(g).connect(dest); o.start(when); o.stop(when + .1);
}

window.Studio = {
  ctx, out: bus, master, INST, byId, load, isLoaded, toMidi, name,
  get inst() { return cur; },
  select, resume: wake,
  pause(on) { paused = on; releaseAll(); },
  note: schedNote, pad: padSound, tri: makeTri, drive: makeDrive, theremin: thereminVoice,
  ctxNow, clunk, click,
  // loudness of what is playing right now, 0..~0.5 (RMS of the output), for visuals that move with the music
  level() {
    const d = new Uint8Array(512);
    scope.getByteTimeDomainData(d);
    let s = 0;
    for (const v of d) s += ((v - 128) / 128) ** 2;
    return Math.sqrt(s / d.length);
  }
};

let saved = 'piano';
try { saved = localStorage.getItem('studio-inst') || 'piano'; } catch {}
select(saved);
}
