// 7v7 team AI: formation shifting, lofted crosses, volley finishes, tactical pressing, and keeper dives.
import { PITCH, PLAYER_CFG, TEAMS } from './config.js';
import { predictLandingSpot } from './ball3d.js';
import { kickGroundPass, kickLoftedCross, pickPassReceiver } from './passing.js';
import { attemptPressTackle } from './pressing.js';
import { chargeGroundShot, executeFirstTouchVolley } from './shooting.js';
import { drainPlayerStamina, getSpeedFactor, isPlayerTired, recoverPlayerStamina } from './stamina.js';
import { getFormationAnchor, getPressConfig } from './tactics.js';
import { isVolleyEligible } from './volleyRule.js';

export function movePlayerToward(
  player,
  tx,
  tz,
  dt,
  sprint,
  isCarrying,
  pressing,
  pressDrainMult = 1,
  minSprintStamina = 6,
) {
  const dx = tx - player.x;
  const dz = tz - player.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.25) {
    player.vx = 0;
    player.vz = 0;
    if (pressing) drainPlayerStamina(player, dt, false, true, pressDrainMult);
    else recoverPlayerStamina(player, dt, false);
    if (player.pose === 'run') player.pose = 'idle';
    return;
  }

  const canSprint = sprint && player.stamina > minSprintStamina;
  const speed =
    PLAYER_CFG.baseSpeed *
    (canSprint ? PLAYER_CFG.sprintMult : 1) *
    (isCarrying ? PLAYER_CFG.carrierMult : 1) *
    getSpeedFactor(player);

  const nx = dx / dist;
  const nz = dz / dist;
  const step = Math.min(dist, speed * dt);
  player.x = Math.max(-PITCH.halfL + 0.8, Math.min(PITCH.halfL - 0.8, player.x + nx * step));
  player.z = Math.max(-PITCH.halfW + 0.8, Math.min(PITCH.halfW - 0.8, player.z + nz * step));
  player.vx = nx * speed;
  player.vz = nz * speed;
  player.facing = Math.atan2(nz, nx);
  if (player.poseTimer <= 0) player.pose = 'run';

  if (canSprint || pressing) drainPlayerStamina(player, dt, canSprint, pressing, pressDrainMult);
  else recoverPlayerStamina(player, dt, true);
}

export function stepGoalkeeperDive(world, gk, dt, rng) {
  const team = TEAMS[gk.team];
  const homeX = -team.attackDir * (PITCH.halfL - 2.6);
  const { ball } = world;
  const ballHeadingToGoal =
    Math.sign(ball.vx) === -team.attackDir && Math.abs(ball.x - homeX) < 34 && Math.abs(ball.vx) > 9;

  if (ballHeadingToGoal) {
    const eta = Math.max(0.05, Math.abs((homeX - ball.x) / ball.vx));
    const predZ = Math.max(-PITCH.goalW * 0.45, Math.min(PITCH.goalW * 0.45, ball.z + ball.vz * eta));
    const predY = Math.max(0.5, ball.y + ball.vy * eta - 0.5 * 17.5 * eta * eta);

    if (Math.abs(ball.x - homeX) < 16 && Math.hypot(ball.vx, ball.vz) > 19 && gk.poseTimer <= 0) {
      gk.pose = 'dive';
      gk.poseTimer = 0.72;
      gk.y = Math.min(1.5, Math.max(0.2, predY * 0.42));
      gk.vy = 1.6;
      gk.facing = Math.atan2(predZ - gk.z, ball.x - gk.x);
    }
    movePlayerToward(gk, homeX, predZ, dt, true, false, false, 1, 6);

    // Save check
    const reach = world.aiKeeperStrong ? 4.2 : ball.isVolleyShot ? 1.85 : 2.55;
    if (Math.hypot(ball.x - gk.x, ball.z - gk.z) < reach && Math.abs(ball.y - (gk.y + 1.0)) < 2.6) {
      const saveOdds = world.aiKeeperStrong ? 1.0 : ball.isVolleyShot ? 0.36 : 0.72;
      if (rng.next() < saveOdds) {
        ball.vx = team.attackDir * 16;
        ball.vz = (rng.next() - 0.5) * 14;
        ball.vy = 4.5;
        ball.isVolleyShot = false;
        ball.airborneFeed = false;
        ball.lastTouchTeam = gk.team;
        ball.lastTouchPlayerId = gk.id;
        world.carrierId = null;
      }
    }
  } else {
    const shadeZ = Math.max(-4.5, Math.min(4.5, ball.z * 0.22));
    movePlayerToward(gk, homeX, shadeZ, dt, false, false, false, 1, 6);
  }
}

