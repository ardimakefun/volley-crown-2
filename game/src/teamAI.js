// 7v7 team AI: formation shifting, lofted crosses, volley finishes, double-team pressing, and keeper dives.
import { PITCH, PLAYER_CFG, ROSTER, RULES, TEAMS } from './config.js';
import { predictLandingSpot } from './ball3d.js';
import { kickGroundPass, kickLoftedCross, pickPassReceiver } from './passing.js';
import { attemptPressTackle } from './pressing.js';
import { chargeGroundShot, executeFirstTouchVolley } from './shooting.js';
import { drainPlayerStamina, getSpeedFactor, isPlayerTired, recoverPlayerStamina } from './stamina.js';
import { isVolleyEligible } from './volleyRule.js';

export function movePlayerToward(player, tx, tz, dt, sprint, isCarrying, pressing) {
  const dx = tx - player.x;
  const dz = tz - player.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.25) {
    player.vx = 0;
    player.vz = 0;
    if (pressing) drainPlayerStamina(player, dt, false, true);
    else recoverPlayerStamina(player, dt, false);
    if (player.pose === 'run') player.pose = 'idle';
    return;
  }

  const canSprint = sprint && player.stamina > 6;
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

  if (canSprint || pressing) drainPlayerStamina(player, dt, canSprint, pressing);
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
    movePlayerToward(gk, homeX, predZ, dt, true, false, false);

    // Save check
    const reach = ball.isVolleyShot ? 1.85 : 2.55;
    if (Math.hypot(ball.x - gk.x, ball.z - gk.z) < reach && Math.abs(ball.y - (gk.y + 1.0)) < 2.2) {
      const saveOdds = world.aiKeeperStrong ? 0.96 : ball.isVolleyShot ? 0.36 : 0.72;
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
    movePlayerToward(gk, homeX, shadeZ, dt, false, false, false);
  }
}

