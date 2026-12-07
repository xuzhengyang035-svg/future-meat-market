// Sound: footsteps by floor, rain heard differently in each room, room hum, doors and the things you handle.
// Recordings are CC0 clips from freesound.org (see assets/sfx/CREDITS.txt), trimmed to a few seconds each.
// Small machine sounds (fridge hum, tube buzz, terminal ticks, ear-tag clack) are synthesised here.
// Nothing plays until the visitor has clicked or pressed a key (browsers require a gesture); the speaker button mutes.

const BASE = new URL('./assets/sfx/', import.meta.url).href;
const FILES = ['steps', 'door_shop', 'door_metal', 'fridge_open', 'fridge_close', 'pack', 'page', 'rain_out', 'rain_window', 'rain_roof'];
// steps.mp3 holds one footstep every 0.6 s; these are the slots for each floor
const SLOT = 0.6, STEPS = { tile: [0, 1, 2, 3, 4, 5, 6, 7], concrete: [8, 9, 10], street: [11, 12, 13, 14, 15, 16, 17, 18], splash: [19, 20, 21, 22, 23, 24] };

// How each place sounds. rain: outdoor bed (lp = how muffled it is), window = rain on glass, roof = rain on a tin roof.
// verb: reverb length (s) and how much of it; hum: the machines you hear in the background.
const ROOMS = {
  // levels measured against the footstep clips: the rain always sits a little under your own steps
  street:    { verb: [0.6, 0.06], rain: { out: [0.55, 18000], window: 0, roof: 0 }, hum: {} },
  // indoors the rain is mostly overhead: the roof layer, darker the more floors/ceiling there are above you
  room:      { verb: [1.1, 0.16], rain: { out: [0.2, 1050], window: [0.15, 2500], roof: [0.45, 1850] }, hum: { fridge: 0.9 } },
  office:    { verb: [0.45, 0.10], rain: { out: [0.16, 850], window: [0.14, 2100], roof: [0.45, 1650] }, hum: { tube: 0.8 } },
  warehouse: { verb: [2.4, 0.30], rain: { out: [0.12, 800], window: 0, roof: [0.5, 3700] }, hum: { plant: 1 } },
  lab:       { verb: [1.5, 0.20], rain: { out: [0.14, 700], window: 0, roof: [0.36, 1450] }, hum: { lab: 1 } },
};

let ctx = null, doorWait = null, shown = false, master, dry, verbIn, verbs = [], verbOn = 0, buf = {}, loaded = null, room = null, muted = false, lastStep = {};
const rain = {}, hums = {};
try { muted = localStorage.getItem('pork-muted') === '1'; } catch (e) { /* private window */ }

function impulse(sec) {                       // a plain decaying noise tail is enough for a room
  const n = Math.max(1, Math.floor(ctx.sampleRate * sec)), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); }
  return b;
}
function noiseBuffer(sec = 4) {
  const n = ctx.sampleRate * sec, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < n; i++) { last = last * 0.97 + (Math.random() * 2 - 1) * 0.03; d[i] = last * 6; }   // soft brown-ish noise
  return b;
}

