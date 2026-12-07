// 牌子、贴纸、标签的“现实做旧”：先在画布上画出印刷内容，再叠上真实的磨损。
//   1. 真实扫描：从 ambientCG 的照片贴图（白漆掉漆、塑料划痕、贴纸）里按牌子的真实尺寸裁一块，正片叠底压上去——掉漆、划痕都是照片里的；
//   2. 年头：褪色（偏灰、偏黄）、上沿积灰、四边发黑、手常碰的地方一层油、零星崩口露出底材；
//   3. 安装：螺丝孔和螺丝往下流的锈水。
//   材质的法线 / 粗糙度也用对应的扫描贴图，光扫过去能看到表面的起伏和磨花的哑光。
import * as THREE from 'three';
import { pbr } from './assets.js';

const TEX = 'assets/ph/tex/';
const imgs = {};
function img(name) {
  if (!imgs[name]) imgs[name] = new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = `${TEX}${name}/diff.jpg`; });
  return imgs[name];
}
const rng = (seed) => { let s = Math.abs(Math.floor(seed * 9973)) % 2147483646 + 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; };

function blob(g, x, y, r, rnd, n = 9) {
  g.beginPath();
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, k = r * (0.55 + rnd() * 0.6); i ? g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k * (0.6 + rnd() * 0.5)) : g.moveTo(x + Math.cos(a) * k, y + Math.sin(a) * k); }
  g.closePath();
}

// what each surface is: the scan used for wear, the scan used for the material's relief, and what shows through a chip
const KIND = {
  pvc:     { scan: 'Plastic013B', relief: 'Plastic013B', size: 0.6, core: '#f2efe8', rough: 0.62 },
  metal:   { scan: 'PaintedMetal012', relief: 'PaintedMetal004', size: 0.9, core: '#a9aba6', rough: 0.5, metal: 0.08 },
  laminate:{ scan: 'Plastic013B', relief: 'Plastic006', size: 0.5, core: '#f4f1ea', rough: 0.4 },
  vinyl:   { scan: 'Plastic013B', relief: 'Plastic010', size: 0.35, core: '#ffffff', rough: 0.45 },
  paper:   { scan: 'Paper004', relief: 'Paper004', size: 0.5, core: '#efe9da', rough: 0.85 },
  lightbox:{ scan: 'Plastic013B', relief: 'Plastic013B', size: 0.6, core: '#efe9d6', rough: 0.35 },
  rug:     { scan: 'Fabric045', relief: 'caban', size: 0.45, core: '#d9cdb4', rough: 0.98 },
};

