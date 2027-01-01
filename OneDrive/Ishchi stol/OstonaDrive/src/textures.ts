import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(c: HTMLCanvasElement, repeatX = 1, repeatY = 1, isColor = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/** Realistic Khorezm village ground (warm steppe soil + patches of green grass) */
export function createGroundTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#a8946e';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle noise speckles & dusty patches
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = Math.random() * 3.5 + 0.8;
    const p = Math.random();
    if (p < 0.35) ctx.fillStyle = 'rgba(130, 128, 76, 0.25)';
    else if (p < 0.65) ctx.fillStyle = 'rgba(190, 168, 125, 0.28)';
    else ctx.fillStyle = 'rgba(110, 92, 62, 0.22)';
    ctx.fillRect(x, y, r, r);
  }
  // Soft larger organic patches
  for (let i = 0; i < 45; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const rad = Math.random() * 48 + 18;
    const g = ctx.createRadialGradient(x, y, 2, x, y, rad);
    if (Math.random() > 0.45) {
      g.addColorStop(0, 'rgba(98, 122, 62, 0.32)');
      g.addColorStop(1, 'rgba(98, 122, 62, 0)');
    } else {
      g.addColorStop(0, 'rgba(196, 174, 132, 0.28)');
      g.addColorStop(1, 'rgba(196, 174, 132, 0)');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  return finalizeTexture(c, 180, 180, true);
}

/** Realistic asphalt road texture with subtle grain, tire wear, and center dashed markings */
export function createAsphaltTexture(hasCenterLine = true): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#3c4047';
  ctx.fillRect(0, 0, 256, 256);

  // Aggregate stone speckle
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 42 + Math.floor(Math.random() * 42);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Edge dust shoulders
  const leftGrad = ctx.createLinearGradient(0, 0, 28, 0);
  leftGrad.addColorStop(0, 'rgba(155, 135, 98, 0.55)');
  leftGrad.addColorStop(1, 'rgba(155, 135, 98, 0)');
  ctx.fillStyle = leftGrad;
  ctx.fillRect(0, 0, 28, 256);

  const rightGrad = ctx.createLinearGradient(228, 0, 256, 0);
  rightGrad.addColorStop(0, 'rgba(155, 135, 98, 0)');
  rightGrad.addColorStop(1, 'rgba(155, 135, 98, 0.55)');
  ctx.fillStyle = rightGrad;
  ctx.fillRect(228, 0, 28, 256);

  // Subtle tire track darkening
  ctx.fillStyle = 'rgba(20, 22, 26, 0.22)';
  ctx.fillRect(62, 0, 28, 256);
  ctx.fillRect(166, 0, 28, 256);

  if (hasCenterLine) {
    ctx.fillStyle = 'rgba(240, 240, 235, 0.72)';
    ctx.fillRect(124, 18, 8, 92);
    ctx.fillRect(124, 146, 8, 92);
    // Thin white side lines
    ctx.fillStyle = 'rgba(235, 235, 230, 0.38)';
    ctx.fillRect(16, 0, 4, 256);
    ctx.fillRect(236, 0, 4, 256);
  }

  return finalizeTexture(c, 1, 1, true);
}

/** Packed dirt / gravel mahalla road texture */
export function createDirtRoadTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#8b7960';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3800; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 90 + Math.floor(Math.random() * 75);
    ctx.fillStyle = `rgb(${v},${Math.floor(v * 0.87)},${Math.floor(v * 0.7)})`;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.fillStyle = 'rgba(70, 58, 44, 0.25)';
  ctx.fillRect(58, 0, 32, 256);
  ctx.fillRect(166, 0, 32, 256);
  return finalizeTexture(c, 1, 1, true);
}

/** Brick / plaster wall texture for Khorezm houses */
export function createWallTexture(baseHex: string, brickPattern = false): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  if (brickPattern) {
    ctx.strokeStyle = 'rgba(90, 70, 50, 0.28)';
    ctx.lineWidth = 2;
    for (let row = 0; row < 16; row++) {
      const y = row * 16;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
      const offset = row % 2 === 0 ? 0 : 16;
      for (let col = 0; col < 9; col++) {
        const x = col * 32 + offset;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 16);
        ctx.stroke();
      }
    }
  } else {
    for (let i = 0; i < 1600; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(60,45,30,0.07)';
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 6, 4);
    }
  }

  return finalizeTexture(c, 2, 1, true);
}

/** Authentic Uzbek (Xorazm 90) license plate texture */
export function createLicensePlateTexture(text = '90 O 777 AA'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 64);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 5;
  ctx.strokeRect(2, 2, 252, 60);
  // Divider after region 90
  ctx.beginPath();
  ctx.moveTo(56, 2);
  ctx.lineTo(56, 62);
  ctx.stroke();
  // Mini Uzbek flag stripe on right
  ctx.fillStyle = '#0099b5';
  ctx.fillRect(216, 10, 26, 11);
  ctx.fillStyle = '#ce1126';
  ctx.fillRect(216, 21, 26, 3);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(216, 24, 26, 10);
  ctx.fillStyle = '#ce1126';
  ctx.fillRect(216, 34, 26, 3);
  ctx.fillStyle = '#1eb53a';
  ctx.fillRect(216, 37, 26, 11);

  ctx.fillStyle = '#111827';
  ctx.font = 'bold 30px Arial, sans-serif';
  ctx.textBaseline = 'middle';
  const parts = text.split(' ');
  ctx.fillText(parts[0] || '90', 11, 34);
  ctx.font = 'bold 28px Arial, sans-serif';
  ctx.fillText(parts.slice(1).join(' ') || 'O 777 AA', 64, 34);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Signboard texture for Kasalxona, Ostonabobo, Uchastkavoy, Texnikum, etc. */
export function createSignTexture(title: string, subtitle: string, bg: string, fg: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 160);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 144);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 48px Segoe UI, Arial, sans-serif';
  ctx.fillText(title, 256, 62);
  ctx.font = 'bold 24px Segoe UI, Arial, sans-serif';
  ctx.fillText(subtitle, 256, 116);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Shimmering water texture for Ostona kanali */
export function createWaterTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const g = ctx.createLinearGradient(0, 0, 256, 256);
  g.addColorStop(0, '#1e5b70');
  g.addColorStop(0.5, '#2b7a8c');
  g.addColorStop(1, '#1a4c5e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = `rgba(180, 230, 240, ${Math.random() * 0.14})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, Math.random() * 34 + 10, 2);
  }
  return finalizeTexture(c, 2, 18, true);
}

/** Traditional Khorezm turquoise dome tile texture for Ostonabobo mausoleum */
export function createDomeTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#0e7c86';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) {
    ctx.strokeStyle = 'rgba(180, 245, 255, 0.25)';
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
    for (let x = 0; x < 256; x += 24) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(14, 158, 173, 0.35)' : 'rgba(6, 95, 107, 0.35)';
      ctx.fillRect(x + 2, y + 2, 20, 12);
    }
  }
  return finalizeTexture(c, 3, 2, true);
}
