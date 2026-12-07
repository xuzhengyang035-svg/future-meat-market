// 参观廊里所有“像牌子的东西”：照现实里的做法做——安全出口是一只发黄的灯箱，灭火器标志是钉在墙上的 PVC 板，
// 细胞库门牌是雕刻双色板，禁止拍照是贴在玻璃上、边角翘起的不干胶；回门店的门就是一扇普通的钢门，门上不写字。
// 图形按 ISO 7010 的样子画（跑动的人、灭火器、禁止拍照），颜色用褪过色的标准色。
import * as THREE from 'three';
import { signMaterial } from './lab-wear.js';
import { pbr, decal } from './assets.js';
import { slab } from './signs.js';

const SANS = '"Inter", "Helvetica Neue", Arial, sans-serif';
const EXIT_GREEN = '#0f7a43', FIRE_RED = '#c4251d', SIGN_WHITE = '#f7f5ee';

function plane(w, h, m, x, y, z, ry, parent) {
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  o.position.set(x, y, z); o.rotation.y = ry; parent.add(o); return o;
}

// ------------------------------------------------------------------ pictograms (drawn in a 100 × 100 box)
function runningMan(g) {
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.arc(50, 14, 8.5, 0, 7); g.fill();
  g.lineWidth = 12; g.beginPath(); g.moveTo(47, 29); g.lineTo(38, 55); g.stroke();                           // torso
  g.lineWidth = 7.5;
  g.beginPath(); g.moveTo(47, 31); g.lineTo(61, 41); g.lineTo(72, 35); g.stroke();                           // front arm
  g.beginPath(); g.moveTo(44, 33); g.lineTo(31, 40); g.lineTo(22, 33); g.stroke();                           // back arm
  g.lineWidth = 9;
  g.beginPath(); g.moveTo(39, 55); g.lineTo(54, 66); g.lineTo(52, 86); g.stroke();                           // front leg
  g.beginPath(); g.moveTo(52, 86); g.lineTo(61, 86); g.stroke();
  g.beginPath(); g.moveTo(37, 56); g.lineTo(26, 70); g.lineTo(11, 73); g.stroke();                           // back leg
}
function exitArt(g, W, H) {
  g.fillStyle = EXIT_GREEN; g.fillRect(0, 0, W, H);
  g.fillStyle = SIGN_WHITE; g.strokeStyle = SIGN_WHITE;
  const s = H * 0.0082, pad = H * 0.09;
  // arrow square
  g.save(); g.translate(pad, pad); g.scale(s, s);
  g.lineWidth = 3; g.strokeRect(1.5, 1.5, 97, 97);
  g.beginPath(); g.moveTo(14, 50); g.lineTo(44, 22); g.lineTo(44, 38); g.lineTo(84, 38); g.lineTo(84, 62); g.lineTo(44, 62); g.lineTo(44, 78); g.closePath(); g.fill();
  g.restore();
  // running man + door
  g.save(); g.translate(pad + 112 * s, pad); g.scale(s, s);
  runningMan(g);
  g.lineWidth = 6; g.strokeRect(76, 6, 21, 88); g.fillRect(76, 6, 21, 88);
  g.fillStyle = EXIT_GREEN; g.fillRect(81, 12, 11, 76);
  g.restore();
  g.fillStyle = SIGN_WHITE; g.font = `700 ${Math.round(H * 0.27)}px ${SANS}`; g.textBaseline = 'middle';
  g.fillText('EXIT', pad + 214 * s, H * 0.52, W - (pad + 214 * s) - pad * 0.6);
}
function extinguisher(g) {
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.roundRect(30, 34, 22, 56, 7); g.fill();                                                    // cylinder
  g.fillRect(36, 25, 10, 10);                                                                               // valve
  g.lineWidth = 4; g.beginPath(); g.moveTo(34, 24); g.lineTo(52, 18); g.stroke();                           // lever
  g.beginPath(); g.moveTo(46, 30); g.bezierCurveTo(66, 30, 70, 54, 62, 72); g.stroke();                     // hose
  g.lineWidth = 6; g.beginPath(); g.moveTo(62, 72); g.lineTo(58, 82); g.stroke();                           // nozzle
  // flame, top right
  g.beginPath(); g.moveTo(78, 46); g.bezierCurveTo(66, 44, 64, 30, 72, 22); g.bezierCurveTo(72, 28, 76, 30, 77, 26);
  g.bezierCurveTo(78, 18, 84, 14, 84, 8); g.bezierCurveTo(92, 16, 94, 26, 90, 34); g.bezierCurveTo(92, 34, 93, 31, 93, 29); g.bezierCurveTo(98, 38, 92, 46, 78, 46); g.fill();
}
function fireArt(g, W, H) {
  g.fillStyle = SIGN_WHITE; g.fillRect(0, 0, W, H);
  const m = W * 0.06, sq = W - m * 2;
  g.fillStyle = FIRE_RED; g.fillRect(m, m, sq, sq);
  g.fillStyle = SIGN_WHITE; g.strokeStyle = SIGN_WHITE; g.save(); g.translate(m + sq * 0.08, m + sq * 0.06); g.scale(sq * 0.0088, sq * 0.0088); extinguisher(g); g.restore();
  g.fillStyle = FIRE_RED; g.fillRect(m, m + sq + m * 0.6, sq, H - (m + sq + m * 0.6) - m);
  g.fillStyle = SIGN_WHITE; g.textAlign = 'center'; g.textBaseline = 'middle';
  const ty = (m + sq + m * 0.6 + H - m) / 2;
  g.font = `700 ${Math.round(W * 0.11)}px ${SANS}`; g.fillText('FIRE', W / 2, ty - W * 0.07);
  g.fillText('EXTINGUISHER', W / 2, ty + W * 0.07, sq * 0.92);
}
function noPhotoArt(g, W) {
  const c = W / 2, R = W * 0.47;
  g.clearRect(0, 0, W, W);
  g.fillStyle = SIGN_WHITE; g.beginPath(); g.arc(c, c, R, 0, 7); g.fill();
  g.fillStyle = '#161616';
  const s = W / 100;
  g.beginPath(); g.roundRect(26 * s, 38 * s, 48 * s, 30 * s, 3 * s); g.fill(); g.fillRect(40 * s, 32 * s, 18 * s, 8 * s);
  g.fillStyle = SIGN_WHITE; g.beginPath(); g.arc(c, 53 * s, 10 * s, 0, 7); g.fill();
  g.fillStyle = '#161616'; g.beginPath(); g.arc(c, 53 * s, 6.5 * s, 0, 7); g.fill();
  g.strokeStyle = FIRE_RED; g.lineWidth = 10 * s; g.beginPath(); g.arc(c, c, R - 5 * s, 0, 7); g.stroke();
  g.beginPath(); g.moveTo(c - (R - 5 * s) * 0.707, c - (R - 5 * s) * 0.707); g.lineTo(c + (R - 5 * s) * 0.707, c + (R - 5 * s) * 0.707); g.stroke();
}

