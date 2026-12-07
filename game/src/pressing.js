// Pressing mechanics: PRESS ring activation, double-team steal window, and clean tackles.
import { RULES } from './config.js';
import { clearAirborneOnTurnover } from './volleyRule.js';

export function countActivePressers(world, carrier) {
  if (!carrier) return 0;
  let count = 0;
  for (const p of world.players) {
    if (p.team === carrier.team || !p.pressing) continue;
    const d = Math.hypot(p.x - carrier.x, p.z - carrier.z);
    if (d <= RULES.pressRadius) count += 1;
  }
  return count;
}

export function updatePressRings(world, dt, userPressing) {
  const carrier = world.players.find((p) => p.id === world.carrierId) ?? null;
  for (const p of world.players) {
    if (p.tackleCooldown > 0) p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
    if (p.id === world.activePlayerId) {
      p.pressing = Boolean(userPressing && (!carrier || carrier.team !== p.team));
    }
  }
}

export function evaluateDoubleTeam(world, dt, rng) {
  const carrier = world.players.find((p) => p.id === world.carrierId) ?? null;
  if (!carrier) return null;

  const defenders = world.players.filter(
    (p) => p.team !== carrier.team && p.tackleCooldown <= 0 && Math.hypot(p.x - carrier.x, p.z - carrier.z) <= RULES.pressRadius,
  );
  const activePressers = defenders.filter((d) => d.pressing);
  if (activePressers.length >= 2) {
    carrier.doubleTeamTimer += dt;
    if (carrier.doubleTeamTimer >= RULES.doubleTeamSec) {
      return attemptPressTackle(world, activePressers[0], carrier, rng, true);
    }
  } else {
    carrier.doubleTeamTimer = Math.max(0, carrier.doubleTeamTimer - dt * 1.5);
  }
  return null;
}

export function attemptPressTackle(world, tackler, target, rng, forcedDoubleTeam = false) {
  if (!tackler || tackler.tackleCooldown > 0) return null;
  const dist = Math.hypot(tackler.x - world.ball.x, tackler.z - world.ball.z);
  if (dist > 3.1 && !forcedDoubleTeam) return null;

  const odds = forcedDoubleTeam ? 0.92 : tackler.pressing ? 0.68 : 0.42;
  tackler.tackleCooldown = 0.75;
  tackler.pose = 'tackle';
  tackler.poseTimer = 0.32;

  if (rng.next() <= odds) {
    const dir = Math.atan2(world.ball.z - tackler.z, world.ball.x - tackler.x);
    world.ball.vx = Math.cos(dir) * 8.5;
    world.ball.vz = Math.sin(dir) * 8.5;
    world.ball.vy = 0.9;
    world.ball.lastTouchTeam = tackler.team;
    world.ball.lastTouchPlayerId = tackler.id;
    world.ball.pendingPassFromTeam = null;
    clearAirborneOnTurnover(world.ball);
    world.match.stats[tackler.team].tacklesWon += 1;
    world.carrierId = tackler.id;
    if (target) target.doubleTeamTimer = 0;
    return tackler;
  }
  return null;
}
