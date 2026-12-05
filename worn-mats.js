import * as THREE from 'three';
import { canvasTexture } from './textures.js';

const palettes = {
  coir: ['#936c45', '#bd9864', 107],
  runner: ['#6c3936', '#bd9466', 45],
  office: ['#50574a', '#a09878', 219],
  rubber: ['#414947', '#717a74', 87]
};

export function placeMat(parent, type, x, z, width, depth, angle = 0) {
  const [base, thread, seed] = palettes[type];
  let state = seed;
  const random = () => (state = state * 16807 % 2147483647) / 2147483647;
  const map = canvasTexture(Math.ceil(width * 235), Math.ceil(depth * 235), (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = thread;
    if (type === 'runner') {
      for (const inset of [9, 14, 28]) g.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
      for (let cx = 33; cx < w; cx += 48) {
        g.beginPath();
        g.moveTo(cx - 16, h / 2); g.lineTo(cx, h / 2 - 22);
        g.lineTo(cx + 16, h / 2); g.lineTo(cx, h / 2 + 22);
        g.closePath(); g.stroke();
      }
    } else if (type === 'office') {
      g.globalAlpha = 0.48;
      for (let i = 12; i < w; i += 29) g.fillRect(i, 0, 3, h);
      for (let i = 12; i < h; i += 29) g.fillRect(0, i, w, 2);
      g.globalAlpha = 1;
    } else if (type === 'rubber') {
      for (let y = 10; y < h - 7; y += 11) {
        g.fillStyle = '#303635'; g.fillRect(8, y, w - 16, 3);
        g.fillStyle = thread; g.fillRect(8, y, w - 16, 1);
      }
    }
    // Short, broken strands catch the light; rubber has fine grit instead.
    for (let i = 0; i < w * h / 5; i++) {
      g.fillStyle = random() < 0.5 ? thread : '#211c18';
      g.globalAlpha = 0.08 + random() * 0.3;
      g.fillRect(random() * w, random() * h, type === 'coir' ? 1 : 3, type === 'coir' ? 2 + random() * 6 : 1);
    }
    g.globalAlpha = 1;
    // Build dirt up in overlapping patches along the direction of foot traffic.
    for (let i = 0; i < 13; i++) {
      const cx = w * (0.25 + random() * 0.43), cy = random() * h;
      const r = (0.09 + random() * 0.19) * Math.min(w, h);
      const stain = g.createRadialGradient(cx, cy, 1, cx, cy, r);
      stain.addColorStop(0, 'rgba(42,32,20,.43)'); stain.addColorStop(1, 'rgba(42,32,20,0)');
      g.fillStyle = stain; g.fillRect(cx - r, cy - r, 2 * r, 2 * r);
    }
    // Remove actual edge pixels so the floor shows through a torn corner and nicks.
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = '#000';
    const tip = 10 + random() * 19;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(tip * 1.8, 0);
    g.lineTo(tip, 4); g.lineTo(tip * 0.62, 3); g.lineTo(0, tip); g.fill();
    const split = w * (0.24 + random() * 0.52);
    for (let i = -15; i < 16; i++) {
      g.fillRect(split + i, h - (16 - Math.abs(i)) * random(), 1, 18);
    }
    g.globalCompositeOperation = 'source-over';
  });
  const mat = new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 0.002, roughness: type === 'rubber' ? 0.73 : 0.98, alphaTest: 0.5 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), mat);
  mesh.rotation.order = 'YXZ';
  mesh.rotation.set(-Math.PI / 2, angle, 0);
  mesh.position.set(x, 0.006, z);
  mesh.receiveShadow = true;
  parent.add(mesh);
}