function start() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC();
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3;
  master = ctx.createGain(); master.gain.value = muted ? 0 : 0.9;
  master.connect(comp).connect(ctx.destination);
  dry = ctx.createGain(); dry.connect(master);
  verbIn = ctx.createGain();
  for (let i = 0; i < 2; i++) {                // two reverbs, crossfaded when you change rooms
    const cv = ctx.createConvolver(), g = ctx.createGain(); g.gain.value = 0;
    verbIn.connect(cv).connect(g).connect(master); verbs.push({ cv, g });
  }
  const noise = noiseBuffer();
  // background machines, all quiet: each is a hum (mains harmonics) plus a little filtered noise
  const machine = (name, partials, noiseLp, noiseGain) => {
    const out = ctx.createGain(); out.gain.value = 0; out.connect(dry); out.connect(verbIn);
    for (const [f, a] of partials) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; g.gain.value = a; o.connect(g).connect(out); o.start(); }
    const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.playbackRate.value = 0.7 + Math.random() * 0.6;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = noiseLp; const g = ctx.createGain(); g.gain.value = noiseGain;
    s.connect(lp).connect(g).connect(out); s.start();
    hums[name] = out;
  };
  machine('fridge', [[50, 0.010], [100, 0.006], [150, 0.002]], 300, 0.010);          // the meat fridges' compressors
  machine('tube', [[100, 0.004], [200, 0.003], [300, 0.0025], [400, 0.0012]], 4000, 0.0015);   // fluorescent tubes buzzing
  machine('plant', [[50, 0.012], [75, 0.004]], 160, 0.030);                          // cold-store refrigeration plant
  machine('lab', [[60, 0.006], [120, 0.004]], 900, 0.012);                            // incubators and air handling
  if (room) loadAll();                             // otherwise wait until a place is on screen: the scene's textures load first
}
function loadAll() {
  if (loaded || !ctx) return;
  loaded = Promise.all(FILES.map(async (f) => {
    try { const r = await fetch(BASE + f + '.mp3'); buf[f] = await ctx.decodeAudioData(await r.arrayBuffer()); } catch (e) { /* a missing clip just stays silent */ }
  })).then(() => {
    for (const [k, f] of [['out', 'rain_out'], ['window', 'rain_window'], ['roof', 'rain_roof']]) {
      if (!buf[f]) continue;
      const s = ctx.createBufferSource(); s.buffer = buf[f]; s.loop = true;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 18000;
      const g = ctx.createGain(); g.gain.value = 0;
      s.connect(lp).connect(g).connect(dry);
      if (k === 'roof') { const v = ctx.createGain(); v.gain.value = 0.6; g.connect(v).connect(verbIn); }   // rain overhead fills the room
      s.start(0, Math.random() * buf[f].duration);
      rain[k] = { lp, g };
    }
    const r = room; room = null; if (r) setRoom(r);       // silent until the first frame of a place says where we are
    if (shown) uncovered();                               // the cover lifted before the clips arrived
  });
}

export function setRoom(name) {
  if (!ROOMS[name]) return;
  if (name === room) return;
  room = name;
  if (!ctx) return;
  if (drape && name !== 'lab') { for (const g of [drape.clothG, drape.rodG, drape.wob]) g.gain.setTargetAtTime(0, ctx.currentTime, 0.05); drape.last = null; }
  loadAll();
  const R = ROOMS[name], t = ctx.currentTime, T = 0.6;
  // reverb: load the new tail into the idle convolver and crossfade
  const next = verbs[1 - verbOn], cur = verbs[verbOn];
  next.cv.buffer = impulse(R.verb[0]);
  next.g.gain.setTargetAtTime(R.verb[1], t, T / 3); cur.g.gain.setTargetAtTime(0, t, T / 3); verbOn = 1 - verbOn;
  for (const k of ['out', 'window', 'roof']) {
    if (!rain[k]) continue;
    const v = R.rain[k], [gain, lp] = Array.isArray(v) ? v : [v, 18000];
    rain[k].g.gain.setTargetAtTime(gain, t, T); rain[k].lp.frequency.setTargetAtTime(lp, t, T / 2);
  }
  for (const [k, g] of Object.entries(hums)) g.gain.setTargetAtTime(R.hum[k] || 0, t, T);
}

function play(name, { gain = 1, rate = 1, at = 0, dur, delay = 0, send = 1 } = {}) {
  if (!ctx || muted || !buf[name]) return;
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = buf[name]; s.playbackRate.value = rate; g.gain.value = gain;
  s.connect(g); g.connect(dry);
  if (send) { const v = ctx.createGain(); v.gain.value = send; g.connect(v).connect(verbIn); }
  s.start(ctx.currentTime + delay, at, dur);
}

// one footstep. surface: tile | concrete | street; speed in m/s (shift-walking is louder)
export function footstep(surface = 'tile', speed = 2) {
  const list = STEPS[surface] || STEPS.tile;
  let i; do i = list[Math.floor(Math.random() * list.length)]; while (list.length > 1 && i === lastStep[surface]);
  lastStep[surface] = i;
  const loud = Math.min(1.25, 0.55 + speed * 0.2) * (surface === 'concrete' ? 1.1 : surface === 'street' ? 0.9 : 0.75);
  play('steps', { at: i * SLOT, dur: SLOT - 0.02, gain: loud, rate: 0.93 + Math.random() * 0.14 });
  if (surface === 'street' && Math.random() < 0.3) {   // wet pavement: now and then a foot lands in water
    const j = STEPS.splash[Math.floor(Math.random() * STEPS.splash.length)];
    play('steps', { at: j * SLOT, dur: SLOT - 0.02, gain: loud * 0.35, rate: 0.95 + Math.random() * 0.1, delay: 0.01 });
  }
}

