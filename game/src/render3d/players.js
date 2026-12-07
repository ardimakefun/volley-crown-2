// Articulated stylized 3D player rigs, side-volley/dive poses, ground rings, and stamina arcs.
import * as THREE from 'three';
import { TEAMS } from '../config.js';
import { isPlayerTired } from '../stamina.js';
import { buildJerseyTexture } from './textures.js';

function createPlayerRig(player) {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const team = TEAMS[player.team];
  const isKeeper = player.role === 'GK';
  const jerseyMat = new THREE.MeshStandardMaterial({
    map: buildJerseyTexture(player.team, player.number, isKeeper),
    roughness: 0.55,
  });
  const shortsMat = new THREE.MeshStandardMaterial({ color: team.shorts, roughness: 0.7 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c29b, roughness: 0.65 });
  const hairMat = new THREE.MeshStandardMaterial({
    color: player.number % 3 === 0 ? 0x1e1b18 : player.number % 2 === 0 ? 0x5c3a21 : 0xb88644,
    roughness: 0.8,
  });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.5 });

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.05, 0.56), jerseyMat);
  torso.position.y = 1.45;
  torso.castShadow = true;
  bodyPivot.add(torso);

  // Shorts
  const shorts = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.42, 0.54), shortsMat);
  shorts.position.y = 0.82;
  shorts.castShadow = true;
  bodyPivot.add(shorts);

  // Head + hair cap
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), skinMat);
  head.position.y = 2.26;
  head.castShadow = true;
  bodyPivot.add(head);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.37, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), hairMat);
  cap.position.y = 2.29;
  bodyPivot.add(cap);

  // Arms
  function makeArm(zSign) {
    const pivot = new THREE.Group();
    pivot.position.set(0, 1.85, zSign * 0.62);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.78, 0.28), jerseyMat);
    arm.position.y = -0.32;
    arm.castShadow = true;
    pivot.add(arm);
    bodyPivot.add(pivot);
    return pivot;
  }
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Legs + boots
  function makeLeg(zSign) {
    const pivot = new THREE.Group();
    pivot.position.set(0, 0.72, zSign * 0.24);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.68, 0.3), skinMat);
    leg.position.y = -0.34;
    leg.castShadow = true;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.32), bootMat);
    boot.position.set(0.06, -0.66, 0);
    pivot.add(leg, boot);
    bodyPivot.add(pivot);
    return pivot;
  }
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // Ground shadow disc
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.75, 16),
    new THREE.MeshBasicMaterial({ color: 0x050b08, transparent: true, opacity: 0.42, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI * 0.5;
  shadow.position.y = 0.03;
  root.add(shadow);

  // Active controlled player yellow ring
  const activeRing = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.24, 24),
    new THREE.MeshBasicMaterial({ color: 0xffe042, side: THREE.DoubleSide, transparent: true, opacity: 0.95 }),
  );
  activeRing.rotation.x = -Math.PI * 0.5;
  activeRing.position.y = 0.05;
  root.add(activeRing);

  // Bold red PRESS ring
  const pressRing = new THREE.Mesh(
    new THREE.RingGeometry(1.45, 1.92, 28),
    new THREE.MeshBasicMaterial({ color: 0xff2e43, side: THREE.DoubleSide, transparent: true, opacity: 0.88 }),
  );
  pressRing.rotation.x = -Math.PI * 0.5;
  pressRing.position.y = 0.06;
  root.add(pressRing);

  // Subtle stamina arc under player
  const stamMat = new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide });
  const stamRing = new THREE.Mesh(new THREE.RingGeometry(0.78, 0.92, 20, 1, 0, Math.PI * 1.4), stamMat);
  stamRing.rotation.x = -Math.PI * 0.5;
  stamRing.position.y = 0.045;
  root.add(stamRing);

  return {
    root,
    bodyPivot,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    shadow,
    activeRing,
    pressRing,
    stamRing,
    stamMat,
  };
}

export function createPlayersLayer(scene, players) {
  const rigs = new Map();
  for (const p of players) {
    const rig = createPlayerRig(p);
    scene.add(rig.root);
    rigs.set(p.id, rig);
  }

  return {
    update(world) {
      const t = world.simTime;
      for (const p of world.players) {
        const rig = rigs.get(p.id);
        if (!rig) continue;

        rig.root.position.set(p.x, 0, p.z);
        rig.bodyPivot.position.y = p.y;
        rig.bodyPivot.rotation.set(0, -p.facing, 0);

        const speed = Math.hypot(p.vx, p.vz);
        const stride = speed > 0.6 ? Math.sin(t * 14 + p.id) * 0.65 : 0;
        rig.leftLeg.rotation.z = stride;
        rig.rightLeg.rotation.z = -stride;
        rig.leftArm.rotation.z = -stride * 0.7;
        rig.rightArm.rotation.z = stride * 0.7;

        if (p.pose === 'volley') {
          // Dramatic mid-air horizontal side-volley pose
          rig.bodyPivot.rotation.x = -0.95;
          rig.bodyPivot.rotation.z = -0.25;
          rig.rightLeg.rotation.z = 1.15;
          rig.leftLeg.rotation.z = -0.55;
          rig.leftArm.rotation.x = -0.9;
          rig.rightArm.rotation.x = 0.9;
        } else if (p.pose === 'header') {
          rig.bodyPivot.rotation.z = -0.78;
          rig.leftArm.rotation.z = -0.8;
          rig.rightArm.rotation.z = -0.8;
        } else if (p.pose === 'dive') {
          rig.bodyPivot.rotation.x = 1.25;
          rig.leftArm.rotation.z = 1.6;
          rig.rightArm.rotation.z = 1.6;
        } else if (p.pose === 'kick') {
          rig.rightLeg.rotation.z = 0.95;
          rig.leftArm.rotation.z = 0.6;
        } else if (p.pose === 'tackle') {
          rig.bodyPivot.rotation.z = 0.55;
          rig.rightLeg.rotation.z = 1.1;
        } else if (p.pose === 'celebrate') {
          rig.leftArm.rotation.z = 2.6;
          rig.rightArm.rotation.z = 2.6;
          rig.bodyPivot.position.y = Math.abs(Math.sin(t * 7 + p.id)) * 0.45;
        } else if (p.pose === 'slump') {
          rig.bodyPivot.rotation.z = -0.32;
        }

        const shadowScale = Math.max(0.55, 1 - p.y * 0.14);
        rig.shadow.scale.set(shadowScale, shadowScale, 1);

        rig.activeRing.visible = p.id === world.activePlayerId && world.match.phase !== 'fulltime';
        rig.pressRing.visible = p.pressing && world.match.phase === 'play';

        const frac = Math.max(0.05, p.stamina / 100);
        rig.stamRing.scale.set(1, 1, 1);
        rig.stamMat.color.setHex(isPlayerTired(p) ? 0xef4444 : frac < 0.5 ? 0xf59e0b : 0x22c55e);
        rig.stamRing.visible = world.match.phase === 'play';
      }
    },
  };
}
