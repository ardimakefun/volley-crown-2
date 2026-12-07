// Ground passes, lofted crosses (creating 2x airborne feeds), and pass completion tracking.
import { BALL_CFG, PITCH, TEAMS } from './config.js';
import { markAirborneFeed } from './volleyRule.js';

function sampleArcPoints(x0, y0, z0, vx, vy, vz, duration) {
  const pts = [];
  const steps = 18;
  for (let i = 0; i <= steps; i += 1) {
    const t = (duration * i) / steps;
    const x = x0 + vx * t;
    const z = z0 + vz * t;
    const y = Math.max(0.48, y0 + vy * t - 0.5 * BALL_CFG.gravity * t * t);
    pts.push({ x, y, z });
  }
  return pts;
}

export function pickPassReceiver(world, passer, aimX, aimZ, preferLoft = false) {
  const mates = world.players.filter((p) => p.team === passer.team && p.id !== passer.id && p.role !== 'GK');
  const len = Math.hypot(aimX, aimZ) || 1;
  const dx = aimX / len;
  const dz = aimZ / len;
  let best = mates[0] ?? null;
  let bestScore = -Infinity;

  for (const m of mates) {
    const rx = m.x - passer.x;
    const rz = m.z - passer.z;
    const dist = Math.hypot(rx, rz);
    if (dist < 2.5 || dist > 64) continue;
    const align = (rx / dist) * dx + (rz / dist) * dz;
    const forwardBonus = (m.x - passer.x) * TEAMS[passer.team].attackDir * 0.04;
    const loftBonus = preferLoft && dist > 13 && dist < 44 ? 0.55 : 0;
    const score = align * 2.2 + forwardBonus + loftBonus - dist * 0.015;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

export function kickGroundPass(world, passer, targetX, targetZ, rng) {
  const { ball, match } = world;
  const dx = targetX - ball.x;
  const dz = targetZ - ball.z;
  const dist = Math.max(1, Math.hypot(dx, dz));
  const speed = Math.min(26, Math.max(14, dist * 1.18));
  const scatter = passer.stamina < 25 ? (rng.next() - 0.5) * 0.14 : (rng.next() - 0.5) * 0.03;
  const baseAngle = Math.atan2(dz, dx) + scatter;

  ball.vx = Math.cos(baseAngle) * speed;
  ball.vz = Math.sin(baseAngle) * speed;
  ball.vy = 1.1;
  ball.spinZ = 0;
  ball.airborneFeed = false;
  ball.feedTeam = null;
  ball.isVolleyShot = false;
  ball.crossArcPoints = [];
  ball.lastTouchTeam = passer.team;
  ball.lastTouchPlayerId = passer.id;
  ball.pendingPassFromTeam = passer.team;
  ball.pendingPassFromId = passer.id;

  passer.facing = baseAngle;
  passer.pose = 'kick';
  passer.poseTimer = 0.28;
  match.stats[passer.team].passesAttempted += 1;
}

export function kickLoftedCross(world, passer, targetX, targetZ, rng) {
  const { ball, match } = world;
  const clampX = Math.max(-PITCH.halfL + 3, Math.min(PITCH.halfL - 3, targetX));
  const clampZ = Math.max(-PITCH.halfW + 3, Math.min(PITCH.halfW - 3, targetZ));
  const dx = clampX - ball.x;
  const dz = clampZ - ball.z;
  const dist = Math.max(4, Math.hypot(dx, dz));
  const flightSec = Math.min(1.42, Math.max(0.74, dist / 22));
  const scatter = passer.stamina < 25 ? (rng.next() - 0.5) * 1.8 : 0;

  const vx = (dx + scatter) / flightSec;
  const vz = (dz + scatter) / flightSec;
  const vy = (0.5 * BALL_CFG.gravity * flightSec * flightSec + 0.7 - ball.y) / flightSec;

  ball.vx = vx * 1.07;
  ball.vz = vz * 1.07;
  ball.vy = Math.max(7.2, Math.min(14.5, vy));
  ball.spinZ = -Math.sign(dz) * 1.4;
  ball.lastTouchTeam = passer.team;
  ball.lastTouchPlayerId = passer.id;
  ball.pendingPassFromTeam = passer.team;
  ball.pendingPassFromId = passer.id;

  markAirborneFeed(ball, passer);
  ball.crossArcPoints = sampleArcPoints(ball.x, ball.y, ball.z, vx, ball.vy, vz, flightSec);

  passer.facing = Math.atan2(dz, dx);
  passer.pose = 'kick';
  passer.poseTimer = 0.34;
  match.stats[passer.team].passesAttempted += 1;
  if (Math.abs(clampX) > 18) {
    match.stats[passer.team].loftedFeeds += 1;
  }
}

export function checkPassCompletion(world, receiver) {
  const { ball, match } = world;
  if (ball.pendingPassFromTeam === receiver.team && ball.pendingPassFromId !== receiver.id) {
    match.stats[receiver.team].passesCompleted += 1;
    ball.pendingPassFromTeam = null;
    ball.pendingPassFromId = null;
  }
}
