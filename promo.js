// 广告播完以后的那段小动画：像店内电视放的广告片，扫描线、颗粒、偶尔串色。
//   培养皿里的细胞一分为二、越分越多 → 长成一整块雪花牛排 → 摔进烧热的铸铁锅、冒油冒烟、表面焦化 → 在砧板上切开，粉色的芯
//   → 结尾大字“NO ANIMALS WERE HARMED.”，信号抖一下，后面冒出一行小字“*today”。
// 肉用的是真实的肉照片（assets/user/meat_2.webp 雪花牛肉）裁成一块牛排的形状，加上厚度、湿润的高光、焦化和切面。
const W = 480, H = 270, LEN = 16;
const BASE = new URL('./assets/user/', import.meta.url).href;

const rand = (s) => () => ((s = (s * 16807) % 2147483647) / 2147483647);
const photo = new Image(); photo.src = BASE + 'meat_2.webp';
const wood = new Image(); wood.src = BASE + 'wood_dark.webp';
const steel = new Image(); steel.src = BASE + 'steel_worn.webp';
const ok = (im) => im.complete && im.naturalWidth > 0;

// a ribeye outline (unit size, centred): lobed, one flatter side where the fat cap runs
const OUTLINE = (() => {
  const pts = [], rr = rand(13);
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    const k = 1 + 0.07 * Math.sin(a * 3 + 0.6) + 0.05 * Math.sin(a * 5 + 1.9) + (rr() - 0.5) * 0.03 - 0.08 * Math.max(0, Math.sin(a - 0.4));
    pts.push([Math.cos(a) * k, Math.sin(a) * k]);
  }
  return pts;
})();
function outline(g, x, y, w, h, rot = 0) {
  const c = Math.cos(rot), s = Math.sin(rot);
  g.beginPath();
  OUTLINE.forEach(([px, py], i) => { const X = x + (px * w * c - py * h * s), Y = y + (px * w * s + py * h * c); i ? g.lineTo(X, Y) : g.moveTo(X, Y); });
  g.closePath();
}