// ------------------------------------------------------------------ the signs
// emergency exit light box: off-white housing 5 cm deep, yellowed diffuser glowing a little, dead flies in the bottom
export function exitSign(parent, x, y, z, ry) {
  const w = 0.4, h = 0.15;
  const m = signMaterial(w, h, (g, W, H) => {
    exitArt(g, W, H);
    for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(20,16,10,.5)'; g.beginPath(); g.ellipse(W * (0.15 + Math.random() * 0.7), H * 0.93, 3 + Math.random() * 2, 1.5, Math.random(), 0, 7); g.fill(); }   // flies trapped behind the diffuser
  }, { kind: 'lightbox', glow: 0.55, amount: 0.9, seed: 3, fade: 1.4, chips: 0 });
  const face = plane(w, h, m, x, y, z, ry, parent);
  slab(face, { depth: 0.05, edge: 0xd8d2c0, roughness: 0.55 });
  return face;
}
// rigid photoluminescent PVC, two screws, sun-faded and scuffed
export function fireSign(parent, x, y, z, ry) {
  const w = 0.2, h = 0.28;
  const m = signMaterial(w, h, fireArt, { kind: 'pvc', amount: 1, seed: 8, holes: [[0.5, 0.025], [0.5, 0.975]], hand: [0.7, 0.85] });
  const face = plane(w, h, m, x, y, z, ry, parent);
  slab(face, { depth: 0.003, edge: 0xefece4 });
  return face;
}
// a vinyl sticker on glass, one corner lifting
export function noPhotoSticker(parent, x, y, z, ry = 0, seed = 1) {
  const s = 0.13;
  const m = signMaterial(s, s, (g, W) => {
    noPhotoArt(g, W);
    g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(W * 0.86, W * 0.62); g.lineTo(W, W * 0.72); g.lineTo(W, W); g.lineTo(W * 0.7, W); g.closePath(); g.fill(); g.restore();
  }, { kind: 'vinyl', amount: 1, seed, transparent: true, chips: 0.4 });
  const o = plane(s, s, m, x, y, z, ry, parent); o.renderOrder = 8; o.rotation.z = (seed % 3 - 1) * 0.05;
  // the lifted corner: a tiny triangle of white backing, bent away from the glass
  const lip = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.03), new THREE.MeshStandardMaterial({ color: 0xece8de, roughness: 0.6, side: THREE.DoubleSide }));
  lip.position.set(s * 0.37, -s * 0.36, 0.006); lip.rotation.set(0.9, -0.5, 0.78); lip.scale.set(0.7, 0.5, 1); o.add(lip);
  return o;
}
// engraved two-ply laminate (red over white core), bevelled, four screws
export function cellBankSign(parent, x, y, z, ry) {
  const w = 1.0, h = 0.2;
  const m = signMaterial(w, h, (g, W, H) => {
    g.fillStyle = '#a7231f'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(255,230,220,.35)'; g.lineWidth = 4; g.strokeRect(5, 5, W - 10, H - 10);                // bevel catches the light
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const txt = (t, size, y, wt) => { g.font = `${wt} ${size}px ${SANS}`; g.fillStyle = 'rgba(60,8,6,.6)'; g.fillText(t, W / 2 + 1.5, y + 2); g.fillStyle = '#f3ede4'; g.fillText(t, W / 2, y); };   // engraved: cut into the white core
    txt('CELL BANK', Math.round(H * 0.36), H * 0.4, 700);
    g.letterSpacing = '4px'; txt('AUTHORISED PERSONNEL ONLY', Math.round(H * 0.14), H * 0.76, 600);
  }, { kind: 'laminate', amount: 0.8, seed: 5, holes: [[0.025, 0.2], [0.975, 0.2], [0.025, 0.8], [0.975, 0.8]] });
  const face = plane(w, h, m, x, y, z, ry, parent);
  slab(face, { depth: 0.0032, edge: 0xf1ede4 });
  return face;
}
// cut vinyl letters on the frosted door
export function staffOnlyVinyl(parent, x, y, z, ry) {
  const w = 0.62, h = 0.07;
  const m = signMaterial(w, h, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#b52722'; g.font = `700 ${Math.round(H * 0.62)}px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.letterSpacing = '3px'; g.fillText('STAFF ONLY', W / 2, H * 0.54);
    g.save(); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 40; i++) { g.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 3, 1 + Math.random() * 2); } g.restore();   // letters picked at by fingernails
  }, { kind: 'vinyl', amount: 0.9, seed: 12, transparent: true, chips: 0 });
  const o = plane(w, h, m, x, y, z, ry, parent); o.renderOrder = 8; return o;
}