// later = the page is about to reload into the next place: the door is heard on arrival instead (a reload would cut it off)
// Either way the door waits for the loading screen / black transition to lift, so you hear it as you step in.
export function door(kind = 'metal', later = false) {
  if (later) { try { sessionStorage.setItem('pork-door', kind); } catch (e) { /* ignore */ } return; }
  doorWait = kind; shown = false;
}
// main.js calls this when nothing covers the scene any more
export function uncovered() {
  shown = true;
  if (!doorWait) { try { doorWait = sessionStorage.getItem('pork-door'); sessionStorage.removeItem('pork-door'); } catch (e) { /* ignore */ } }
  if (!doorWait || !buf.door_shop) return;               // clips still loading: loadAll() calls back here
  const kind = doorWait; doorWait = null;
  play(kind === 'shop' ? 'door_shop' : 'door_metal', { gain: kind === 'shop' ? 0.8 : 0.7, rate: kind === 'office' ? 1.12 : 1 });
}
export const fridgeOpen = () => play('fridge_open', { gain: 0.8 });
export const fridgeClose = () => play('fridge_close', { gain: 0.8 });
export const pack = () => play('pack', { gain: 0.9, rate: 0.95 + Math.random() * 0.1 });
export const page = () => play('page', { gain: 1, rate: 0.92 + Math.random() * 0.16 });

// --- the lab's big curtain, heard from its own motion: main.js passes how open it is every frame, so the sound starts
// the moment the cloth visibly starts moving, swells as it speeds up and dies as it eases to a stop.
// Three layers: heavy cloth brushing (dark noise, brighter the faster), steel rings sliding on the steel rod (a thin
// high scrape) and each ring knocking the next as they bunch (one tiny metallic tick per ring that goes by).
let drape = null;
const RINGS = 66, TOP_SPEED = 0.37;                    // rings on both halves; fastest the tween moves (open per second)
function curtainNodes() {
  const white = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), d = white.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const loop = (b, rate = 1) => { const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = rate; s.start(0, Math.random() * 2); return s; };
  // cloth: brown noise, band-passed low; a slow wobble on its level = folds catching and letting go
  const cloth = ctx.createBiquadFilter(); cloth.type = 'bandpass'; cloth.frequency.value = 420; cloth.Q.value = 0.55;
  const clothG = ctx.createGain(); clothG.gain.value = 0;
  loop(noiseBuffer(3)).connect(cloth).connect(clothG);
  const wob = ctx.createGain(); wob.gain.value = 0; loop(noiseBuffer(3), 0.035).connect(wob).connect(clothG.gain);
  // rod: rings dragging along it, a narrow metallic hiss
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2200;
  const ring = ctx.createBiquadFilter(); ring.type = 'peaking'; ring.frequency.value = 3900; ring.Q.value = 6; ring.gain.value = 9;
  const rodG = ctx.createGain(); rodG.gain.value = 0;
  loop(white).connect(hp).connect(ring).connect(rodG);
  const out = ctx.createGain(); out.gain.value = 1;
  clothG.connect(out); rodG.connect(out); out.connect(dry);
  const v = ctx.createGain(); v.gain.value = 0.5; out.connect(v).connect(verbIn);
  return { white, cloth, clothG, wob, rodG, out, last: null, moving: 0, ticks: 0 };
}
function ringTick(at, loud) {                          // one steel ring knocking another: a few ms of noise through a sharp resonance
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = drape.white; f.type = 'bandpass'; f.frequency.value = 2600 + Math.random() * 2600; f.Q.value = 14 + Math.random() * 10;
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(loud, at + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.05 + Math.random() * 0.04);
  s.connect(f).connect(g).connect(drape.out); s.start(at, Math.random() * 2.5, 0.12);
}
export function curtainMove(open, dt) {
  if (!ctx || !loaded || muted || room !== 'lab') return;
  drape ??= curtainNodes();
  const t = ctx.currentTime;
  if (drape.last === null || dt <= 0) { drape.last = open; return; }
  const v = Math.min(1, Math.abs(open - drape.last) / dt / TOP_SPEED), was = drape.moving;
  const k = 0.035;
  drape.clothG.gain.setTargetAtTime(0.5 * Math.pow(v, 0.8), t, k);
  drape.wob.gain.setTargetAtTime(0.35 * v, t, k);
  drape.cloth.frequency.setTargetAtTime(320 + 520 * v, t, k);
  drape.rodG.gain.setTargetAtTime(0.018 * Math.pow(v, 1.3), t, k);
  // a tick for every ring that slides past (the count follows how far the cloth has actually moved)
  drape.ticks += Math.abs(open - drape.last) * RINGS;
  let n = 0;
  while (drape.ticks >= 1 && n < 6) { drape.ticks -= 1; n++; ringTick(t + Math.random() * dt, (0.025 + Math.random() * 0.035) * (0.4 + 0.6 * v)); }
  drape.moving = v > 0.02 ? 1 : 0;
  // it came to rest against the end: the gathered rings knock together once more
  if (was && !drape.moving && (open > 0.98 || open < 0.02)) for (let i = 0; i < 4; i++) ringTick(t + 0.02 + i * (0.025 + Math.random() * 0.03), 0.05 - i * 0.01);
  drape.last = open;
}

