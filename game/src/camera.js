// Dynamic 3D broadcast camera rig + dramatic low 3/4 Volley Cam during 2x volley strikes.
import { TEAMS } from './config.js';

export function createCameraRig() {
  return {
    mode: 'broadcast',
    volleyTimer: 0,
    attackDir: 1,
    pos: { x: 0, y: 50, z: 70 },
    look: { x: 0, y: 0, z: -1.5 },
    fov: 43,
  };
}

export function snapCameraToBroadcast(camera) {
  camera.mode = 'broadcast';
  camera.volleyTimer = 0;
  camera.pos = { x: 0, y: 50, z: 70 };
  camera.look = { x: 0, y: 0, z: -1.5 };
  camera.fov = 43;
}

export function triggerVolleyCam(world, attackTeam) {
  world.camera.mode = 'volley';
  world.camera.volleyTimer = 1.15;
  world.camera.attackDir = TEAMS[attackTeam].attackDir;
}

export function updateCameraRig(camera, world, dt) {
  const { ball, match } = world;
  if (camera.mode === 'volley') {
    camera.volleyTimer -= dt;
    if (camera.volleyTimer <= 0 || match.phase === 'fulltime') {
      camera.mode = 'broadcast';
    }
  }

  let targetPos;
  let targetLook;
  let targetFov;

  if (camera.mode === 'volley' && match.phase !== 'title') {
    const dir = camera.attackDir;
    targetPos = { x: dir * 18, y: 11.5, z: 24.0 };
    targetLook = { x: dir * 39.5, y: 2.2, z: -0.5 };
    targetFov = 42;
  } else {
    const panX = match.phase === 'title' || match.phase === 'fulltime' ? 0 : ball.x * 0.06;
    targetPos = { x: panX, y: 50, z: 70 };
    targetLook = { x: panX * 0.4, y: 0, z: -1.5 };
    targetFov = 43;
  }

  const blend = Math.min(1, dt * 6.5);
  camera.pos.x += (targetPos.x - camera.pos.x) * blend;
  camera.pos.y += (targetPos.y - camera.pos.y) * blend;
  camera.pos.z += (targetPos.z - camera.pos.z) * blend;
  camera.look.x += (targetLook.x - camera.look.x) * blend;
  camera.look.y += (targetLook.y - camera.look.y) * blend;
  camera.look.z += (targetLook.z - camera.look.z) * blend;
  camera.fov += (targetFov - camera.fov) * blend;
}