// ------------------------------------------------------------------ the door back to the shop: a plain painted steel door
export function shopDoor(parent, x, z, ry) {
  const door = new THREE.Group(); door.position.set(x, 0, z); door.rotation.y = ry; parent.add(door);
  const paint = pbr('PaintedMetal012', 1, 2.1, { size: 2.4, color: 0x7b8682, metalness: 0.3, roughness: 0.85 });   // grey-green gloss paint gone dull, a few chips
  const steel = new THREE.MeshStandardMaterial({ color: 0xb9bbb6, metalness: 1, roughness: 0.38 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1d1f20, roughness: 0.5, metalness: 0.4 });
  const add = (geo, m, px, py, pz) => { const o = new THREE.Mesh(geo, m); o.position.set(px, py, pz); door.add(o); return o; };
  add(new THREE.BoxGeometry(1.0, 2.1, 0.045), paint, 0, 1.06, 0);                                          // leaf
  add(new THREE.BoxGeometry(0.98, 0.26, 0.004), pbr('Metal009', 0.98, 0.26, { size: 0.6, metalness: 1, roughness: 0.6, color: 0xc8c8c2 }), 0, 0.15, 0.0245);   // kick plate
  // push bar: two end housings + the bar
  add(new THREE.BoxGeometry(0.06, 0.09, 0.07), dark, -0.38, 1.0, 0.055); add(new THREE.BoxGeometry(0.06, 0.09, 0.07), dark, 0.38, 1.0, 0.055);
  const bar = add(new THREE.CylinderGeometry(0.018, 0.018, 0.76, 16), steel, 0, 1.0, 0.075); bar.rotation.z = Math.PI / 2;
  // overhead closer + arm
  add(new THREE.BoxGeometry(0.3, 0.06, 0.06), new THREE.MeshStandardMaterial({ color: 0x9a9b97, metalness: 0.6, roughness: 0.45 }), 0.25, 2.03, 0.05);
  const arm = add(new THREE.BoxGeometry(0.28, 0.015, 0.02), dark, 0.18, 2.07, 0.11); arm.rotation.y = 0.5;
  // hinges on the far side
  for (const hy of [0.25, 1.06, 1.85]) add(new THREE.CylinderGeometry(0.012, 0.012, 0.1, 10), steel, 0.505, hy, 0.01);
  // a small worn "PUSH BAR TO OPEN" label on the bar housing, the only words on the door
  const lbl = signMaterial(0.12, 0.035, (g, W, H) => { g.fillStyle = EXIT_GREEN; g.fillRect(0, 0, W, H); g.fillStyle = SIGN_WHITE; g.font = `700 ${Math.round(H * 0.42)}px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PUSH BAR TO OPEN', W / 2, H * 0.53, W * 0.92); },
    { kind: 'vinyl', amount: 1, seed: 21, hand: [0.5, 0.5] });
  add(new THREE.PlaneGeometry(0.12, 0.035), lbl, 0, 1.08, 0.0232);
  decal('Fingerprints008', door, { pos: [0, 1.0, 0.0236], w: 0.6, h: 0.3, color: 0x2a2620, opacity: 0.5 });
  decal('Scratches003', door, { pos: [0.1, 0.5, 0.0234], w: 0.8, h: 0.6, color: 0x9a9c96, opacity: 0.35 });
  decal('SurfaceImperfections009', door, { pos: [0, 1.4, 0.0233], w: 1.0, h: 1.2, color: 0x2e2a24, opacity: 0.35 });
  return door;
}

// ------------------------------------------------------------------ a big old wool kilim, thrown down crooked in the gallery
// faded madder red field, indigo borders, a stepped medallion; worn pale along the walking line, fringe at both ends
export function rug(parent, x, z, w, d, angle) {
  const m = signMaterial(w, d, (g, W, H) => {
    const F = Math.round(H * 0.035);                                                 // fringe length
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#7b2c22'; g.fillRect(F, 0, W - F * 2, H);
    const band = (inset, wdt, col) => { g.strokeStyle = col; g.lineWidth = wdt; g.strokeRect(F + inset, inset, W - F * 2 - inset * 2, H - inset * 2); };
    const u = H / 60;
    band(u * 2.5, u * 3, '#22304a'); band(u * 5.2, u * 0.8, '#d8c7a2'); band(u * 8, u * 4, '#2a3a52'); band(u * 10.6, u * 0.8, '#d8c7a2');
    // a row of little stepped diamonds running round inside the border
    g.fillStyle = '#c99a4a';
    const dia = (cx, cy, r) => { g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx + r, cy); g.lineTo(cx, cy + r); g.lineTo(cx - r, cy); g.closePath(); g.fill(); };
    for (let px = F + u * 16; px < W - F - u * 14; px += u * 6) { dia(px, u * 8, u * 1.4); dia(px, H - u * 8, u * 1.4); }
    for (let py = u * 16; py < H - u * 14; py += u * 6) { dia(F + u * 8, py, u * 1.4); dia(W - F - u * 8, py, u * 1.4); }
    // stepped central medallion + corner pieces
    const cx = W / 2, cy = H / 2;
    for (const [r, col] of [[u * 18, '#22304a'], [u * 15, '#d8c7a2'], [u * 13.5, '#a8452f'], [u * 9, '#2a3a52'], [u * 6, '#c99a4a'], [u * 2.5, '#7b2c22']]) {
      g.fillStyle = col; g.beginPath();
      const steps = 6;
      for (let i = 0; i <= steps * 4; i++) { const t = i / (steps * 4), a = t * Math.PI * 2, k = r * (1 + 0.08 * ((i % 2) ? 1 : -1)); g.lineTo(cx + Math.cos(a) * k * 1.9, cy + Math.sin(a) * k); }
      g.closePath(); g.fill();
    }
    for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      g.fillStyle = '#22304a'; dia(cx + sx * (W / 2 - F - u * 22), cy + sy * (H / 2 - u * 20), u * 5);
      g.fillStyle = '#c99a4a'; dia(cx + sx * (W / 2 - F - u * 22), cy + sy * (H / 2 - u * 20), u * 2);
    }
    // weave: faint horizontal picks
    g.globalAlpha = 0.08; g.fillStyle = '#000'; for (let y = 0; y < H; y += 3) g.fillRect(F, y, W - F * 2, 1); g.globalAlpha = 1;
    // worn pale along the line people walk (door → glass) and dirt in the middle of it
    g.save(); g.filter = `blur(${Math.round(u * 4)}px)`;
    g.globalCompositeOperation = 'screen'; g.fillStyle = 'rgba(190,170,140,.32)'; g.beginPath(); g.ellipse(W * 0.6, H * 0.5, W * 0.32, H * 0.2, -0.25, 0, 7); g.fill();
    g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgba(90,76,60,.45)'; g.beginPath(); g.ellipse(W * 0.62, H * 0.52, W * 0.2, H * 0.12, -0.25, 0, 7); g.fill();
    g.restore();
    // fringe: loose cotton strands at both short ends
    g.strokeStyle = '#ddd2bc'; g.lineWidth = Math.max(1, u * 0.35);
    for (let y = u; y < H - u; y += u * 0.9) for (const [x0, dir] of [[F, -1], [W - F, 1]]) {
      const l = F * (0.6 + Math.random() * 0.45); g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + dir * l, y + (Math.random() - 0.5) * u); g.stroke();
    }
    // the cut fabric edge is a little ragged
    g.save(); g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 60; i++) { const top = Math.random() < 0.5; g.beginPath(); g.ellipse(F + Math.random() * (W - F * 2), top ? 0 : H, u * (0.4 + Math.random()), u * (0.3 + Math.random() * 0.6), 0, 0, 7); g.fill(); }
    g.restore();
  }, { kind: 'rug', ppm: 460, max: 1600, amount: 0.8, seed: 61, chips: 0, dust: 0.3, fade: 1.3, transparent: true });
  m.depthWrite = true; m.transparent = false; m.alphaTest = 0.5;
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m);
  o.rotation.order = 'YXZ'; o.rotation.set(-Math.PI / 2, angle, 0); o.position.set(x, 0.005, z); o.receiveShadow = true;
  parent.add(o);
  return o;
}
