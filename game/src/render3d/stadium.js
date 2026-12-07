// Solstice Bowl 3D stadium: pitch plane, two 3D goal cages, 3-tier stands, 1,500 crowd instances, and floodlights.
import * as THREE from 'three';
import { AD_BOARDS, PITCH } from '../config.js';
import { createRng } from '../random.js';
import {
  buildAdBoardTexture,
  buildFlareTexture,
  buildNetTexture,
  buildPitchTexture,
  buildSkyTexture,
} from './textures.js';

function createGoalCage(sideX, netMat) {
  const group = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25, metalness: 0.1 });
  const hw = PITCH.goalW * 0.5;
  const h = PITCH.goalH;
  const d = PITCH.goalD * sideX;

  const postGeo = new THREE.CylinderGeometry(0.28, 0.28, h, 12);
  for (const sz of [-hw, hw]) {
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.set(0, h * 0.5, sz);
    post.castShadow = true;
    group.add(post);

    const backPost = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, h, 8), postMat);
    backPost.position.set(d, h * 0.5, sz);
    group.add(backPost);

    const sideBar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, Math.abs(d), 8), postMat);
    sideBar.rotation.z = Math.PI * 0.5;
    sideBar.position.set(d * 0.5, h, sz);
    group.add(sideBar);
  }

  const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, PITCH.goalW + 0.5, 12), postMat);
  crossbar.rotation.x = Math.PI * 0.5;
  crossbar.position.set(0, h, 0);
  crossbar.castShadow = true;
  group.add(crossbar);

  const backBar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, PITCH.goalW, 8), postMat);
  backBar.rotation.x = Math.PI * 0.5;
  backBar.position.set(d, h, 0);
  group.add(backBar);

  // Nets (back, top, left side, right side)
  const backNet = new THREE.Mesh(new THREE.PlaneGeometry(PITCH.goalW, h), netMat);
  backNet.rotation.y = sideX > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
  backNet.position.set(d, h * 0.5, 0);
  group.add(backNet);

  const topNet = new THREE.Mesh(new THREE.PlaneGeometry(Math.abs(d), PITCH.goalW), netMat);
  topNet.rotation.x = Math.PI * 0.5;
  topNet.position.set(d * 0.5, h, 0);
  group.add(topNet);

  for (const sz of [-hw, hw]) {
    const sideNet = new THREE.Mesh(new THREE.PlaneGeometry(Math.abs(d), h), netMat);
    sideNet.position.set(d * 0.5, h * 0.5, sz);
    group.add(sideNet);
  }

  group.position.set(sideX * PITCH.halfL, 0, 0);
  return group;
}