export function playPromo(canvas, { onEnd, start = 0 } = {}) {   // start: seconds into the film (for checking a scene)
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d');
  const r = rand(91);
  const cells = [{ x: W / 2, y: H / 2, r: 16, born: 0 }];
  const sparks = [], smoke = [];
  let t0 = performance.now() - start * 1000, raf = 0, stopped = false;

  const font = (px, w = 700, fam = '"Noto Serif SC", Georgia, serif') => `${w} ${px}px ${fam}`;
  const centered = (s, y, px, col = '#fff', w = 700, fam) => { g.font = font(px, w, fam); g.fillStyle = col; g.textAlign = 'center'; g.fillText(s, W / 2, y); g.textAlign = 'left'; };
  const caption = (s, a = 1) => { g.save(); g.globalAlpha = a; g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, H - 40, W, 40); centered(s, H - 13, 22, '#f4efe6', 600); g.restore(); };

  // one steak seen from above at a slight angle: thickness below, photo on top
  //   sear 0..1 = how browned; crust: draw the top as cooked crust; shine: wet highlight
  function steak(x, y, w, h, { sear = 0, rot = -0.08, thick = 0.22, shine = 1 } = {}) {
    const d = h * thick;
    // thickness: the side wall, darker, with the fat cap showing as a pale band
    g.save();
    outline(g, x, y + d, w, h, rot); g.fillStyle = sear > 0.5 ? '#3a1d10' : '#5e1218'; g.fill();
    g.restore();
    g.save();
    // side wall gradient (fill a band between the top outline and the shifted one)
    outline(g, x, y + d, w, h, rot); g.clip();
    const side = g.createLinearGradient(0, y, 0, y + h + d);
    side.addColorStop(0, sear ? `rgb(${120 - 60 * sear},${40 - 15 * sear},${30 - 15 * sear})` : '#8a1c24'); side.addColorStop(1, sear ? '#2a140a' : '#3e0a10');
    g.fillStyle = side; g.fillRect(x - w * 1.3, y - h, w * 2.6, h * 2.6 + d);
    const cap = g.createLinearGradient(0, y + h * 0.6, 0, y + h + d);                             // fat cap: a paler, softer band along the front of the wall
    cap.addColorStop(0, 'rgba(0,0,0,0)'); cap.addColorStop(0.6, sear ? 'rgba(200,150,90,.28)' : 'rgba(235,205,195,.35)'); cap.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = cap; g.fillRect(x - w * 1.3, y, w * 2.6, h + d);
    g.restore();

    // top face: the photo
    g.save();
    outline(g, x, y, w, h, rot); g.clip();
    if (ok(photo)) {
      const s = Math.max((w * 2.4) / photo.width, (h * 2.4) / photo.height);
      g.filter = sear ? `sepia(${0.8 * sear}) saturate(${1 + 0.15 * sear}) brightness(${1 - 0.3 * sear}) contrast(${1 + 0.2 * sear})` : 'saturate(1.05)';
      g.drawImage(photo, 0, 0, photo.width, photo.height, x - (photo.width * s) / 2, y - (photo.height * s) / 2, photo.width * s, photo.height * s);
      g.filter = 'none';
    } else { g.fillStyle = '#9a1f28'; g.fillRect(x - w, y - h, w * 2, h * 2); }
    if (sear) {                                                                // crust: uneven browning, darker where the pan touched
      const rr = rand(31);
      g.globalCompositeOperation = 'multiply';
      for (let i = 0; i < 26; i++) { const bx = x + (rr() - 0.5) * w * 1.8, by = y + (rr() - 0.5) * h * 1.8, br = 8 + rr() * w * 0.35; const gr = g.createRadialGradient(bx, by, 0, bx, by, br); gr.addColorStop(0, `rgba(110,60,25,${0.4 * sear})`); gr.addColorStop(1, 'rgba(110,60,25,0)'); g.fillStyle = gr; g.fillRect(bx - br, by - br, br * 2, br * 2); }
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = `rgba(255,190,110,${0.08 * sear})`; g.fillRect(x - w, y - h, w * 2, h * 2);   // rendered fat glistening
    }
    // edges fall away from the light; a soft wet highlight up top
    const rim = g.createRadialGradient(x - w * 0.15, y - h * 0.25, Math.min(w, h) * 0.3, x, y, Math.max(w, h) * 1.05);
    rim.addColorStop(0, 'rgba(0,0,0,0)'); rim.addColorStop(1, 'rgba(20,0,2,.55)');
    g.fillStyle = rim; g.fillRect(x - w * 1.2, y - h * 1.2, w * 2.4, h * 2.4);
    if (shine) {
      g.globalCompositeOperation = 'screen';
      const hl = g.createRadialGradient(x - w * 0.3, y - h * 0.45, 0, x - w * 0.3, y - h * 0.45, w * 0.55);
      hl.addColorStop(0, `rgba(255,235,225,${0.22 * shine})`); hl.addColorStop(1, 'rgba(255,235,225,0)');
      g.fillStyle = hl; g.fillRect(x - w, y - h, w * 2, h * 2);
      g.globalCompositeOperation = 'source-over';
    }
    g.restore();
  }

  // the cut face of a cooked steak: thin dark crust, a grey-brown band, rosy centre with the grain of the meat
  function cutFace(x, y, w, h) {
    g.save();
    g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, h * 0.35); g.clip();
    g.fillStyle = '#3b1c0e'; g.fillRect(x - w / 2, y - h / 2, w, h);
    g.beginPath(); g.roundRect(x - w / 2 + 2, y - h / 2 + 2, w - 4, h - 4, h * 0.3); g.fillStyle = '#8a5a44'; g.fill();
    g.beginPath(); g.roundRect(x - w / 2 + 6, y - h / 2 + 4.5, w - 12, h - 9, h * 0.25); g.clip();
    if (ok(photo)) {
      g.filter = 'saturate(0.75) brightness(1.6) hue-rotate(8deg) sepia(0.15) contrast(0.92)';
      g.drawImage(photo, 400, 300, 500, 180, x - w / 2, y - h / 2, w, h);
      g.filter = 'none';
    } else { g.fillStyle = '#d27a7e'; g.fillRect(x - w / 2, y - h / 2, w, h); }
    const band = g.createLinearGradient(0, y - h / 2, 0, y + h / 2);         // cooked through at the edges, pinkest in the middle
    band.addColorStop(0, 'rgba(140,95,70,.75)'); band.addColorStop(0.28, 'rgba(140,95,70,0)'); band.addColorStop(0.72, 'rgba(140,95,70,0)'); band.addColorStop(1, 'rgba(140,95,70,.75)');
    g.fillStyle = band; g.fillRect(x - w / 2, y - h / 2, w, h);
    g.globalCompositeOperation = 'screen'; g.fillStyle = 'rgba(255,200,200,.08)'; g.fillRect(x - w / 2, y - h / 2, w, h);   // juice
    g.restore();
  }

  function pan(cx, cy) {
    g.save();
    g.fillStyle = '#121212'; g.beginPath(); g.ellipse(cx + 6, cy + 10, 190, 74, 0, 0, 7); g.fill();          // shadow on the stove
    const rimG = g.createLinearGradient(0, cy - 74, 0, cy + 74); rimG.addColorStop(0, '#2e2c2a'); rimG.addColorStop(0.5, '#121110'); rimG.addColorStop(1, '#070707');
    g.fillStyle = rimG; g.beginPath(); g.ellipse(cx, cy, 184, 70, 0, 0, 7); g.fill();
    const fl = g.createRadialGradient(cx - 30, cy - 14, 10, cx, cy, 170); fl.addColorStop(0, '#1d1b19'); fl.addColorStop(1, '#0b0a09');
    g.fillStyle = fl; g.beginPath(); g.ellipse(cx, cy + 4, 168, 60, 0, 0, 7); g.fill();
    if (ok(steel)) { g.save(); g.clip(); g.globalAlpha = 0.18; g.globalCompositeOperation = 'overlay'; g.drawImage(steel, cx - 180, cy - 70, 360, 140); g.restore(); }
    g.fillStyle = 'rgba(255,200,120,.06)'; g.beginPath(); g.ellipse(cx - 40, cy - 6, 70, 18, -0.1, 0, 7); g.fill();  // oil sheen
    const hd = g.createLinearGradient(cx + 175, 0, cx + 300, 0); hd.addColorStop(0, '#222'); hd.addColorStop(1, '#0e0e0e');
    g.fillStyle = hd; g.beginPath(); g.roundRect(cx + 172, cy - 12, 130, 22, 8); g.fill();
    g.restore();
  }

  function frame(now) {
    if (stopped) return;
    const t = (now - t0) / 1000;
    if (t > LEN) { stopped = true; onEnd?.(); return; }
    g.fillStyle = '#0d0b0a'; g.fillRect(0, 0, W, H);

    if (t < 4.2) {                                                             // 1 培养皿，显微镜下
      const bg = g.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, 150); bg.addColorStop(0, '#22403a'); bg.addColorStop(1, '#0a1513');
      g.fillStyle = bg; g.beginPath(); g.arc(W / 2, H / 2, 122, 0, 7); g.fill();
      g.strokeStyle = 'rgba(200,235,228,.35)'; g.lineWidth = 3; g.stroke();
      for (const c of [...cells]) if (t - c.born > 0.7 && cells.length < 120) {
        c.born = t; const a = r() * 6.28, d = c.r * 0.9;
        cells.push({ x: c.x + Math.cos(a) * d, y: c.y + Math.sin(a) * d, r: c.r * 0.94, born: t });
        c.x -= Math.cos(a) * d * 0.4; c.y -= Math.sin(a) * d * 0.4;
      }
      for (const c of cells) {
        const dx = c.x - W / 2, dy = c.y - H / 2, dd = Math.hypot(dx, dy); if (dd > 106) { c.x -= dx / dd * (dd - 106); c.y -= dy / dd * (dd - 106); }
        const rad = Math.max(5, c.r * 0.6);
        const cg = g.createRadialGradient(c.x - rad * 0.3, c.y - rad * 0.3, 1, c.x, c.y, rad);
        cg.addColorStop(0, 'rgba(240,170,170,.85)'); cg.addColorStop(0.7, 'rgba(190,70,80,.7)'); cg.addColorStop(1, 'rgba(120,30,40,.25)');
        g.fillStyle = cg; g.beginPath(); g.arc(c.x, c.y, rad, 0, 7); g.fill();
        g.fillStyle = 'rgba(90,20,40,.6)'; g.beginPath(); g.arc(c.x + rad * 0.1, c.y, rad * 0.32, 0, 7); g.fill();   // nucleus
      }
      g.font = font(14, 500, 'monospace'); g.fillStyle = '#9fd8cc'; g.fillText(`DAY ${Math.min(28, Math.floor(t * 6.6) + 1)}`, 20, 30);
    } else if (t < 7.6) {                                                      // 2 长成一块肉
      const k = Math.min(1, (t - 4.2) / 2.4), e = 1 - Math.pow(1 - k, 3);
      const bg = g.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, 280); bg.addColorStop(0, '#2a2522'); bg.addColorStop(1, '#0d0b0a');
      g.fillStyle = bg; g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(W / 2 + 8, H / 2 + 38 + 18 * e, 60 + 110 * e, 14 + 26 * e, 0, 0, 7); g.fill();
      steak(W / 2, H / 2 + 4, 50 + 112 * e, 30 + 58 * e);
      g.font = font(14, 500, 'monospace'); g.fillStyle = '#9fd8cc'; g.fillText('DAY 28', 20, 30);
      caption('GROWN', k);
    } else if (t < 11.6) {                                                     // 3 下锅
      const k = Math.min(1, (t - 7.6) / 0.35), sear = Math.min(1, (t - 8.2) / 3);
      pan(W / 2 - 30, H / 2 + 34);
      steak(W / 2 - 30, H / 2 + 18 - (1 - k) * 150, 100, 42, { sear, thick: 0.26, shine: 1 - sear * 0.5 });
      if (t > 7.95) for (let i = 0; i < 4; i++) { const a = r() * 6.28; sparks.push({ x: W / 2 - 30 + Math.cos(a) * 108, y: H / 2 + 26 + Math.sin(a) * 40, vx: (r() - 0.5) * 90, vy: -50 - r() * 110, life: 0.25 + r() * 0.4 }); }   // fat spitting round the edge of the steak
      if (sparks.length > 240) sparks.splice(0, sparks.length - 240); if (smoke.length > 80) smoke.splice(0, smoke.length - 80);
      for (const s of sparks) { s.life -= 1 / 60; s.x += s.vx / 60; s.y += s.vy / 60; s.vy += 260 / 60; if (s.life > 0) { g.fillStyle = `rgba(255,${200 + r() * 50},140,${s.life * 1.3})`; g.fillRect(s.x, s.y, 2, 2); } }
      if (t > 8 && r() < 0.5) smoke.push({ x: W / 2 - 30 + (r() - 0.5) * 180, y: H / 2 + 10, r: 10 + r() * 10, life: 1 });
      g.save(); g.filter = 'blur(6px)';
      for (const s of smoke) { s.life -= 1 / 90; s.y -= 0.9; s.x += Math.sin(t * 2 + s.r) * 0.4; s.r += 0.35; if (s.life > 0) { g.fillStyle = `rgba(225,220,210,${0.12 * s.life})`; g.beginPath(); g.arc(s.x, s.y, s.r, 0, 7); g.fill(); } }
      g.restore();
      caption('SEARED');
    } else if (t < 13.4) {                                                     // 4 在砧板上切开
      if (ok(wood)) { g.save(); g.filter = 'brightness(.75)'; g.drawImage(wood, 0, 0, W, H); g.restore(); } else { g.fillStyle = '#4a3020'; g.fillRect(0, 0, W, H); }
      const v = g.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, 300); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.6)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.ellipse(W / 2 - 50, H / 2 + 40, 110, 22, 0, 0, 7); g.fill();
      steak(W / 2 - 60, H / 2 + 6, 92, 46, { sear: 1, thick: 0.3, shine: 0.4 });
      // the cut-off slices, fanned out and tipped onto their side so the inside shows: crust along both long edges, pink between
      for (let i = 0; i < 4; i++) {
        const sx = W / 2 + 96 + i * 9, sy = H / 2 - 16 + i * 16;
        g.save(); g.translate(sx, sy); g.rotate(-0.42 + i * 0.05);
        g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(4, 14, 52, 8, 0, 0, 7); g.fill();
        cutFace(0, 0, 108, 27 - i);
        g.restore();
      }
      g.fillStyle = 'rgba(150,30,40,.35)'; g.beginPath(); g.ellipse(W / 2 + 110, H / 2 + 48, 40, 5, 0, 0, 7); g.fill();   // juice on the board
      caption('GROWN, NOT RAISED.');
    } else {                                                                   // 5 结尾
      g.fillStyle = '#b3262d'; g.fillRect(0, 0, W, H);
      centered('NO ANIMALS', 112, 40, '#fff'); centered('WERE HARMED.', 160, 40, '#fff');
      g.font = font(13, 600, 'sans-serif'); g.fillStyle = 'rgba(255,255,255,.85)'; g.fillText('FUTURE MEAT MARKET', 22, 30);
      if (t > 14.6) { g.font = font(16, 500, 'monospace'); g.fillStyle = 'rgba(255,255,255,.8)'; g.textAlign = 'right'; g.fillText('*today', W - 24, H - 24); g.textAlign = 'left'; }
    }

    // 店里电视的毛病：扫描线、颗粒、偶尔整行错位、红蓝串色（轻一点，看得清画面）
    const img = g.getImageData(0, 0, W, H), d = img.data, src = d.slice();
    const glitch = (t > 14.45 && t < 14.7) || r() < 0.012;
    for (let y = 0; y < H; y++) {
      const shift = glitch && r() < 0.25 ? Math.round((r() - 0.5) * 30) : 0, dim = y % 3 ? 1 : 0.86;
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4, sx = Math.min(W - 1, Math.max(0, x + shift)), j = (y * W + sx) * 4, n = (r() - 0.5) * 12;
        d[i] = (src[Math.min(j + 4, d.length - 4)] + n) * dim; d[i + 1] = (src[j + 1] + n) * dim; d[i + 2] = (src[Math.max(j - 4, 0) + 2] + n) * dim;
      }
    }
    g.putImageData(img, 0, 0);
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  return () => { stopped = true; cancelAnimationFrame(raf); };
}