// g / W / H: the printed canvas; w, h: real size in metres
//   amount: overall age 0..1; holes: [[u,v],...] screw positions (0..1); hand: [u,v] where people touch it; seed: which bit of the scan
export function weather(g, W, H, w, h, { kind = 'pvc', amount = 1, seed = 1, holes = [], hand = null, dust = 1, fade = 1, chips = 1, scanMix = 1 } = {}) {
  const K = KIND[kind], r = rng(seed), ppm = W / w;                             // pixels per metre
  const mask = document.createElement('canvas'); mask.width = W; mask.height = H; mask.getContext('2d').drawImage(g.canvas, 0, 0);   // stickers keep their cut outline
  const clip = () => { g.save(); g.globalCompositeOperation = 'destination-in'; g.drawImage(mask, 0, 0); g.restore(); };
  g.save();
  // 褪色：太阳 / 灯晒的，偏灰偏黄（贴纸、灯箱褪得更厉害）
  g.globalCompositeOperation = 'saturation'; g.fillStyle = `rgba(128,128,128,${0.16 * fade * amount})`; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'multiply'; g.fillStyle = `rgba(236,226,198,${0.35 * fade * amount})`; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'screen'; g.fillStyle = `rgba(255,250,236,${0.05 * fade * amount})`; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'source-over';
  // 崩口：靠边的小块漆崩掉，露出底材，边上一圈脏
  for (let i = 0; i < Math.round((4 + r() * 6) * chips * amount); i++) {
    const edge = Math.floor(r() * 4), t = r(), d = r() * 0.03 * Math.min(W, H);
    const x = edge === 0 ? t * W : edge === 1 ? W - d : edge === 2 ? t * W : d, y = edge === 0 ? d : edge === 1 ? t * H : edge === 2 ? H - d : t * H;
    const rad = (0.002 + r() * 0.004) * ppm;
    blob(g, x, y, rad * 1.5, r); g.fillStyle = 'rgba(40,32,24,.25)'; g.fill();
    blob(g, x, y, rad, r); g.fillStyle = K.core; g.fill();
  }
  // 划痕：细的亮线，几道深的
  g.lineCap = 'round';
  for (let i = 0; i < 26 * amount; i++) {
    const x = r() * W, y = r() * H, a = (r() - 0.5) * 1.2 + (r() < 0.5 ? 0 : Math.PI / 2), l = (0.01 + r() * 0.06) * ppm;
    g.strokeStyle = r() < 0.8 ? `rgba(255,252,244,${0.12 + r() * 0.18})` : `rgba(30,26,20,${0.12 + r() * 0.12})`;
    g.lineWidth = Math.max(0.6, ppm * 0.0004);
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (r() - 0.5) * 6, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  // 手常碰的地方：一团发暗的油光
  if (hand) {
    const [u, v] = hand, gr = g.createRadialGradient(u * W, v * H, 2, u * W, v * H, Math.min(W, H) * 0.35);
    gr.addColorStop(0, `rgba(60,48,32,${0.16 * amount})`); gr.addColorStop(1, 'rgba(60,48,32,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }
  // 四边发黑、上沿积灰（灰落在上面那条边上，往下淡开）
  const e = Math.min(W, H) * 0.12;
  for (const [x0, y0, x1, y1, a] of [[0, 0, 0, e * 1.4, 0.34 * dust], [0, H, 0, H - e, 0.22], [0, 0, e, 0, 0.16], [W, 0, W - e, 0, 0.16]]) {
    const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, `rgba(92,80,62,${a * amount})`); gr.addColorStop(1, 'rgba(92,80,62,0)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }
  // 螺丝孔 + 往下流的锈水
  for (const [u, v] of holes) {
    const x = u * W, y = v * H, rad = 0.0045 * ppm;
    const st = g.createLinearGradient(x, y, x, y + 0.06 * ppm); st.addColorStop(0, `rgba(120,64,26,${0.45 * amount})`); st.addColorStop(1, 'rgba(120,64,26,0)');
    g.fillStyle = st; g.beginPath(); g.moveTo(x - rad * 0.8, y); g.lineTo(x + rad * 0.8, y); g.lineTo(x + rad * 0.3, y + 0.06 * ppm); g.lineTo(x - rad * 0.2, y + 0.05 * ppm); g.fill();
    const sh = g.createRadialGradient(x - rad * 0.3, y - rad * 0.3, rad * 0.1, x, y, rad);
    sh.addColorStop(0, '#dcdcd4'); sh.addColorStop(0.6, '#8d8f8a'); sh.addColorStop(1, '#3d3e3b');
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(x + rad * 0.15, y + rad * 0.2, rad * 1.15, 0, 7); g.fill();
    g.fillStyle = sh; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
    g.strokeStyle = 'rgba(40,40,36,.8)'; g.lineWidth = Math.max(1, rad * 0.22); g.beginPath();
    const a = r() * Math.PI; g.moveTo(x - Math.cos(a) * rad * 0.65, y - Math.sin(a) * rad * 0.65); g.lineTo(x + Math.cos(a) * rad * 0.65, y + Math.sin(a) * rad * 0.65); g.stroke();
  }
  g.restore();
  // 真实扫描的磨损：裁一块按真实尺寸铺上去，正片叠底（白底的扫描只留下脏和划痕）
  const ox = r(), oy = r();
  clip();
  return img(K.scan).then((im) => {
    if (!im || !scanMix) return;
    const sw = Math.min(im.width, im.width * (w / K.size)), sh = Math.min(im.height, im.height * (h / K.size));
    g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.85 * scanMix * Math.min(1, amount + 0.2);
    if (kind === 'vinyl') g.filter = 'grayscale(1) contrast(1.6) brightness(1.06)';
    else g.filter = 'grayscale(0.6) brightness(1.08)';
    g.drawImage(im, ox * (im.width - sw), oy * (im.height - sh), sw, sh, 0, 0, W, H);
    g.restore();
    clip();
  });
}

// a printed sign: draw(g, W, H) paints the artwork; returns a material with the scan's relief and the weathered print as its colour
//   glow: for a light box, how bright the print shines from behind
export function signMaterial(w, h, draw, { kind = 'pvc', ppm = 1100, max = 1400, glow = 0, transparent = false, ...wear } = {}) {
  const K = KIND[kind], k = Math.min(1, max / (Math.max(w, h) * ppm));
  const W = Math.round(w * ppm * k), H = Math.round(h * ppm * k);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  draw(g, W, H);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = pbr(K.relief, w, h, { size: K.size, roughness: K.rough, metalness: K.metal || 0, normalScale: kind === 'paper' ? 0.6 : 0.45, ao: false, diff: false });
  m.map = t; m.color.set(0xffffff);
  if (glow) { m.emissive.set(0xffffff); m.emissiveMap = t; m.emissiveIntensity = glow; }
  if (transparent) { m.transparent = true; m.depthWrite = false; m.alphaTest = 0.02; }
  weather(g, W, H, w, h, { kind, ...wear }).then(() => { t.needsUpdate = true; });
  t.userData = { canvas: c, ctx: g };
  return m;
}

// weather an existing CanvasTexture in place (e.g. the brand panel)
export function weatherTexture(tex, w, h, opts = {}) {
  const c = tex.image, g = c.getContext('2d');
  weather(g, c.width, c.height, w, h, opts).then(() => { tex.needsUpdate = true; });
  tex.needsUpdate = true;
  return tex;
}
