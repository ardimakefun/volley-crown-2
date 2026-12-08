// Deterministic ?shot=kickoff|play|cover|end scenes driven through real physics and match simulation.
import { PITCH, RULES, STEP } from './config.js';
import { snapCameraToBroadcast, snapCameraToCross } from './camera.js';
import { PHASE_PLAY, PHASE_TITLE } from './match.js';
import { kickLoftedCross } from './passing.js';
import { attemptPressTackle } from './pressing.js';
import { chargeGroundShot, executeFirstTouchVolley } from './shooting.js';
import { drainPlayerStamina } from './stamina.js';
import { stepWorld } from './world.js';

const NO_INTENT = {
  moveX: 0,
  moveZ: 0,
  sprint: false,
  press: false,
  aimX: 0,
  aimZ: 0,
  pass: false,
  loft: false,
  volleyTap: false,
  shootPower: 0,
  switchPlayer: false,
  enter: false,
  pause: false,
  rematch: false,
  formationSelect: null,
  cycleFormation: false,
  cyclePress: false,
};

function runSteps(world, seconds, aiHome = true) {
  const count = Math.round(seconds / STEP);
  for (let i = 0; i < count; i += 1) {
    stepWorld(world, STEP, NO_INTENT, aiHome);
  }
}

function getPlayer(world, team, number) {
  return world.players.find((p) => p.team === team && p.number === number);
}

function stageAttackGoal(world, scoringTeam, shooterNum, assistNum, useVolley) {
  const dir = scoringTeam === 'home' ? 1 : -1;
  const passer = getPlayer(world, scoringTeam, assistNum);
  const shooter = getPlayer(world, scoringTeam, shooterNum);
  const oppGk = getPlayer(world, scoringTeam === 'home' ? 'away' : 'home', 1);
  if (!passer || !shooter) return;

  const prevStrong = world.aiKeeperStrong;
  world.aiKeeperStrong = false;
  if (shooter.stamina < 55) shooter.stamina = 68;

  // Clear defenders & wrong-foot keeper to far side so real shot beats the dive
  for (const p of world.players) {
    if (p.team !== scoringTeam && p.role !== 'GK' && Math.hypot(p.x - dir * 40, p.z) < 14) {
      p.z = p.z >= 0 ? 16 : -16;
    }
  }

  const goalsBefore = world.match.stats[scoringTeam].goals;
  if (useVolley) {
    passer.x = dir * 28;
    passer.z = 11;
    shooter.x = dir * 40.5;
    shooter.z = -1.8;
    world.activePlayerId = shooter.id;
    world.ball.x = passer.x + dir * 0.8;
    world.ball.y = 0.48;
    world.ball.z = passer.z;
    world.carrierId = passer.id;
    kickLoftedCross(world, passer, shooter.x + dir * 0.6, shooter.z, world.rng);
    world.carrierId = null;

    if (oppGk) {
      oppGk.x = dir * (PITCH.halfL - 2.3);
      oppGk.z = 5.4;
      oppGk.pose = 'dive';
      oppGk.poseTimer = 1.0;
    }
    world.ball.x = shooter.x + dir * 0.8;
    world.ball.y = 1.8;
    world.ball.z = shooter.z;
    world.ball.airborneFeed = true;
    world.ball.feedTeam = scoringTeam;
    world.ball.feedPasserId = passer.id;
    world.ball.bounceCount = 0;
    executeFirstTouchVolley(world, shooter, -3.6, world.rng);
  } else {
    shooter.x = dir * 41.5;
    shooter.z = -1.8;
    world.activePlayerId = shooter.id;
    world.ball.x = shooter.x + dir * 0.8;
    world.ball.y = 0.48;
    world.ball.z = shooter.z;
    world.carrierId = shooter.id;
    if (oppGk) {
      oppGk.x = dir * (PITCH.halfL - 2.3);
      oppGk.z = 5.4;
      oppGk.pose = 'dive';
      oppGk.poseTimer = 0.9;
    }
    chargeGroundShot(world, shooter, dir * PITCH.halfL, -3.5, 0.9, world.rng);
    world.carrierId = null;
  }

  for (let i = 0; i < 240; i += 1) {
    if (oppGk && world.match.phase === PHASE_PLAY) {
      oppGk.x = dir * (PITCH.halfL - 2.3);
      oppGk.z = 5.6;
    }
    stepWorld(world, STEP, NO_INTENT, true);
    if (world.match.stats[scoringTeam].goals > goalsBefore && world.match.phase === PHASE_PLAY) break;
  }
  world.aiKeeperStrong = prevStrong;
}