function getFormationTarget(player, world) {
  const anchor = getFormationAnchor(world, player.team, player.slotIndex);
  const pressCfg = getPressConfig(world, player.team);
  const dir = TEAMS[player.team].attackDir;
  const ballShiftX = world.ball.x * 0.42;
  const ballShiftZ = world.ball.z * 0.25;
  let tx = anchor.x + ballShiftX;
  let tz = anchor.z + ballShiftZ * 0.5;

  const myTeamHasBall = world.carrierTeam === player.team || world.ball.feedTeam === player.team;
  if (myTeamHasBall) {
    tx += dir * (anchor.attackShift[anchor.role] ?? 10);
    if (anchor.role === 'FWD') {
      tx = Math.max(-43, Math.min(43, dir * 34 + ballShiftX * 0.24));
      const sideBias = Math.abs(anchor.z) > 2 ? anchor.z * 0.65 : -Math.sign(world.ball.z || 1) * 3.5;
      tz = Math.max(-10, Math.min(10, sideBias));
    }
  } else {
    tx -= dir * (anchor.defenseDrop[anchor.role] ?? 2);
    tx += dir * pressCfg.linePushX;
  }
  return {
    x: Math.max(-PITCH.halfL + 4, Math.min(PITCH.halfL - 4, tx)),
    z: Math.max(-PITCH.halfW + 3, Math.min(PITCH.halfW - 3, tz)),
  };
}

