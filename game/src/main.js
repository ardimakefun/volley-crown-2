// Entry module for VOLLEY CROWN 2 — static imports placed in gameplay-first order for dossier outline clarity.
import { STEP } from './config.js';
import { createRng } from './random.js';
import { createMatchState, PHASE_FULLTIME, PHASE_PAUSE, PHASE_TITLE } from './match.js';
import * as tactics from './tactics.js';
import * as volleyRule from './volleyRule.js';
import * as passing from './passing.js';
import * as pressing from './pressing.js';
import * as stamina from './stamina.js';
import * as shooting from './shooting.js';
import * as ball3d from './ball3d.js';
import * as teamAI from './teamAI.js';
import * as crowd from './crowd.js';
import * as camera from './camera.js';
import { bindControls, createInputController, samplePlayerIntent } from './input.js';
import { createSynthAudio } from './audio.js';
import { computeMatchStats, createWorld, stepWorld } from './world.js';
import { createSceneRenderer } from './render3d/scene.js';
import { renderHud2D } from './hud2d.js';
import { hitTestKickoffCard, renderFullTimeModal, renderKickoffCard, renderPauseOverlay } from './modals.js';
import { stageShot } from './shots.js';

// Keep references live so ES module tree-shaking never strips rule exports.
export const MODULES = {
  createMatchState,
  createRng,
  tactics,
  volleyRule,
  passing,
  pressing,
  stamina,
  shooting,
  ball3d,
  teamAI,
  crowd,
  camera,
};

const stageCanvas = document.getElementById('stage');
const hudCanvas = document.getElementById('hud');
const hudCtx = hudCanvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const shotParam = params.get('shot');
const seedParam = Number(params.get('seed') ?? '1') || 1;

const audio = shotParam ? null : createSynthAudio();
const world = createWorld(seedParam, audio);
const renderer3d = createSceneRenderer(stageCanvas, world);

function renderFrame() {
  renderer3d.render(world);
  hudCtx.clearRect(0, 0, 1280, 720);

  if (world.match.phase === PHASE_TITLE) {
    renderHud2D(hudCtx, world, renderer3d);
    renderKickoffCard(hudCtx, world);
  } else if (world.match.phase === PHASE_FULLTIME) {
    renderHud2D(hudCtx, world, renderer3d);
    renderFullTimeModal(hudCtx, world, computeMatchStats(world));
  } else {
    renderHud2D(hudCtx, world, renderer3d);
    if (world.match.phase === PHASE_PAUSE) renderPauseOverlay(hudCtx);
  }
}

if (shotParam) {
  stageShot(shotParam, world);
  renderFrame();
  window.__SHOT_READY = true;
  window.__SHOT_META = {
    shot: shotParam,
    phase: world.match.phase,
    half: world.match.half,
    score: `${world.match.stats.home.points}-${world.match.stats.away.points}`,
    ballY: Number(world.ball.y.toFixed(2)),
    scorers: world.match.scorers,
    stats: computeMatchStats(world),
  };
} else {
  const input = createInputController();
  bindControls(stageCanvas, input);

  stageCanvas.addEventListener('click', (e) => {
    if (world.match.phase === PHASE_TITLE) {
      const rect = stageCanvas.getBoundingClientRect();
      const cx = ((e.clientX - rect.left) / rect.width) * 1280;
      const cy = ((e.clientY - rect.top) / rect.height) * 720;
      const hit = hitTestKickoffCard(cx, cy);
      if (hit?.type === 'formation') {
        tactics.setFormation(world, 'home', hit.value);
      } else if (hit?.type === 'press') {
        tactics.setPressLevel(world, 'home', hit.value);
      } else {
        input.enterRequested = true;
      }
    } else if (world.match.phase === PHASE_FULLTIME) {
      input.enterRequested = true;
    }
  });

  let lastTs = performance.now();
  let acc = 0;

  function frame(now) {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;
    acc += dt;

    const pitchAim = renderer3d.screenToPitch(input.mouseX, input.mouseY);
    input.aimWorldX = pitchAim.x;
    input.aimWorldZ = pitchAim.z;

    while (acc >= STEP) {
      const intent = samplePlayerIntent(input, STEP);
      stepWorld(world, STEP, intent, false);
      acc -= STEP;
    }
    renderFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