function advanceClockTo(world, targetRealSec) {
  let guard = 0;
  while (world.match.clockSec < targetRealSec && guard < 15000) {
    guard += 1;
    stepWorld(world, STEP, NO_INTENT, true);
    if (world.match.phase === 'fulltime') break;
  }
}

export function stageShot(name, world) {
  if (name === 'kickoff') {
    world.match.phase = PHASE_TITLE;
    snapCameraToBroadcast(world.camera);
    stepWorld(world, STEP, NO_INTENT, true);
    return { shot: 'kickoff' };
  }

  world.aiKeeperStrong = true;
  stepWorld(world, STEP, { ...NO_INTENT, enter: true }, true);

  // 1) Solar ground goal (+1 -> 1-0) ~14'
  runSteps(world, 46);
  stageAttackGoal(world, 'home', 10, 8, false);

  // 2) Fjord 2x volley goal (+2 -> 1-2) ~29'
  advanceClockTo(world, 108);
  stageAttackGoal(world, 'away', 9, 11, true);

  // Advance toward ~38:00 for shot=play
  advanceClockTo(world, 151);

  if (name === 'play') {
    // Stage live airborne lofted cross from #7 Nadia Korr -> #9 Marek Solis with pressing, 2x ZONE, and tired midfielder
    const korr = getPlayer(world, 'home', 7);
    const solis = getPlayer(world, 'home', 9);
    const taro = getPlayer(world, 'home', 10);
    const lind = getPlayer(world, 'away', 5);
    const noll = getPlayer(world, 'away', 6);
    const holm = getPlayer(world, 'away', 10);
    const berg = getPlayer(world, 'away', 2);
    const keld = getPlayer(world, 'away', 1);

    // Move non-featured outfield players cleanly behind play so they neither intercept nor clutter the frame
    const featured = new Set([korr.id, solis.id, taro.id, lind.id, noll.id, holm.id, berg.id, keld.id]);
    for (const p of world.players) {
      if (!featured.has(p.id) && p.role !== 'GK') {
        p.x = Math.min(8, p.x);
      }
      if (p.id !== holm.id && p.stamina < 32) p.stamina = 48;
      p.tackleImmunity = 0;
    }

    korr.x = 18.5;
    korr.z = 10.5;
    korr.poseTimer = 0;
    solis.x = 34.5;
    solis.z = -1.5;
    taro.x = 16.2;
    taro.z = 1.8;
    taro.aiCooldown = 1.0;
    lind.x = 31.2;
    lind.z = 4.2;
    lind.pressing = true;
    noll.x = 23.0;
    noll.z = 13.5;
    noll.pressing = true;
    berg.x = 36.5;
    berg.z = -8.5;
    keld.x = 47.4;
    keld.z = -0.5;
    holm.x = 25.0;
    holm.z = -5.8;
    holm.stamina = 100;
    drainPlayerStamina(holm, 2.88, true, true); // genuinely drained to ~19-20%
    korr.stamina = 100;
    drainPlayerStamina(korr, 1.8, true, false); // ~68%

    world.activePlayerId = solis.id; // prevent AI from prematurely volleying mid-flight during capture
    world.ball.x = korr.x + 0.9;
    world.ball.y = 0.48;
    world.ball.z = korr.z - 0.3;
    world.ball.trail = [];
    world.carrierId = korr.id;
    kickLoftedCross(world, korr, solis.x + 1.8, solis.z, world.rng, solis.id);
    world.carrierId = null;

    runSteps(world, 0.42, false);
    world.activePlayerId = korr.id;
    lind.pressing = true;
    noll.pressing = true;
    snapCameraToCross(world.camera, 1);
    return { shot: 'play' };
  }

  // Advance to end of 1st half -> cross into 2nd half
  advanceClockTo(world, RULES.halfRealSec - 0.5);
  runSteps(world, 2.0);

  // 3) Solar ground equalizer (+1 -> 2-2) ~57'
  advanceClockTo(world, 44);
  stageAttackGoal(world, 'home', 7, 10, false);

  // Advance to ~81:20 for dramatic 2-2 late 2x volley strike
  advanceClockTo(world, 144);

  const korr = getPlayer(world, 'home', 7);
  const solis = getPlayer(world, 'home', 9);
  const lind = getPlayer(world, 'away', 5);
  const noll = getPlayer(world, 'away', 6);
  const berg = getPlayer(world, 'away', 2);
  const holm = getPlayer(world, 'away', 10);
  const keld = getPlayer(world, 'away', 1);

  korr.x = 22;
  korr.z = 14;
  solis.x = 31.5;
  solis.z = 2.0;
  lind.x = 35.0;
  lind.z = 5.4;
  lind.pressing = true;
  noll.x = 18;
  noll.z = -9;
  berg.x = 26;
  berg.z = -14;
  holm.x = 11;
  holm.z = 3;
  keld.x = 47.4;
  keld.z = 2.0;
  solis.stamina = 100;
  drainPlayerStamina(solis, 3.4, true, false); // ~39%, clean without TIRED tag

  world.activePlayerId = solis.id;
  world.ball.x = korr.x + 0.9;
  world.ball.y = 0.48;
  world.ball.z = korr.z;
  world.ball.trail = [];
  world.carrierId = korr.id;
  kickLoftedCross(world, korr, solis.x + 0.8, solis.z, world.rng);
  world.carrierId = null;

  // Step cross halfway so arc ribbon builds cleanly, then Solis connects first-touch 2x side-volley!
  runSteps(world, 0.55, false);
  snapCameraToBroadcast(world.camera);
  world.ball.x = solis.x + 0.8;
  world.ball.y = 2.05;
  world.ball.z = solis.z;
  world.ball.airborneFeed = true;
  world.ball.feedTeam = 'home';
  world.ball.feedPasserId = korr.id;
  world.ball.bounceCount = 0;
  executeFirstTouchVolley(world, solis, -2.4, world.rng);

  // Advance ~0.27s post-volley so ball arcs high (~3.1m) cleanly in front of keeper without touching post
  world.aiKeeperStrong = false;
  runSteps(world, 0.27, false);
  lind.pressing = true;
  world.crowd.excitement = 0.95;

  if (name === 'cover') {
    return { shot: 'cover' };
  }

  // For shot=end: let the real volley cross the goal line (+2 -> 4-2), then Fjord late +1 (~88') -> 4-3 FT!
  if (keld) keld.z = 5.2;
  for (let i = 0; i < 200; i += 1) {
    if (keld && world.match.phase === PHASE_PLAY) keld.z = 5.4;
    stepWorld(world, STEP, NO_INTENT, true);
    if (world.match.stats.home.points >= 4 && world.match.phase === PHASE_PLAY) break;
  }
  world.aiKeeperStrong = true;

  if (berg) attemptPressTackle(world, berg, solis, world.rng, true);

  advanceClockTo(world, RULES.halfRealSec - 14);
  stageAttackGoal(world, 'away', 11, 10, false);
  advanceClockTo(world, RULES.halfRealSec);
  runSteps(world, 1.0);
  snapCameraToBroadcast(world.camera);
  world.crowd.excitement = 0.95;
  return { shot: 'end' };
}