function getFormationTarget(player, world) {
  const base = ROSTER[player.team][player.slotIndex];
  const dir = TEAMS[player.team].attackDir;
  const ballShiftX = world.ball.x * 0.42;
  const ballShiftZ = world.ball.z * 0.25;
  let tx = base.x + ballShiftX;
  let tz = base.z + ballShiftZ * 0.5;

  const myTeamHasBall = world.carrierTeam === player.team || world.ball.feedTeam === player.team;
  if (myTeamHasBall) {
    tx += dir * (player.role === 'FWD' ? 16 : player.role === 'MID' ? 11 : 6);
    if (player.role === 'FWD') {
      tx = Math.max(-43, Math.min(43, dir * 35 + ballShiftX * 0.25));
      tz = Math.max(-9, Math.min(9, -Math.sign(world.ball.z || 1) * 3.5));
    }
  } else {
    tx -= dir * (player.role === 'DEF' ? 5 : 2);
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
    const teamPlayers = players.filter((p) => p.team === teamKey);
    const gk = teamPlayers.find((p) => p.role === 'GK');
    if (gk) stepGoalkeeperDive(world, gk, dt, rng);

    const outfield = teamPlayers.filter((p) => p.role !== 'GK');
    // Pick up to 2 non-tired pressers nearest the ball when defending
    const sortedByBall = [...outfield]
      .filter((p) => p.id !== userControlledId)
      .sort((a, b) => {
        const penaltyA = isPlayerTired(a) ? 14 : 0;
        const penaltyB = isPlayerTired(b) ? 14 : 0;
        return Math.hypot(a.x - ball.x, a.z - ball.z) + penaltyA - (Math.hypot(b.x - ball.x, b.z - ball.z) + penaltyB);
      });

    const primaryChaser = sortedByBall[0]?.id ?? -1;
    const secondaryPresser = sortedByBall[1]?.id ?? -1;
    const teamHasBall = world.carrierTeam === teamKey;

    for (const p of outfield) {
      if (p.id === userControlledId) continue;
      if (p.aiCooldown === undefined) p.aiCooldown = 0;
      if (p.aiCooldown > 0) p.aiCooldown = Math.max(0, p.aiCooldown - dt);

      // Volley finish opportunity for AI teammates
      if (
        p.aiCooldown <= 0 &&
        isVolleyEligible(ball, p) &&
        Math.hypot(p.x - landing.x, p.z - landing.z) < 4.5 &&
        ball.y < 3.4
      ) {
        const goalZ = (rng.next() - 0.5) * (PITCH.goalW * 0.7);
        if (executeFirstTouchVolley(world, p, goalZ, rng)) {
          p.aiCooldown = 1.2;
          continue;
        }
      }

      if (world.carrierId === p.id) {
        const dir = TEAMS[teamKey].attackDir;
        const goalX = dir * PITCH.halfL;
        const distGoal = Math.hypot(goalX - p.x, p.z);

        // Shoot when inside striking zone
        if (p.aiCooldown <= 0 && distGoal < 23 && rng.next() < 0.01) {
          chargeGroundShot(world, p, goalX, (rng.next() - 0.5) * 9.5, 0.82, rng);
          p.aiCooldown = 3.2;
          world.carrierId = null;
          continue;
        }
        // Wide wingers deliver lofted crosses into the box for a 2x volley!
        if (p.aiCooldown <= 0 && Math.abs(p.z) > 8 && p.x * dir > 4 && rng.next() < 0.025) {
          const fwd = outfield.find((m) => m.role === 'FWD' && m.id !== p.id);
          const tx = fwd ? fwd.x + dir * 2 : dir * 36;
          const tz = fwd ? fwd.z : 0;
          kickLoftedCross(world, p, tx, tz, rng);
          p.aiCooldown = 2.8;
          world.carrierId = null;
          continue;
        }
        // Pass to open teammate (teammate runs onto ball for ~75-85% realistic pass completion)
        const nearestFoe = players
          .filter((f) => f.team !== teamKey)
          .reduce((min, f) => Math.min(min, Math.hypot(f.x - p.x, f.z - p.z)), 99);
        if (p.aiCooldown <= 0 && nearestFoe > 4.6 && (nearestFoe < 11.5 || rng.next() < 0.015)) {
          const mate = pickPassReceiver(world, p, dir, -p.z * 0.4, false);
          if (mate && Math.hypot(mate.x - p.x, mate.z - p.z) > 6.5) {
            kickGroundPass(world, p, mate.x, mate.z, rng);
            p.aiCooldown = 2.8;
            world.carrierId = null;
            continue;
          }
        }
        movePlayerToward(p, goalX - dir * 10, p.z * 0.7, dt, rng.next() < 0.3, true, false);
        continue;
      }

      const incomingFriendlyGroundPass =
        ball.pendingPassFromTeam === teamKey && !ball.airborneFeed && world.carrierId === null && p.id === primaryChaser;

      if (ball.airborneFeed && ball.feedTeam === teamKey && p.role === 'FWD' && landing) {
        p.pressing = false;
        movePlayerToward(p, landing.x, landing.z, dt, true, false, false);
      } else if (incomingFriendlyGroundPass) {
        p.pressing = false;
        movePlayerToward(p, ball.x + ball.vx * 0.14, ball.z + ball.vz * 0.14, dt, true, false, false);
      } else if (!teamHasBall && (p.id === primaryChaser || p.id === secondaryPresser)) {
        const shouldPress =
          !isPlayerTired(p) && Math.hypot(p.x - ball.x, p.z - ball.z) < RULES.pressRadius * 1.45;
        p.pressing = shouldPress;
        movePlayerToward(p, ball.x, ball.z, dt, p.id === primaryChaser && !isPlayerTired(p), false, shouldPress);
        if (
          p.aiCooldown <= 0 &&
          Math.hypot(p.x - ball.x, p.z - ball.z) < 2.0 &&
          world.carrierId !== null &&
          rng.next() < 0.0009
        ) {
          const carrier = players.find((c) => c.id === world.carrierId);
          if (carrier && carrier.team !== teamKey) {
            attemptPressTackle(world, p, carrier, rng);
            p.aiCooldown = 3.5;
          }
        }
      } else {
        p.pressing = false;
        const form = getFormationTarget(p, world);
        movePlayerToward(p, form.x, form.z, dt, false, false, false);
      }
    }
  }
}
