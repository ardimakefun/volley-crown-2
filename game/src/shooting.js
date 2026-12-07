// Shooting mechanics: ground shots, first-touch 2x volleys, diving headers, and shot stats.
import { PITCH, TEAMS } from './config.js';
import { checkPassCompletion } from './passing.js';
import { consumeJumpBurst, getJumpFactor } from './stamina.js';
import { triggerVolleyCam } from './camera.js';
import { isVolleyEligible } from './volleyRule.js';

function isAimOnTarget(targetZ, heightY) {
  return Math.abs(targetZ) <= PITCH.goalW * 0.42 && heightY <= PITCH.goalH * 0.94;
}

export function chargeGroundShot(world, shooter, aimX, aimZ, power01, rng) {
  const { ball, match } = world;
  const dirX = TEAMS[shooter.team].attackDir;
  const goalX = dirX * PITCH.halfL;
  const clampedPower = Math.max(0.35, Math.min(1, power01));
  const targetZ = Math.max(-PITCH.goalW * 0.56, Math.min(PITCH.goalW * 0.56, aimZ));
  const dx = goalX - ball.x;
  const dz = targetZ - ball.z;
  const dist = Math.max(4, Math.hypot(dx, dz));
  const speed = 25 + clampedPower * 13;
  const missOffset = clampedPower < 0.85 ? (rng.next() - 0.5) * 15.5 : (rng.next() - 0.5) * 1.4;
  const finalZ = targetZ + missOffset;

  const angle = Math.atan2(finalZ - ball.z, dx);
  ball.vx = Math.cos(angle) * speed;
  ball.vz = Math.sin(angle) * speed;
  ball.vy = 1.8 + clampedPower * 2.4 + Math.min(1.2, dist * 0.025);
  ball.spinZ = -Math.sign(targetZ - ball.z) * 1.1;
  ball.airborneFeed = false;
  ball.feedTeam = null;
  ball.isVolleyShot = false;
  ball.crossArcPoints = [];
  ball.shotOrigin = { x: ball.x, y: ball.y, z: ball.z, t: 0 };
  ball.lastTouchTeam = shooter.team;
  ball.lastTouchPlayerId = shooter.id;
  ball.pendingPassFromTeam = null;

  shooter.facing = angle;
  shooter.pose = 'kick';
  shooter.poseTimer = 0.55;

  const st = match.stats[shooter.team];
  st.shots += 1;
  if (isAimOnTarget(finalZ, 2.2)) st.shotsOnTarget += 1;
}

export function executeFirstTouchVolley(world, shooter, targetZ, rng) {
  const { ball, match } = world;
  if (!isVolleyEligible(ball, shooter)) return false;

  checkPassCompletion(world, shooter);
  consumeJumpBurst(shooter);
  const jumpScale = getJumpFactor(shooter);

  const dirX = TEAMS[shooter.team].attackDir;
  const goalX = dirX * PITCH.halfL;
  const cornerZ = Math.max(-PITCH.goalW * 0.42, Math.min(PITCH.goalW * 0.42, targetZ));
  const dx = goalX - ball.x;
  const dz = cornerZ - ball.z;
  const speed = 34 + jumpScale * 6;
  const err = shooter.stamina < 25 ? (rng.next() - 0.5) * 1.8 : (rng.next() - 0.5) * 0.4;
  const angle = Math.atan2(dz + err, dx);

  ball.vx = Math.cos(angle) * speed;
  ball.vz = Math.sin(angle) * speed;
  ball.vy = 3.6 * jumpScale + 1.4;
  ball.spinZ = -Math.sign(cornerZ) * 2.2;
  ball.airborneFeed = false;
  ball.feedTeam = null;
  ball.feedPasserId = null;
  ball.isVolleyShot = true;
  ball.shotOrigin = { x: ball.x, y: ball.y, z: ball.z, t: 0 };
  ball.lastTouchTeam = shooter.team;
  ball.lastTouchPlayerId = shooter.id;
  ball.pendingPassFromTeam = null;

  shooter.facing = angle;
  shooter.pose = ball.y > 2.65 ? 'header' : 'volley';
  shooter.poseTimer = 0.55;
  shooter.y = Math.max(0.75, Math.min(1.65, ball.y - 0.55));
  shooter.vy = 2.4 * jumpScale;

  const st = match.stats[shooter.team];
  st.shots += 1;
  st.volleysAttempted += 1;
  if (isAimOnTarget(cornerZ + err, 2.6)) st.shotsOnTarget += 1;

  triggerVolleyCam(world, shooter.team);
  return true;
}

export function executeDivingHeader(world, shooter, targetZ, rng) {
  const ok = executeFirstTouchVolley(world, shooter, targetZ, rng);
  if (ok) shooter.pose = 'header';
  return ok;
}
