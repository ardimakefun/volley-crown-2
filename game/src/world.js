// World state orchestrator combining physics, rules, AI, stamina, pressing, camera, and stats.
import { PITCH, ROSTER, RULES, TEAMS } from './config.js';
import { createRng } from './random.js';
import { createBallState, resolveGoalAndBounds, stepBallPhysics } from './ball3d.js';
import { createCameraRig, updateCameraRig } from './camera.js';
import { createCrowdState, triggerGoalWave, updateCrowdExcitement } from './crowd.js';
import {
  createMatchState,
  PHASE_FULLTIME,
  PHASE_GOAL,
  PHASE_PAUSE,
  PHASE_PLAY,
  PHASE_TITLE,
  recordGoal,
  resetKickoff,
  startRematch,
  stepMatchClock,
} from './match.js';
import { createTacticsState, cycleFormation, cyclePressLevel, setFormation } from './tactics.js';
import { checkPassCompletion, kickGroundPass, kickLoftedCross, pickPassReceiver } from './passing.js';
import { attemptPressTackle, evaluateDoubleTeam, updatePressRings } from './pressing.js';
import { chargeGroundShot, executeFirstTouchVolley } from './shooting.js';
import { movePlayerToward, stepTeamAI } from './teamAI.js';
import { awardGoalPoints, isVolleyEligible } from './volleyRule.js';

function createPlayers() {
  const list = [];
  let nextId = 0;
  for (const teamKey of ['home', 'away']) {
    ROSTER[teamKey].forEach((def, slotIndex) => {
      list.push({
        id: nextId++,
        team: teamKey,
        slotIndex,
        number: def.number,
        name: def.name,
        short: def.short,
        role: def.role,
        x: def.x,
        y: 0,
        z: def.z,
        vx: 0,
        vy: 0,
        vz: 0,
        facing: TEAMS[teamKey].attackDir > 0 ? 0 : Math.PI,
        stamina: 100,
        pose: 'idle',
        poseTimer: 0,
        pressing: false,
        tackleCooldown: 0,
        tackleImmunity: 0,
        doubleTeamTimer: 0,
      });
    });
  }
  return list;
}

export function createWorld(seed = 1, audio = null) {
  const world = {
    rng: createRng(seed),
    audio,
    match: createMatchState(),
    tactics: createTacticsState(),
    ball: createBallState(),
    players: createPlayers(),
    crowd: createCrowdState(),
    camera: createCameraRig(),
    activePlayerId: 6,
    carrierId: null,
    carrierTeam: 'home',
    simTime: 0,
  };
  resetKickoff(world, 'home');
  return world;
}

export function getActivePlayer(world) {
  return world.players.find((p) => p.id === world.activePlayerId) ?? world.players[6];
}

function updateActivePlayerSelection(world, intent) {
  const homeField = world.players.filter((p) => p.team === 'home' && p.role !== 'GK');
  if (intent.switchPlayer) {
    const sorted = [...homeField].sort(
      (a, b) =>
        Math.hypot(a.x - world.ball.x, a.z - world.ball.z) -
        Math.hypot(b.x - world.ball.x, b.z - world.ball.z),
    );
    const next = sorted.find((p) => p.id !== world.activePlayerId) ?? sorted[0];
    if (next) world.activePlayerId = next.id;
  } else if (world.carrierTeam === 'home' && world.carrierId !== null) {
    const carrier = world.players.find((p) => p.id === world.carrierId);
    if (carrier && carrier.role !== 'GK') world.activePlayerId = carrier.id;
  }
}

function stepHumanPlayer(world, dt, intent) {
  const active = getActivePlayer(world);
  if (!active) return;

  const { ball } = world;
  const distToBall = Math.hypot(active.x - ball.x, active.z - ball.z);
  const canVolley = isVolleyEligible(ball, active) && distToBall <= RULES.volleyReachRadius;

  if (intent.volleyTap && canVolley) {
    if (executeFirstTouchVolley(world, active, intent.aimZ, world.rng)) {
      world.audio?.playVolley?.();
      world.carrierId = null;
      return;
    }
  }

  if (world.carrierId === active.id) {
    const aimDx = intent.aimX - active.x;
    const aimDz = intent.aimZ - active.z;
    if (intent.loft) {
      const mate = pickPassReceiver(world, active, aimDx, aimDz, true);
      const tx = mate ? mate.x + TEAMS.home.attackDir * 3.5 : intent.aimX;
      const tz = mate ? mate.z : intent.aimZ;
      kickLoftedCross(world, active, tx, tz, world.rng);
      world.audio?.playKick?.(true);
      world.carrierId = null;
    } else if (intent.pass) {
      const mate = pickPassReceiver(world, active, aimDx, aimDz, false);
      const tx = mate ? mate.x : intent.aimX;
      const tz = mate ? mate.z : intent.aimZ;
      kickGroundPass(world, active, tx, tz, world.rng);
      world.audio?.playKick?.(false);
      world.carrierId = null;
    } else if (intent.shootPower > 0) {
      chargeGroundShot(world, active, intent.aimX, intent.aimZ, intent.shootPower, world.rng);
      world.audio?.playKick?.(true);
      world.carrierId = null;
    }
  } else if (intent.press && distToBall < 3.0 && world.carrierId !== null) {
    const target = world.players.find((p) => p.id === world.carrierId);
    if (target && target.team !== active.team) {
      attemptPressTackle(world, active, target, world.rng);
    }
  }

  if (Math.hypot(intent.moveX, intent.moveZ) > 0.05) {
    const tx = active.x + intent.moveX * 6;
    const tz = active.z + intent.moveZ * 6;
    movePlayerToward(active, tx, tz, dt, intent.sprint, world.carrierId === active.id, intent.press);
  } else {
    movePlayerToward(active, active.x, active.z, dt, false, false, intent.press);
  }
}