// --- synthesised small sounds
function blip(freq, len, { type = 'sine', gain = 0.12, to, q } = {}) {
  if (!ctx || muted) return;
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  let n = o; if (q) { const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; o.connect(f); n = f; }
  n.connect(g).connect(dry); o.start(t); o.stop(t + len + 0.02);
}
function swish(len = 0.35, from = 600, to = 2400, gain = 0.25) {
  if (!ctx || muted) return;
  const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuffer(1); f.type = 'bandpass'; f.Q.value = 1.2;
  f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + len * 0.4); g.gain.linearRampToValueAtTime(0, t + len);
  s.connect(f).connect(g).connect(dry); s.start(t); s.stop(t + len + 0.05);
}
export const tick = () => blip(2400, 0.035, { type: 'square', gain: 0.025, q: 8 });             // terminal: pointer moves onto an option
export const confirm = () => { blip(880, 0.09, { gain: 0.06 }); setTimeout(() => blip(1320, 0.12, { gain: 0.05 }), 70); };
export const tag = () => { blip(1900, 0.05, { type: 'triangle', gain: 0.07 }); setTimeout(() => blip(1500, 0.06, { type: 'triangle', gain: 0.05 }), 55); };   // plastic ear tag clacks
export const lift = () => swish(0.32, 500, 1800, 0.18);     // picking a paper or pad up
export const lower = () => swish(0.28, 1600, 500, 0.12);

window.__sfx = { get ctx() { return ctx; }, get room() { return room; }, get curtain() { return drape; }, get loaded() { return Object.keys(buf); } };   // for debugging

// ------------------------------------------------------------------ the speaker button
export function initSound() {
  const btn = document.createElement('button');
  btn.className = 'soundbtn'; btn.type = 'button';
  const draw = () => {
    btn.setAttribute('aria-label', muted ? 'Sound off' : 'Sound on'); btn.title = muted ? 'Sound off' : 'Sound on';
    btn.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z"/>${muted ? '<path d="M17 9l5 6M22 9l-5 6"/>' : '<path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>'}</svg>`;
  };
  draw();
  btn.addEventListener('click', (e) => {
    e.stopPropagation(); muted = !muted; draw();
    try { localStorage.setItem('pork-muted', muted ? '1' : '0'); } catch (err) { /* ignore */ }
    start(); if (master) master.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime, 0.08);
  });
  document.body.appendChild(btn);
  if (!muted) start();                            // coming from another place on this site, Chrome lets sound start without a new click
  const wake = () => start();
  addEventListener('pointerdown', wake, { capture: true });
  addEventListener('keydown', wake, { capture: true });
}