export function stepTeamAI(world, dt, rng, userControlledId) {
  const { ball, players } = world;
  const landing = ball.airborneFeed ? predictLandingSpot(ball) : null;

  for (const teamKey of ['home', 'away']) {
    const pressCfg = getPressConfig(world, teamKey);
    const teamPlayers = players.filter((p) => p.team === teamKey);
    const gk = teamPlayers.find((p) => p.role === 'GK');
    if (gk) stepGoalkeeperDive(world, gk, dt, rng);

    const outfield = teamPlayers.filter((p) => p.role !== 'GK');
    const sortedByBall = [...outfield]
      .filter((p) => p.id !== userControlledId)
      .sort((a, b) => {
        const penaltyA = isPlayerTired(a) ? 14 : 0;
        const penaltyB = isPlayerTired(b) ? 14 : 0;
        return Math.hypot(a.x - ball.x, a.z - ball.z) + penaltyA - (Math.hypot(b.x - ball.x, b.z - ball.z) + penaltyB);
      });

    const primaryChaser = sortedByBall[0]?.id ?? -1;
    const activePresserIds = new Set(sortedByBall.slice(0, pressCfg.maxPressers).map((p) => p.id));
    const teamHasBall = world.carrierTeam === teamKey;

    for (const p of outfield) {
      if (p.id === userControlledId) continue;
      if (p.aiCooldown === undefined) p.aiCooldown = 0;
      if (p.aiCooldown > 0) p.aiCooldown = Math.max(0, p.aiCooldown - dt);

      // Volley finish opportunity for AI teammates (allow pass-and-move finishers without old pass cooldown blocking)
      if (
        p.poseTimer <= 0 &&
        isVolleyEligible(ball, p) &&
        Math.hypot(p.x - ball.x, p.z - ball.z) < 5.6 &&
        ball.y < 3.75
      ) {
        const goalZ = (rng.next() - 0.5) * (PITCH.goalW * 0.7);
        if (executeFirstTouchVolley(world, p, goalZ, rng)) {
          p.aiCooldown = 1.8;
          continue;
        }
      }

      if (world.carrierId === p.id) {
        const dir = TEAMS[teamKey].attackDir;
        const goalX = dir * PITCH.halfL;
        const distGoal = Math.hypot(goalX - p.x, p.z);

        // Shoot when inside striking zone (balanced rate so matches end ~8-16 shots)
        const shootRate = teamKey === 'away' ? 0.0055 : 0.0022;
        if (p.aiCooldown <= 0 && distGoal < 21.5 && Math.abs(p.z) < 11.5 && rng.next() < shootRate) {
          chargeGroundShot(world, p, goalX, (rng.next() - 0.5) * 9.5, 0.78, rng);
          p.aiCooldown = 3.8;
          world.carrierId = null;
          continue;
        }
        // Wide & half-space attackers deliver lofted feeds into the box for a 2x volley (~5-10 total)
        const inCrossLane = p.x * dir > 2 && p.x * dir < 38 && Math.abs(p.z) > 3.5;
        const nearestFoe = players
          .filter((f) => f.team !== teamKey)
          .reduce((min, f) => Math.min(min, Math.hypot(f.x - p.x, f.z - p.z)), 99);
        if (p.aiCooldown <= 0 && inCrossLane && (nearestFoe < 11.5 || rng.next() < 0.04) && rng.next() < 0.065) {
          const targetMate =
            outfield
              .filter((m) => m.id !== p.id && m.x * dir > 14 && Math.hypot(m.x - p.x, m.z - p.z) > 6)
              .sort((a, b) => b.x * dir - a.x * dir)[0] ??
            outfield.find((m) => m.role === 'FWD' && m.id !== p.id);
          if (targetMate && Math.hypot(targetMate.x - p.x, targetMate.z - p.z) > 6) {
            const tx = Math.max(-40, Math.min(40, dir * Math.max(20, targetMate.x * dir + 1.4)));
            const tz = targetMate.z;
            kickLoftedCross(world, p, tx, tz, rng, targetMate.id);
            p.aiCooldown = 5.5;
            world.carrierId = null;
            continue;
          }
        }
        // Pass to open teammate with clear passing lane (~74-84% completion)
        if (p.aiCooldown <= 0 && nearestFoe > 2.4 && (nearestFoe < 11.5 || rng.next() < 0.024)) {
          const mate = pickPassReceiver(world, p, dir, -p.z * 0.35, false, true);
          if (mate && Math.hypot(mate.x - p.x, mate.z - p.z) > 5.0) {
            kickGroundPass(world, p, mate.x + mate.vx * 0.14, mate.z + mate.vz * 0.14, rng, mate.id);
            p.aiCooldown = 1.8;
            world.carrierId = null;
            continue;
          }
        }
        movePlayerToward(p, goalX - dir * 10, p.z * 0.88, dt, rng.next() < 0.2, true, false, 1, 18);
        continue;
      }

      const incomingFriendlyGroundPass =
        ball.pendingPassFromTeam === teamKey &&
        !ball.airborneFeed &&
        world.carrierId === null &&
        (p.id === ball.pendingPassTargetId || (!ball.pendingPassTargetId && p.id === primaryChaser));

      const attackingAirRunner =
        ball.airborneFeed &&
        ball.feedTeam === teamKey &&
        landing &&
        (p.role === 'FWD' || Math.hypot(p.x - landing.x, p.z - landing.z) < 16);

      if (attackingAirRunner) {
        p.pressing = false;
        movePlayerToward(p, landing.x, landing.z, dt, true, false, false, 1, 18);
      } else if (incomingFriendlyGroundPass) {
        p.pressing = false;
        movePlayerToward(p, ball.x + ball.vx * 0.14, ball.z + ball.vz * 0.14, dt, true, false, false, 1, 18);
      } else if (
        !teamHasBall &&
        activePresserIds.has(p.id) &&
        !(ball.pendingPassFromTeam && ball.pendingPassFromTeam !== teamKey && world.carrierId === null && Math.hypot(p.x - ball.x, p.z - ball.z) > 3.7) &&
        !(ball.airborneFeed && ball.feedTeam !== teamKey && Math.hypot(p.x - ball.x, p.z - ball.z) > 4.2)
      ) {
        const distToBall = Math.hypot(p.x - ball.x, p.z - ball.z);
        const shouldPress = p.stamina > 17 && distToBall < pressCfg.engageRange;
        p.pressing = shouldPress;
        movePlayerToward(
          p,
          ball.x,
          ball.z,
          dt,
          p.id === primaryChaser && p.stamina > 20,
          false,
          shouldPress,
          pressCfg.staminaDrainMult,
          18,
        );
        if (
          p.aiCooldown <= 0 &&
          distToBall < 2.1 &&
          world.carrierId !== null &&
          rng.next() < 0.0008 * pressCfg.tackleAttemptRate
        ) {
          const carrier = players.find((c) => c.id === world.carrierId);
          if (carrier && carrier.team !== teamKey) {
            attemptPressTackle(world, p, carrier, rng);
            p.aiCooldown = 5.0;
          }
        }
      } else {
        p.pressing = false;
        const form = getFormationTarget(p, world);
        movePlayerToward(p, form.x, form.z, dt, false, false, false, 1, 18);
      }
    }
  }
}