function resolveBallOwnership(world) {
  const { ball, players } = world;
  if (ball.y > 1.75) {
    world.carrierId = null;
    return;
  }

  if (world.carrierId !== null) {
    const c = players.find((p) => p.id === world.carrierId);
    if (!c || Math.hypot(c.x - ball.x, c.z - ball.z) > RULES.possessionRadius + 0.6) {
      world.carrierId = null;
    } else {
      const lead = 0.85;
      ball.x = c.x + Math.cos(c.facing) * lead;
      ball.z = c.z + Math.sin(c.facing) * lead;
      ball.vx = c.vx * 0.9;
      ball.vz = c.vz * 0.9;
      return;
    }
  }

  let closest = null;
  let minDist = RULES.controlRadius;
  for (const p of players) {
    if (p.poseTimer > 0 && (p.pose === 'kick' || p.pose === 'volley')) continue;
    if (ball.airborneFeed && ball.feedTeam === p.team && ball.y >= RULES.volleyMinHeight) continue;
    const d = Math.hypot(p.x - ball.x, p.z - ball.z);
    if (d < minDist && Math.abs(ball.y - p.y) < 1.3) {
      minDist = d;
      closest = p;
    }
  }

  if (closest && Math.hypot(ball.vx, ball.vz) < 29) {
    checkPassCompletion(world, closest);
    world.carrierId = closest.id;
    world.carrierTeam = closest.team;
    closest.tackleImmunity = 1.15;
    ball.lastTouchTeam = closest.team;
    ball.lastTouchPlayerId = closest.id;
    ball.airborneFeed = false;
    ball.isVolleyShot = false;
  }
}

export function computeMatchStats(world) {
  const { home, away } = world.match.stats;
  const totalPoss = Math.max(0.01, home.possessionSec + away.possessionSec);
  const homePoss = Math.round((home.possessionSec / totalPoss) * 100);
  const awayPoss = 100 - homePoss;
  return {
    home,
    away,
    homePoss,
    awayPoss,
  };
}

export function stepWorld(world, dt, intent, aiControlledHome = false) {
  world.simTime += dt;
  const { match, ball, players } = world;

  if (match.phase === PHASE_TITLE || match.phase === PHASE_PLAY) {
    if (intent.formationSelect) setFormation(world, 'home', intent.formationSelect);
    else if (intent.cycleFormation) cycleFormation(world, 'home');
    if (intent.cyclePress) cyclePressLevel(world, 'home');
  }

  if (intent.enter && match.phase === PHASE_TITLE) {
    match.phase = PHASE_PLAY;
    world.audio?.playWhistle?.();
  } else if ((intent.enter || intent.rematch) && match.phase === PHASE_FULLTIME) {
    startRematch(world);
    world.audio?.playWhistle?.();
    return;
  } else if (intent.pause && (match.phase === PHASE_PLAY || match.phase === PHASE_PAUSE)) {
    match.phase = match.phase === PHASE_PLAY ? PHASE_PAUSE : PHASE_PLAY;
  }

  if (match.phase === PHASE_TITLE || match.phase === PHASE_PAUSE) {
    updateCrowdExcitement(world.crowd, world, dt, world.rng);
    updateCameraRig(world.camera, world, dt);
    return;
  }

  for (const p of players) {
    if (p.poseTimer > 0) p.poseTimer = Math.max(0, p.poseTimer - dt);
    if (p.tackleImmunity > 0) p.tackleImmunity = Math.max(0, p.tackleImmunity - dt);
    if (p.y > 0) {
      p.y += p.vy * dt;
      p.vy -= 14 * dt;
      if (p.y <= 0) {
        p.y = 0;
        p.vy = 0;
      }
    }
  }

  if (match.phase === PHASE_PLAY) {
    match.stats[world.carrierTeam].possessionSec += dt;
    updateActivePlayerSelection(world, intent);
    updatePressRings(world, dt, aiControlledHome ? false : intent.press);
    if (!aiControlledHome) stepHumanPlayer(world, dt, intent);
    stepTeamAI(world, dt, world.rng, aiControlledHome ? -1 : world.activePlayerId);
    evaluateDoubleTeam(world, dt, world.rng);
    stepBallPhysics(world, dt);
    resolveBallOwnership(world);
    resolveGoalAndBounds(world, (scoringTeam) => {
      const { isVolley, points } = awardGoalPoints(ball);
      recordGoal(world, scoringTeam, points, isVolley);
      triggerGoalWave(world.crowd, isVolley);
      world.audio?.playGoal?.(isVolley);
      world.carrierId = null;
    });
  } else if (match.phase === PHASE_GOAL) {
    stepBallPhysics(world, dt * 0.45);
  }

  const timeScale = world.camera.mode === 'volley' ? 0.55 : 1;
  stepMatchClock(world, dt * timeScale);
  updateCrowdExcitement(world.crowd, world, dt, world.rng);
  updateCameraRig(world.camera, world, dt);
}