export function createStadium(scene) {
  // Sky dome
  const skyGeo = new THREE.SphereGeometry(260, 28, 16);
  const skyMat = new THREE.MeshBasicMaterial({ map: buildSkyTexture(), side: THREE.BackSide, fog: false });
  scene.add(new THREE.Mesh(skyGeo, skyMat));

  // Pitch + apron plane
  const pitchTex = buildPitchTexture();
  const pitchMat = new THREE.MeshStandardMaterial({ map: pitchTex, roughness: 0.9, metalness: 0.0 });
  const pitchMesh = new THREE.Mesh(new THREE.PlaneGeometry(120, 80), pitchMat);
  pitchMesh.rotation.x = -Math.PI * 0.5;
  pitchMesh.receiveShadow = true;
  scene.add(pitchMesh);

  // Two 3D goals
  const netMat = new THREE.MeshBasicMaterial({
    map: buildNetTexture(),
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  scene.add(createGoalCage(-1, netMat));
  scene.add(createGoalCage(1, netMat));

  // Perimeter ad boards along far touchline & both goal ends
  for (let i = 0; i < 8; i += 1) {
    const board = AD_BOARDS[i % AD_BOARDS.length];
    const bMat = new THREE.MeshBasicMaterial({ map: buildAdBoardTexture(board.label, board.accent) });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(12.2, 1.35, 0.4), bMat);
    mesh.position.set(-43.75 + i * 12.5, 0.7, -34.6);
    scene.add(mesh);
  }
  for (const side of [-1, 1]) {
    for (let j = 0; j < 4; j += 1) {
      const zPos = -24 + j * 16;
      if (Math.abs(zPos) < 9) continue;
      const board = AD_BOARDS[(j + (side > 0 ? 2 : 0)) % AD_BOARDS.length];
      const bMat = new THREE.MeshBasicMaterial({ map: buildAdBoardTexture(board.label, board.accent) });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.35, 13.5), bMat);
      mesh.position.set(side * 54.5, 0.7, zPos);
      scene.add(mesh);
    }
  }

  // 3-tier stands (far side + left & right goal ends)
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x243044, roughness: 0.85 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x162032, roughness: 0.65 });
  const trimMat = new THREE.MeshBasicMaterial({ color: 0xffc857 });

  for (let t = 0; t < 3; t += 1) {
    const tierFar = new THREE.Mesh(new THREE.BoxGeometry(122, 3.6, 7.2), concreteMat);
    tierFar.position.set(0, 1.8 + t * 3.4, -39.5 - t * 6.8);
    tierFar.receiveShadow = true;
    scene.add(tierFar);

    for (const side of [-1, 1]) {
      const tierEnd = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.4, 72 + t * 8), concreteMat);
      tierEnd.position.set(side * (59.5 + t * 6.5), 1.7 + t * 3.2, -4);
      tierEnd.receiveShadow = true;
      scene.add(tierEnd);
    }
  }

  // Far stand overhang canopy + warm trim
  const roof = new THREE.Mesh(new THREE.BoxGeometry(124, 0.8, 16), roofMat);
  roof.position.set(0, 19.5, -49);
  scene.add(roof);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(124, 0.45, 0.45), trimMat);
  trim.position.set(0, 19.1, -41.1);
  scene.add(trim);

  // 4 Floodlight towers + additive flares
  const towerMat = new THREE.MeshStandardMaterial({ color: 0x3a4860, metalness: 0.4, roughness: 0.5 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff5d6 });
  const flareTex = buildFlareTexture();

  const corners = [
    [-58, -40],
    [58, -40],
    [-58, 38],
    [58, 38],
  ];
  for (const [tx, tz] of corners) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.0, 32, 8), towerMat);
    pole.position.set(tx, 16, tz);
    scene.add(pole);

    const bank = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.8, 1.2), headMat);
    bank.position.set(tx, 31.5, tz);
    bank.lookAt(0, 0, 0);
    scene.add(bank);

    const spriteMat = new THREE.SpriteMaterial({
      map: flareTex,
      color: 0xffe4a8,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const flare = new THREE.Sprite(spriteMat);
    flare.position.set(tx * 0.96, 31.5, tz * 0.96);
    flare.scale.set(16, 16, 1);
    scene.add(flare);
  }

  // Stylized InstancedMesh spectators (~1,440 seats) + scarves
  const rng = createRng(404);
  const seats = [];
  for (let row = 0; row < 6; row += 1) {
    const y = 3.8 + row * 1.75;
    const z = -37.2 - row * 3.3;
    for (let col = 0; col < 110; col += 1) {
      const x = -54 + col * 0.99 + rng.range(-0.18, 0.18);
      const isAwayBlock = x > 22 && x < 42;
      seats.push({ x, y, z, away: isAwayBlock, phase: rng.range(0, Math.PI * 2) });
    }
  }
  for (const side of [-1, 1]) {
    for (let row = 0; row < 5; row += 1) {
      const x = side * (57.5 + row * 3.1);
      const y = 3.6 + row * 1.65;
      for (let col = 0; col < 58; col += 1) {
        const z = -34 + col * 1.18 + rng.range(-0.15, 0.15);
        seats.push({ x, y, z, away: side > 0 && row > 2, phase: rng.range(0, Math.PI * 2) });
      }
    }
  }

  const bodyGeo = new THREE.BoxGeometry(0.62, 1.05, 0.5);
  const bodyMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const crowdMesh = new THREE.InstancedMesh(bodyGeo, bodyMat, seats.length);

  const scarfGeo = new THREE.BoxGeometry(0.75, 0.24, 0.2);
  const scarfMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const scarfMesh = new THREE.InstancedMesh(scarfGeo, scarfMat, seats.length);

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const homePalette = [0xe84b15, 0xff9f1c, 0xffd166, 0x2b3648, 0xf4f7fb];
  const awayPalette = [0xf7faff, 0x164682, 0x3b82f6];

  seats.forEach((s, idx) => {
    dummy.position.set(s.x, s.y, s.z);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    crowdMesh.setMatrixAt(idx, dummy.matrix);
    const pal = s.away ? awayPalette : homePalette;
    color.setHex(pal[Math.floor(rng.next() * pal.length)]);
    crowdMesh.setColorAt(idx, color);

    dummy.position.set(s.x, s.y + 0.72, s.z);
    dummy.scale.set(1, 0.01, 1);
    dummy.updateMatrix();
    scarfMesh.setMatrixAt(idx, dummy.matrix);
    color.setHex(s.away ? 0x60a5fa : 0xffb703);
    scarfMesh.setColorAt(idx, color);
  });
  crowdMesh.instanceMatrix.needsUpdate = true;
  if (crowdMesh.instanceColor) crowdMesh.instanceColor.needsUpdate = true;
  scarfMesh.instanceMatrix.needsUpdate = true;
  if (scarfMesh.instanceColor) scarfMesh.instanceColor.needsUpdate = true;
  scene.add(crowdMesh);
  scene.add(scarfMesh);

  return {
    updateCrowd(crowdState) {
      const ex = crowdState.excitement;
      const wp = crowdState.wavePhase;
      for (let i = 0; i < seats.length; i += 1) {
        const s = seats[i];
        const hop = Math.max(0, Math.sin(wp + s.phase)) * (0.08 + ex * 0.75);
        dummy.position.set(s.x, s.y + hop, s.z);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        crowdMesh.setMatrixAt(i, dummy.matrix);

        const scarfShow = ex > 0.48 && (i % 3 === 0 || ex > 0.8) ? 1 : 0.01;
        dummy.position.set(s.x, s.y + hop + 0.78, s.z);
        dummy.scale.set(1, scarfShow, 1);
        dummy.updateMatrix();
        scarfMesh.setMatrixAt(i, dummy.matrix);
      }
      crowdMesh.instanceMatrix.needsUpdate = true;
      scarfMesh.instanceMatrix.needsUpdate = true;
    },
  };
}
