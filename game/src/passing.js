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

function pointToSegmentDist(px, pz, ax, az, bx, bz) {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 0.001) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / lenSq));
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
}

export function pickPassReceiver(world, passer, aimX, aimZ, preferLoft = false, requireOpen = false) {
  const mates = world.players.filter((p) => p.team === passer.team && p.id !== passer.id && p.role !== 'GK');
  const foes = world.players.filter((p) => p.team !== passer.team && p.role !== 'GK');
  const len = Math.hypot(aimX, aimZ) || 1;
  const dx = aimX / len;
  const dz = aimZ / len;
  let best = null;
  let bestScore = -Infinity;

  for (const m of mates) {
    const rx = m.x - passer.x;
    const rz = m.z - passer.z;
    const dist = Math.hypot(rx, rz);
    if (dist < 3.5 || dist > 56) continue;

    let minLaneDist = 99;
    let minMarkDist = 99;
    for (const f of foes) {
      const laneDist = pointToSegmentDist(f.x, f.z, passer.x, passer.z, m.x, m.z);
      if (laneDist < minLaneDist) minLaneDist = laneDist;
      const markDist = Math.hypot(f.x - m.x, f.z - m.z);
      if (markDist < minMarkDist) minMarkDist = markDist;
    }
    if (requireOpen && (minLaneDist < 1.65 || minMarkDist < 2.1)) continue;

    const align = (rx / dist) * dx + (rz / dist) * dz;
    const forwardBonus = (m.x - passer.x) * TEAMS[passer.team].attackDir * 0.04;
    const loftBonus = preferLoft && dist > 13 && dist < 44 ? 0.55 : 0;
    const laneBonus = Math.min(4.5, minLaneDist) * 0.55 + Math.min(5, minMarkDist) * 0.35;
    const blockedPenalty = minLaneDist < 2.2 ? -2.2 : 0;
    const score = align * 1.7 + forwardBonus + loftBonus + laneBonus + blockedPenalty - dist * 0.015;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best ?? (requireOpen ? null : mates[0] ?? null);
}

export function kickGroundPass(world, passer, targetX, targetZ, rng, receiverId = null) {
  const { ball, match } = world;
  const dx = targetX - ball.x;
  const dz = targetZ - ball.z;
  const dist = Math.max(1, Math.hypot(dx, dz));
  const speed = Math.min(28.0, Math.max(19.0, dist * 1.38));
  const scatter = passer.stamina < 25 ? (rng.next() - 0.5) * 0.07 : (rng.next() - 0.5) * 0.028;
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
  ball.pendingPassTargetId = receiverId;

  passer.facing = baseAngle;
  passer.pose = 'kick';
  passer.poseTimer = 0.28;
  match.stats[passer.team].passesAttempted += 1;
}

export function kickLoftedCross(world, passer, targetX, targetZ, rng, receiverId = null) {
  const { ball, match } = world;
  const clampX = Math.max(-PITCH.halfL + 3, Math.min(PITCH.halfL - 3, targetX));
  const clampZ = Math.max(-PITCH.halfW + 3, Math.min(PITCH.halfW - 3, targetZ));
  const dx = clampX - ball.x;
  const dz = clampZ - ball.z;
  const dist = Math.max(4, Math.hypot(dx, dz));
  const flightSec = Math.min(1.42, Math.max(0.74, dist / 22));
  const scatter = passer.stamina < 25 ? (rng.next() - 0.5) * 1.4 : 0;

  const vx = (dx + scatter) / flightSec;
  const vz = (dz + scatter) / flightSec;
  const vy = (0.5 * BALL_CFG.gravity * flightSec * flightSec + 1.3 - ball.y) / flightSec;

  ball.vx = vx * 1.01;
  ball.vz = vz * 1.01;
  ball.vy = Math.max(6.8, Math.min(13.2, vy));
  ball.spinZ = -Math.sign(dz) * 1.4;
  ball.lastTouchTeam = passer.team;
  ball.lastTouchPlayerId = passer.id;
  ball.pendingPassFromTeam = passer.team;
  ball.pendingPassFromId = passer.id;
  ball.pendingPassTargetId = receiverId;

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
    ball.pendingPassTargetId = null;
  }
}
