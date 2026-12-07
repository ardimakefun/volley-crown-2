// Three.js WebGL scene, golden-hour lighting, camera sync, and world-to-screen projection.
import * as THREE from 'three';
import { createBallLayer } from './ballVisual.js';
import { createFxLayer } from './fx.js';
import { createPlayersLayer } from './players.js';
import { createStadium } from './stadium.js';

export function createSceneRenderer(canvas, world) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(1);
  renderer.setSize(1280, 720, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x282738, 0.0022);

  const camera = new THREE.PerspectiveCamera(40, 1280 / 720, 0.5, 420);
  camera.position.set(0, 44, 58);
  camera.lookAt(0, 0, -2);

  // Golden-hour sun + cool sky hemisphere fill + warm back rim light
  const hemi = new THREE.HemisphereLight(0x8ec5fc, 0x264b36, 0.95);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffdfb0, 1.95);
  sun.position.set(45, 52, 34);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -65;
  sun.shadow.camera.right = 65;
  sun.shadow.camera.top = 48;
  sun.shadow.camera.bottom = -48;
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 170;
  sun.shadow.bias = -0.0005;
  scene.add(sun);

  const rim = new THREE.DirectionalLight(0xff9f5a, 0.65);
  rim.position.set(-40, 26, -55);
  scene.add(rim);

  const stadium = createStadium(scene);
  const playersLayer = createPlayersLayer(scene, world.players);
  const ballLayer = createBallLayer(scene);
  const fxLayer = createFxLayer(scene);

  const raycaster = new THREE.Raycaster();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hitPoint = new THREE.Vector3();
  const ndc = new THREE.Vector2();
  const projVec = new THREE.Vector3();

  return {
    render(w) {
      const rig = w.camera;
      camera.fov = rig.fov;
      camera.position.set(rig.pos.x, rig.pos.y, rig.pos.z);
      camera.lookAt(rig.look.x, rig.look.y, rig.look.z);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();

      stadium.updateCrowd(w.crowd);
      playersLayer.update(w);
      ballLayer.update(w);
      fxLayer.update(w);

      renderer.render(scene, camera);
    },
    screenToPitch(sx, sy) {
      ndc.set((sx / 1280) * 2 - 1, -(sy / 720) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      if (raycaster.ray.intersectPlane(groundPlane, hitPoint)) {
        return { x: hitPoint.x, z: hitPoint.z };
      }
      return { x: 0, z: 0 };
    },
    projectWorld(x, y, z) {
      projVec.set(x, y, z).project(camera);
      return {
        x: (projVec.x * 0.5 + 0.5) * 1280,
        y: (-projVec.y * 0.5 + 0.5) * 720,
        visible: projVec.z >= -1 && projVec.z <= 1,
      };
    },
  };
}
