// 3D VFX: lofted cross arc ribbon, fiery volley shot trail, impact ring, stand flashes, and confetti.
import * as THREE from 'three';
import { createRng } from '../random.js';
import { buildFlareTexture } from './textures.js';

export function createFxLayer(scene) {
  const flareTex = buildFlareTexture();

  // Incoming lofted pass arc beads (up to 19 points)
  const arcCount = 19;
  const arcGeo = new THREE.SphereGeometry(0.24, 8, 8);
  const arcMat = new THREE.MeshBasicMaterial({ color: 0xffdf78, transparent: true, opacity: 0.88 });
  const arcMesh = new THREE.InstancedMesh(arcGeo, arcMat, arcCount);
  scene.add(arcMesh);

  // Tapering fiery shot/pass trail beads (up to 24 points)
  const trailCount = 24;
  const trailGeo = new THREE.SphereGeometry(0.46, 10, 8);
  const trailMat = new THREE.MeshBasicMaterial({
    color: 0xff8c1a,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const trailMesh = new THREE.InstancedMesh(trailGeo, trailMat, trailCount);
  scene.add(trailMesh);

  // Golden volley impact shockwave ring
  const shockRing = new THREE.Mesh(
    new THREE.RingGeometry(0.8, 1.35, 32),
    new THREE.MeshBasicMaterial({ color: 0xffd166, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }),
  );
  shockRing.visible = false;
  scene.add(shockRing);

  // Crowd camera flash sprites
  const flashSprites = [];
  for (let i = 0; i < 18; i += 1) {
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: flareTex,
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    sp.scale.set(4.5, 4.5, 1);
    scene.add(sp);
    flashSprites.push(sp);
  }

  // Golden celebration confetti particles
  const rng = createRng(99);
  const confCount = 120;
  const confGeo = new THREE.PlaneGeometry(0.45, 0.25);
  const confMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  const confMesh = new THREE.InstancedMesh(confGeo, confMat, confCount);
  const confSeeds = Array.from({ length: confCount }, () => ({
    x: rng.range(-50, 50),
    y: rng.range(4, 20),
    z: rng.range(-48, 22),
    speed: rng.range(1.5, 4.5),
    phase: rng.range(0, Math.PI * 2),
    color: rng.next() > 0.35 ? 0xffd166 : 0xe84b15,
  }));
  const cColor = new THREE.Color();
  confSeeds.forEach((c, idx) => {
    cColor.setHex(c.color);
    confMesh.setColorAt(idx, cColor);
  });
  if (confMesh.instanceColor) confMesh.instanceColor.needsUpdate = true;
  confMesh.visible = false;
  scene.add(confMesh);

  const dummy = new THREE.Object3D();

  return {
    update(world) {
      const { ball, crowd } = world;

      // Cross ribbon arc
      const arcPts = ball.crossArcPoints ?? [];
      for (let i = 0; i < arcCount; i += 1) {
        if (i < arcPts.length && (ball.airborneFeed || ball.isVolleyShot)) {
          const p = arcPts[i];
          const s = 0.65 + Math.sin((i / arcCount) * Math.PI) * 0.7;
          dummy.position.set(p.x, p.y, p.z);
          dummy.scale.set(s, s, s);
        } else {
          dummy.position.set(0, -50, 0);
          dummy.scale.set(0.01, 0.01, 0.01);
        }
        dummy.updateMatrix();
        arcMesh.setMatrixAt(i, dummy.matrix);
      }
      arcMesh.instanceMatrix.needsUpdate = true;

      // Ball trail
      const trail = ball.trail ?? [];
      for (let i = 0; i < trailCount; i += 1) {
        if (i < trail.length) {
          const p = trail[i];
          const frac = (i + 1) / trail.length;
          const s = (ball.isVolleyShot ? 1.25 : 0.7) * frac;
          dummy.position.set(p.x, p.y, p.z);
          dummy.scale.set(s, s, s);
        } else {
          dummy.position.set(0, -50, 0);
          dummy.scale.set(0.01, 0.01, 0.01);
        }
        dummy.updateMatrix();
        trailMesh.setMatrixAt(i, dummy.matrix);
      }
      trailMesh.instanceMatrix.needsUpdate = true;

      // Volley impact shockwave (compact crisp horizontal boot-burst ring, never obscures striker)
      if (ball.isVolleyShot && ball.shotOrigin && ball.shotOrigin.t < 0.55) {
        shockRing.visible = true;
        shockRing.position.set(ball.shotOrigin.x, ball.shotOrigin.y, ball.shotOrigin.z);
        shockRing.rotation.set(Math.PI * 0.5, 0, 0);
        const grow = 0.75 + ball.shotOrigin.t * 2.0;
        shockRing.scale.set(grow, grow, grow);
        shockRing.material.opacity = Math.max(0, 0.75 - ball.shotOrigin.t * 1.4);
      } else {
        shockRing.visible = false;
      }

      // Flashes
      for (let i = 0; i < flashSprites.length; i += 1) {
        const f = crowd.flashes[i];
        const sp = flashSprites[i];
        if (f) {
          sp.position.set(f.x, f.y, f.z);
          sp.material.opacity = Math.min(1, f.life * 3.5);
        } else {
          sp.material.opacity = 0;
        }
      }

      // Confetti during goal celebration or full-time
      const showConfetti = crowd.confettiTimer > 0 || world.match.phase === 'fulltime';
      confMesh.visible = showConfetti;
      if (showConfetti) {
        for (let i = 0; i < confCount; i += 1) {
          const c = confSeeds[i];
          const y = ((c.y - world.simTime * c.speed) % 18 + 18) % 18 + 1;
          dummy.position.set(c.x + Math.sin(world.simTime * 2 + c.phase) * 1.5, y, c.z);
          dummy.rotation.set(world.simTime * 3 + c.phase, world.simTime * 2, c.phase);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          confMesh.setMatrixAt(i, dummy.matrix);
        }
        confMesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
