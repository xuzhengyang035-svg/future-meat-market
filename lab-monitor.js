// 参观廊左墙的大监视器：车间的“活体数据墙”，自己一直在动。
//   中间：一束肌纤维的点云在慢慢转，扫描线上下扫过，扫到的点亮一下；几根引线跟着点云上的部位走。
//   左边：关键数字（今天的产量一直往上跳）、每小时产量柱状图；右边：批次记录一行行往上滚，你的批次那行高亮；
//   底部：溶氧 / pH 的波形一直往左走。静态的框、字、网格只画一次；会动的部分每秒重画 12 次，画面 1280 × 720。
import * as THREE from 'three';
import { curve } from './growth.js';

const W = 1280, H = 720, FPS = 12;
const MONO = '"IBM Plex Mono", Consolas, monospace';
const SANS = '"Inter", "Helvetica Neue", Arial, sans-serif';
const G = '#b8ff6a', G2 = 'rgba(184,255,106,', INK = '#e6ece6', DIM = '#7d8c80', BG = '#050707';

let sd = 11;
const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;

// a bundle of muscle fibres: a dozen long tubes, each a ring of points, with a few fat cells hanging off the side
const CLOUD = (() => {
  sd = 11;
  const p = [];
  for (let f = 0; f < 16; f++) {
    const a0 = R() * Math.PI * 2, rr = Math.sqrt(R()) * 0.42, cy = Math.cos(a0) * rr, cz = Math.sin(a0) * rr, rad = 0.07 + R() * 0.05, tw = (R() - 0.5) * 0.8;
    for (let i = 0; i < 170; i++) {
      const x = -1 + (i / 169) * 2, a = R() * Math.PI * 2, bulge = 1 + 0.25 * Math.sin(x * 3 + f);
      const y = cy + Math.sin(x * 1.3 + tw) * 0.08 + Math.cos(a) * rad * bulge, z = cz + Math.sin(a) * rad * bulge;
      p.push({ x: x * (0.95 + R() * 0.05), y, z, k: 0 });
    }
  }
  for (let c = 0; c < 7; c++) {                                                    // adipocytes: round blobs
    const cx = -0.7 + R() * 1.4, cy = (R() < 0.5 ? -1 : 1) * (0.42 + R() * 0.12), cz = (R() - 0.5) * 0.4, r = 0.09 + R() * 0.06;
    for (let i = 0; i < 110; i++) { const u = R() * 2 - 1, a = R() * Math.PI * 2, s = Math.sqrt(1 - u * u); p.push({ x: cx + s * Math.cos(a) * r, y: cy + u * r, z: cz + s * Math.sin(a) * r, k: 1 }); }
  }
  return p;
})();
// parts the leaders point at (indices into CLOUD)
const TAGS = [[80, 'MYOTUBE', -1], [16 * 170 + 30, 'ADIPOCYTE', 1], [5 * 170 + 140, 'MYOBLAST', 1], [9 * 170 + 10, 'SCAFFOLD', -1]];

const LINES = ['G-0221', 'B-0417', 'P-0932', 'F-1180'];
const logRow = () => ({ no: 'FM-' + Math.floor(1000 + R() * 9000), cell: LINES[Math.floor(R() * 4)], day: 1 + Math.floor(R() * 27), via: (96.2 + R() * 2.6).toFixed(1), st: R() < 0.12 ? 'HARVEST' : R() < 0.2 ? 'SEED' : 'GROW' });

// chamfered frame with an inverted tab, like the visitor HUD
function frame(g, x, y, w, h, title, sub) {
  const c = 14;
  g.strokeStyle = G2 + '.35)'; g.lineWidth = 1.2;
  g.beginPath(); g.moveTo(x, y); g.lineTo(x + w - c, y); g.lineTo(x + w, y + c); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.closePath(); g.stroke();
  g.fillStyle = G; g.fillRect(x - 1, y + h - 8, 2, 9); g.fillRect(x - 1, y + h - 1, 9, 2);
  if (title) {
    g.font = `500 13px ${MONO}`; const tw = g.measureText(title).width + 18;
    g.fillStyle = G; g.fillRect(x, y, tw, 20);
    g.fillStyle = '#061006'; g.textAlign = 'left'; g.fillText(title, x + 9, y + 14.5);
    if (sub) { g.fillStyle = DIM; g.font = `400 11px ${MONO}`; g.textAlign = 'right'; g.fillText(sub, x + w - 20, y + 14); g.textAlign = 'left'; }
  }
}

