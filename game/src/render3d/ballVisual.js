// 3D soccer ball, crisp ground shadow, vertical height tether, gold airborne halo, and 2x landing target ring.
import * as THREE from 'three';
import { BALL_CFG } from '../config.js';
import { predictLandingSpot } from '../ball3d.js';
import { buildBallTexture, buildFlareTexture } from './textures.js';

export function createBallLayer(scene) {
  const ballMat = new THREE.MeshStandardMaterial({
    map: buildBallTexture(),
    roughness: 0.32,
    metalness: 0.05,
    emissive: 0x332200,
    emissiveIntensity: 0.18,
  });
  const ballMesh = new THREE.Mesh(new THREE.SphereGeometry(BALL_CFG.radius * 1.12, 18, 14), ballMat);
  ballMesh.castShadow = true;
  scene.add(ballMesh);

  // Gold emissive halo sprite around ball when 2x airborne feed or volley shot is live
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: buildFlareTexture(),
      color: 0xffcc44,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  halo.scale.set(3.4, 3.4, 1);
  scene.add(halo);

  // Sharp dark ground shadow directly below ball
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.68, 18),
    new THREE.MeshBasicMaterial({ color: 0x050a08, transparent: true, opacity: 0.68, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI * 0.5;
  shadow.position.y = 0.035;
  scene.add(shadow);

  // Vertical height tether line proving ball lift in still frames
  const tetherGeom = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0.05, 0),
    new THREE.Vector3(0, 1.0, 0),
  ]);
  const tetherMat = new THREE.LineBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.72 });
  const tether = new THREE.Line(tetherGeom, tetherMat);
  scene.add(tether);

  // Pulsing gold 2x target landing zone ring
  const landGroup = new THREE.Group();
  const outerRing = new THREE.Mesh(
    new THREE.RingGeometry(1.5, 2.05, 28),
    new THREE.MeshBasicMaterial({ color: 0xffd166, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }),
  );
  outerRing.rotation.x = -Math.PI * 0.5;
  const innerDisc = new THREE.Mesh(
    new THREE.CircleGeometry(1.45, 24),
    new THREE.MeshBasicMaterial({ color: 0xffb703, transparent: true, opacity: 0.24, depthWrite: false }),
  );
  innerDisc.rotation.x = -Math.PI * 0.5;
  landGroup.add(outerRing, innerDisc);
  landGroup.position.y = 0.05;
  landGroup.visible = false;
  scene.add(landGroup);

  return {
    update(world) {
      const { ball } = world;
      ballMesh.position.set(ball.x, ball.y, ball.z);
      ballMesh.rotation.z -= ball.vx * 0.03;
      ballMesh.rotation.x += ball.vz * 0.03;

      const isGold = ball.airborneFeed || ball.isVolleyShot;
      ballMat.emissiveIntensity = isGold ? 0.32 : 0.12;
      halo.position.copy(ballMesh.position);
      halo.material.opacity = ball.isVolleyShot ? 0.48 : ball.airborneFeed ? 0.42 : 0;
      const haloScale = ball.isVolleyShot ? 2.9 : 2.4;
      halo.scale.set(haloScale, haloScale, 1);

      shadow.position.set(ball.x, 0.035, ball.z);
      const shadowSize = Math.max(0.58, 1.0 - ball.y * 0.06);
      shadow.scale.set(shadowSize, shadowSize, 1);

      if (ball.y > 0.95) {
        tether.visible = true;
        const pos = tetherGeom.attributes.position;
        pos.setXYZ(0, ball.x, 0.06, ball.z);
        pos.setXYZ(1, ball.x, ball.y - BALL_CFG.radius, ball.z);
        pos.needsUpdate = true;
      } else {
        tether.visible = false;
      }

      if (ball.airborneFeed && ball.bounceCount === 0) {
        const land = predictLandingSpot(ball);
        landGroup.visible = true;
        landGroup.position.set(land.x, 0.05, land.z);
        const pulse = 1 + Math.sin(world.simTime * 10) * 0.1;
        landGroup.scale.set(pulse, 1, pulse);
      } else {
        landGroup.visible = false;
      }
    },
  };
}
