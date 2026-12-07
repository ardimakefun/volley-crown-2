// Procedural CanvasTextures for pitch turf+markings, sky dome, kits, nets, ball, ad boards, and flares.
import * as THREE from 'three';
import { PITCH, TEAMS } from '../config.js';
import { createRng } from '../random.js';

export function buildPitchTexture() {
  const w = 2048;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  const apronL = 120;
  const apronW = 80;
  const toX = (wx) => ((wx + apronL * 0.5) / apronL) * w;
  const toY = (wz) => ((wz + apronW * 0.5) / apronW) * h;

  // Outer track/apron
  ctx.fillStyle = '#153A26';
  ctx.fillRect(0, 0, w, h);

  // Pitch mowed stripes
  const px0 = toX(-PITCH.halfL);
  const py0 = toY(-PITCH.halfW);
  const pw = toX(PITCH.halfL) - px0;
  const ph = toY(PITCH.halfW) - py0;
  const stripes = 18;
  const sw = pw / stripes;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#1F7A3E' : '#268C48';
    ctx.fillRect(px0 + i * sw, py0, sw + 1, ph);
  }

  // Deterministic grass micro-grain
  const rng = createRng(77);
  for (let i = 0; i < 6500; i += 1) {
    const gx = rng.range(px0, px0 + pw);
    const gy = rng.range(py0, py0 + ph);
    ctx.fillStyle = rng.next() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.04)';
    ctx.fillRect(gx, gy, 3, 2);
  }

  // Crisp baked white markings (zero z-fighting)
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.94)';
  ctx.fillStyle = 'rgba(248, 250, 252, 0.94)';
  ctx.lineWidth = 5;

  // Touchlines & goal lines
  ctx.strokeRect(px0, py0, pw, ph);

  // Halfway line & centre circle
  const cx = toX(0);
  const cy = toY(0);
  ctx.beginPath();
  ctx.moveTo(cx, py0);
  ctx.lineTo(cx, py0 + ph);
  ctx.stroke();

  const crx = (PITCH.circleR / apronL) * w;
  const cry = (PITCH.circleR / apronW) * h;
  ctx.beginPath();
  ctx.ellipse(cx, cy, crx, cry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 6, 0, Math.PI * 2);
  ctx.fill();

  // Penalty areas, 6-yard boxes, spots, and arcs
  for (const side of [-1, 1]) {
    const gx = toX(side * PITCH.halfL);
    const boxEdge = toX(side * (PITCH.halfL - PITCH.boxL));
    const sixEdge = toX(side * (PITCH.halfL - PITCH.sixL));
    const boxTop = toY(-PITCH.boxW * 0.5);
    const boxBot = toY(PITCH.boxW * 0.5);
    const sixTop = toY(-PITCH.sixW * 0.5);
    const sixBot = toY(PITCH.sixW * 0.5);

    ctx.strokeRect(Math.min(gx, boxEdge), boxTop, Math.abs(boxEdge - gx), boxBot - boxTop);
    ctx.strokeRect(Math.min(gx, sixEdge), sixTop, Math.abs(sixEdge - gx), sixBot - sixTop);

    const spotX = toX(side * PITCH.penaltySpotX);
    ctx.beginPath();
    ctx.arc(spotX, cy, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    if (side < 0) ctx.ellipse(spotX, cy, crx, cry, 0, -0.68, 0.68);
    else ctx.ellipse(spotX, cy, crx, cry, 0, Math.PI - 0.68, Math.PI + 0.68);
    ctx.stroke();
  }

  // Corner arcs
  const cRad = (2.1 / apronL) * w;
  const corners = [
    [px0, py0, 0, Math.PI * 0.5],
    [px0 + pw, py0, Math.PI * 0.5, Math.PI],
    [px0 + pw, py0 + ph, Math.PI, Math.PI * 1.5],
    [px0, py0 + ph, Math.PI * 1.5, Math.PI * 2],
  ];
  for (const [x, y, a0, a1] of corners) {
    ctx.beginPath();
    ctx.arc(x, y, cRad, a0, a1);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function buildSkyTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#0D1E36');
  grad.addColorStop(0.32, '#1E3A5F');
  grad.addColorStop(0.56, '#7C434E');
  grad.addColorStop(0.72, '#D97B48');
  grad.addColorStop(0.84, '#FFD27D');
  grad.addColorStop(1.0, '#1A2D24');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Warm dusk sun glow near right horizon
  const sun = ctx.createRadialGradient(340, 178, 4, 340, 178, 95);
  sun.addColorStop(0, 'rgba(255, 248, 210, 0.95)');
  sun.addColorStop(0.3, 'rgba(255, 198, 102, 0.55)');
  sun.addColorStop(1, 'rgba(255, 140, 60, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, 512, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildJerseyTexture(teamKey, number, isKeeper) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const team = TEAMS[teamKey];
  const shirt = isKeeper ? team.gkShirt : team.primary;

  ctx.fillStyle = shirt;
  ctx.fillRect(0, 0, 128, 128);

  if (!isKeeper && teamKey === 'away') {
    // Diagonal cobalt sash for Fjord Vale
    ctx.fillStyle = team.trim;
    ctx.beginPath();
    ctx.moveTo(0, 18);
    ctx.lineTo(128, 110);
    ctx.lineTo(128, 128);
    ctx.lineTo(96, 128);
    ctx.lineTo(0, 52);
    ctx.closePath();
    ctx.fill();
  } else {
    // Sunlit gold shoulder band for Solar Crest / GK collar
    ctx.fillStyle = team.trim;
    ctx.fillRect(0, 0, 128, 22);
  }

  ctx.font = '900 54px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#0F1622';
  ctx.fillStyle = teamKey === 'away' && !isKeeper ? '#102A4C' : '#FFFFFF';
  const text = String(number);
  ctx.strokeText(text, 64, 72);
  ctx.fillText(text, 64, 72);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildNetTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 64, 64);
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.72)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 64; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 64);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(64, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 3);
  return tex;
}

export function buildBallTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#182234';
  const patches = [
    [32, 32], [96, 32], [160, 32], [224, 32],
    [64, 92], [128, 92], [192, 92],
  ];
  for (const [px, py] of patches) {
    ctx.beginPath();
    ctx.arc(px, py, 14, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 64);
  ctx.lineTo(256, 64);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildAdBoardTexture(label, accent) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 48;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#101826';
  ctx.fillRect(0, 0, 256, 48);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 10, 48);
  ctx.fillRect(246, 0, 10, 48);
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '800 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 25);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildFlareTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,255,240,1)');
  g.addColorStop(0.28, 'rgba(255,214,120,0.65)');
  g.addColorStop(1, 'rgba(255,180,80,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