function drawStatic(g) {
  g.fillStyle = BG; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(255,255,255,.03)'; g.lineWidth = 1;
  for (let x = 0.5; x < W; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  for (let y = 0.5; y < H; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  // top bar
  g.font = `600 15px ${SANS}`; g.fillStyle = INK; g.fillText('FUTURE MEAT', 34, 40);
  g.font = `400 12px ${MONO}`; g.fillStyle = DIM; g.fillText('CULTIVATION MONITOR  ·  HALL 02  ·  SHIFT C', 150, 40);
  g.strokeStyle = G2 + '.3)'; g.beginPath(); g.moveTo(34, 56.5); g.lineTo(W - 34, 56.5); g.stroke();
  // pill in the middle, like a title chip
  g.strokeStyle = INK; g.lineWidth = 1; g.strokeRect(W / 2 - 74, 27, 148, 20);
  g.fillStyle = INK; g.font = `500 11px ${MONO}`; g.textAlign = 'center'; g.fillText('[ SPECIMEN · LIVE ]', W / 2, 41); g.textAlign = 'left';
  frame(g, 34, 78, 300, 330, 'OUTPUT', 'TODAY');
  frame(g, 34, 426, 300, 254, 'PER HOUR', 'KG');
  frame(g, 360, 78, 560, 470, 'SPECIMEN', 'B-0417 · BR-02');
  frame(g, 360, 566, 560, 114, 'DO₂ / pH', 'PROBE 2');
  frame(g, 946, 78, 300, 602, 'BATCH LOG', 'LIVE');
  // tiny barcode + footnote
  for (let i = 0, x = 958; i < 46; i++) { const w = 1 + ((i * 7) % 3); if (i % 2 === 0) { g.fillStyle = INK; g.fillRect(x, 646, w, 18); } x += w + 1; }
  g.font = `400 10px ${MONO}`; g.fillStyle = DIM; g.fillText('* DONOR DATA OUTSIDE', 1080, 654); g.fillText('  SCOPE OF THIS SYSTEM', 1080, 668);
  g.fillStyle = INK; g.font = `400 11px ${MONO}`;
  [['ACTIVE BATCHES', 108], ['MEAN DOUBLING', 214], ['ANIMALS SLAUGHTERED', 318]].forEach(([l, y]) => { g.fillStyle = DIM; g.fillText(l, 52, y + 18); });
}

const BUCKETS = Array.from({ length: 9 }, () => []);
const BUCKET_INK = [...[0.5, 0.65, 0.8, 0.95].map((a) => `rgba(184,255,106,${a})`), ...[0.5, 0.65, 0.8, 0.95].map((a) => `rgba(255,226,190,${a})`), '#ffffff'];
export function createMonitor() {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const base = document.createElement('canvas'); base.width = W; base.height = H;
  drawStatic(base.getContext('2d'));
  g.drawImage(base, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;                 // re-uploaded 12× a second: no mip chain to rebuild each time
  tex.anisotropy = 4;

  sd = 41;
  const log = Array.from({ length: 22 }, logRow);
  let logOff = 0, last = -1, wave = [], waveT = 0, seen = 0;
  const hours = Array.from({ length: 12 }, (_, i) => 40 + 30 * Math.sin(i * 0.9) + R() * 20);

  function draw(t, b, r) {
    g.drawImage(base, 0, 0);
    // clock + blinking dot
    g.textAlign = 'right'; g.font = `500 13px ${MONO}`; g.fillStyle = G;
    g.fillText(`${Math.floor(t * 2) % 2 ? '●' : '○'} LIVE  ${new Date().toLocaleTimeString('en-GB', { hour12: false })}`, W - 34, 40);
    g.textAlign = 'left';

    // --- left: numbers
    g.font = `300 44px ${MONO}`; g.fillStyle = '#f4f7f4';
    g.fillText((3412 + Math.floor(t / 7) % 9).toLocaleString('en-GB'), 50, 168);
    g.fillText('21.8 h', 50, 274);
    g.fillText('0', 50, 378);
    g.font = `300 22px ${MONO}`; g.fillStyle = G;
    const kg = 1284.6 + t * 0.042;
    g.fillText(kg.toFixed(2) + ' kg', 186, 168 - 22); g.font = `400 10px ${MONO}`; g.fillStyle = DIM; g.fillText('TODAY', 186, 168);
    // per-hour bars: the newest one grows during the hour
    const bw = 18, bx = 54;
    for (let i = 0; i < 12; i++) {
      const v = i === 11 ? hours[i] * ((t % 40) / 40) : hours[i], h = v * 1.9;
      g.fillStyle = i === 11 ? G : 'rgba(230,236,230,.55)';
      for (let y = 0; y < h; y += 6) g.fillRect(bx + i * 22, 640 - y - 4, bw, 4);   // stacked blocks, not a flat bar
    }
    g.fillStyle = DIM; g.font = `400 10px ${MONO}`; g.fillText('-11H', bx, 662); g.textAlign = 'right'; g.fillText('NOW', bx + 11 * 22 + bw, 662); g.textAlign = 'left';

    // --- centre: the rotating fibre bundle
    const cx = 640, cy = 316, S = 230, ay = t * 0.22, ax = 0.35 + Math.sin(t * 0.13) * 0.12;
    const ca = Math.cos(ay), sa = Math.sin(ay), cb = Math.cos(ax), sb = Math.sin(ax);
    const scanY = cy + Math.sin(t * 0.7) * 150;
    const shown = Math.floor(CLOUD.length * (0.35 + 0.65 * Math.min(1, r.f + 0.2)));
    const proj = (q) => {
      const x1 = q.x * ca - q.z * sa, z1 = q.x * sa + q.z * ca;
      const y1 = q.y * cb - z1 * sb, z2 = q.y * sb + z1 * cb;
      const k = 2.6 / (2.6 + z2);
      return [cx + x1 * S * k, cy + y1 * S * k, z2];
    };
    // points are sorted into a few colour / depth buckets and each bucket filled as one path:
    // a fillStyle per point (3,500 colour strings to parse, 12 times a second) was most of the monitor's cost
    for (const p of BUCKETS) p.length = 0;
    for (let i = 0; i < shown; i++) {
      const q = CLOUD[i], [x, y, z] = proj(q);
      const near = Math.max(0, 1 - Math.abs(y - scanY) / 14);
      const s = q.k ? 2.6 : 2.2 + near * 1.6;
      const k = near > 0.2 ? 8 : (q.k ? 4 : 0) + Math.max(0, Math.min(3, Math.floor((1 - (z + 1) / 2 + near) * 4)));
      BUCKETS[k].push(x - s / 2, y - s / 2, s);
    }
    BUCKETS.forEach((p, k) => {
      if (!p.length) return;
      g.fillStyle = BUCKET_INK[k]; g.beginPath();
      for (let j = 0; j < p.length; j += 3) g.rect(p[j], p[j + 1], p[j + 2], p[j + 2]);
      g.fill();
    });
    // scan line + its readout
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.setLineDash([3, 4]); g.beginPath(); g.moveTo(376, scanY + 0.5); g.lineTo(904, scanY + 0.5); g.stroke(); g.setLineDash([]);
    g.fillStyle = INK; g.font = `400 10px ${MONO}`; g.textAlign = 'right'; g.fillText(`Z ${((scanY - cy) / 150).toFixed(3)}`, 900, scanY - 5); g.textAlign = 'left';
    // leaders follow their parts round
    TAGS.forEach(([i, name, side], n) => {
      const [x, y] = proj(CLOUD[i]);
      const ex = side < 0 ? 400 : 880, ey = 120 + n * 26 + (side < 0 ? 0 : 230);
      g.strokeStyle = 'rgba(230,236,230,.75)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(x, y); g.lineTo(ex + side * -40, ey); g.lineTo(ex, ey); g.stroke();
      g.strokeRect(x - 4, y - 4, 8, 8);
      g.fillStyle = INK; g.font = `500 11px ${MONO}`; g.textAlign = side < 0 ? 'left' : 'right'; g.fillText(name, ex, ey - 6); g.textAlign = 'left';
    });
    // growth of your batch, small, under the cloud
    const gx = 384, gy = 484, gw = 220, gh = 44, cv = curve(b, 40);
    g.strokeStyle = 'rgba(255,255,255,.25)'; g.setLineDash([2, 3]); g.beginPath(); cv.forEach((v, i) => { const x = gx + i / 40 * gw, y = gy + gh - v * gh; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); g.setLineDash([]);
    g.strokeStyle = G; g.lineWidth = 2; g.beginPath(); for (let i = 0; i <= Math.round(r.p * 40); i++) { const x = gx + i / 40 * gw, y = gy + gh - cv[i] * gh; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); g.lineWidth = 1;
    g.fillStyle = DIM; g.font = `400 10px ${MONO}`; g.fillText(`BATCH ${b.no} · DAY ${String(r.day).padStart(2, '0')}/${b.cycle}`, gx, gy - 6);
    g.fillStyle = INK; g.textAlign = 'right'; g.fillText(`n = ${shown}`, 900, 530); g.textAlign = 'left';

    // --- bottom: two traces walking left
    waveT += 1;
    wave.push([0.5 + 0.28 * Math.sin(t * 1.7) + 0.08 * Math.sin(t * 6.1) + (R() - 0.5) * 0.06, 0.55 + 0.12 * Math.sin(t * 0.6 + 1) + (R() - 0.5) * 0.03]);
    if (wave.length > 130) wave.shift();
    for (const [k, col] of [[0, G], [1, 'rgba(230,236,230,.7)']]) {
      g.strokeStyle = col; g.beginPath();
      wave.forEach((w, i) => { const x = 376 + (i + 130 - wave.length) * 4, y = 670 - w[k] * 74; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke();
    }
    g.fillStyle = G; g.font = `400 11px ${MONO}`; g.textAlign = 'right'; g.fillText(`DO₂ ${(38 + wave.at(-1)[0] * 8).toFixed(1)}%   pH ${(7.1 + wave.at(-1)[1] * 0.2).toFixed(2)}`, 904, 604); g.textAlign = 'left';

    // --- right: the log scrolls up a row every few seconds
    logOff += 0.6;
    if (logOff >= 26) { logOff -= 26; log.shift(); log.push(logRow()); }
    g.save(); g.beginPath(); g.rect(950, 132, 292, 488); g.clip();
    g.font = `400 10px ${MONO}`; g.fillStyle = DIM;
    const cols = [0, 78, 150, 196, 246];
    ['BATCH', 'LINE', 'DAY', 'VIAB', 'STATE'].forEach((h, i) => g.fillText(h, 962 + cols[i], 116 + 34));
    const mine = { no: b.name ? `"${b.name.slice(0, 7)}"` : b.no, cell: b.cell, day: r.day, via: r.viability.toFixed(1), st: r.done ? 'HARVEST' : 'GROW', mine: true };
    const rows = log.slice(); rows.splice(5, 0, mine);
    rows.forEach((row, i) => {
      const y = 182 + i * 26 - logOff;
      if (y < 160 || y > 630) return;
      if (row.mine) { g.fillStyle = G2 + '.16)'; g.fillRect(952, y - 17, 288, 24); g.fillStyle = G; g.fillRect(952, y - 17, 3, 24); }
      g.font = `400 12px ${MONO}`; g.fillStyle = row.mine ? G : INK;
      g.fillText(String(row.no).slice(0, 9), 962, y); g.fillText(row.cell, 962 + cols[1], y);
      g.fillText(String(row.day).padStart(2, '0'), 962 + cols[2], y); g.fillText(row.via, 962 + cols[3], y);
      g.fillStyle = row.st === 'HARVEST' ? '#ffd27a' : row.mine ? G : DIM; g.font = `400 10px ${MONO}`; g.fillText(row.st, 962 + cols[4], y);
    });
    g.restore();
    tex.needsUpdate = true;
  }

  return {
    texture: tex,
    // watch(mesh): only redraw while the screen is actually being drawn (on screen, in the room you're in)
    watch(mesh) { mesh.onBeforeRender = () => { seen = performance.now(); }; },
    tick(t, b, r) {
      if (t - last < 1 / FPS) return;
      if (last >= 0 && performance.now() - seen > 400) return;
      last = t;
      draw(t, b, r);
    },
  };
}
