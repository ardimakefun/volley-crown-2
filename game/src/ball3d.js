// 3D ball physics, gravity, Magnus curl, turf bounce, goal crossing, and landing prediction.
import { BALL_CFG, PITCH, TEAMS } from './config.js';
import { clearAirborneOnBounce, clearAirborneOnTurnover } from './volleyRule.js';

export function createBallState() {
  return {
    x: 0,
    y: BALL_CFG.radius,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    spinZ: 0,
    airborneFeed: false,
    feedTeam: null,
    feedPasserId: null,
    bounceCount: 0,
    isVolleyShot: false,
    lastTouchTeam: 'home',
    lastTouchPlayerId: null,
    pendingPassFromTeam: null,
    pendingPassFromId: null,
    pendingPassTargetId: null,
    trail: [],
    crossArcPoints: [],
    shotOrigin: null,
  };
}

export function stepBallPhysics(world, dt) {
  const { ball } = world;
  const speed = Math.hypot(ball.vx, ball.vy, ball.vz);
  if (speed > BALL_CFG.maxSpeed) {
    const s = BALL_CFG.maxSpeed / speed;
    ball.vx *= s;
    ball.vy *= s;
    ball.vz *= s;
  }

  // Magnus lateral curve while spinning in air
  if (ball.y > BALL_CFG.radius + 0.1 && Math.abs(ball.spinZ) > 0.01) {
    ball.vz += ball.spinZ * Math.abs(ball.vx) * 0.11 * dt;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;

  if (ball.y > BALL_CFG.radius) {
    ball.vy -= BALL_CFG.gravity * dt;
    const airFactor = Math.max(0, 1 - BALL_CFG.airDrag * dt);
    ball.vx *= airFactor;
    ball.vz *= airFactor;
  }

  if (ball.y <= BALL_CFG.radius) {
    ball.y = BALL_CFG.radius;
    if (ball.vy < -1.15) {
      ball.vy = -ball.vy * BALL_CFG.bounceRestitution;
      clearAirborneOnBounce(ball);
    } else {
      ball.vy = 0;
    }
    const groundFactor = Math.max(0, 1 - BALL_CFG.groundFriction * dt);
    ball.vx *= groundFactor;
    ball.vz *= groundFactor;
    ball.spinZ *= 0.9;
  }

  if (ball.shotOrigin) ball.shotOrigin.t += dt;

  if (Math.hypot(ball.vx, ball.vy, ball.vz) > 4.5 || ball.y > 0.9) {
    ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
    if (ball.trail.length > 24) ball.trail.shift();
  } else if (ball.trail.length > 0) {
    ball.trail.shift();
  }
}

export function resolveGoalAndBounds(world, onGoal) {
  const { ball } = world;
  const halfGoalW = PITCH.goalW * 0.5;

  // Check goal crossing at left (-halfL) or right (+halfL)
  if (Math.abs(ball.x) >= PITCH.halfL) {
    const insideWidth = Math.abs(ball.z) <= halfGoalW - 0.28;
    const underBar = ball.y <= PITCH.goalH - 0.15;
    if (insideWidth && underBar) {
      const scoringTeam = ball.x > 0 ? 'home' : 'away';
      onGoal(scoringTeam);
      return;
    }
    // Hit goalpost or crossbar
    if (Math.abs(Math.abs(ball.z) - halfGoalW) < 0.45 && ball.y <= PITCH.goalH + 0.3) {
      ball.vx = -ball.vx * BALL_CFG.postRestitution;
      ball.vz += Math.sign(ball.z) * 4;
      ball.x = Math.sign(ball.x) * (PITCH.halfL - 0.5);
      world.audio?.playPost?.();
      return;
    }
  }

  // Clamp inside playable arena bounds with crisp restart (keeps game flowing without dead stops)
  if (Math.abs(ball.z) > PITCH.halfW) {
    ball.z = Math.sign(ball.z) * (PITCH.halfW - 1.2);
    ball.vz = -ball.vz * 0.4;
    ball.vx *= 0.5;
    clearAirborneOnTurnover(ball);
  }
  if (Math.abs(ball.x) > PITCH.halfL) {
    const side = Math.sign(ball.x);
    ball.x = side * (PITCH.halfL - 3.5);
    ball.z = Math.max(-14, Math.min(14, ball.z));
    ball.vx = -side * 12;
    ball.vy = 2.5;
    ball.vz *= 0.25;
    clearAirborneOnTurnover(ball);
    const defendingTeam = side > 0 ? 'away' : 'home';
    ball.lastTouchTeam = defendingTeam;
    world.carrierId = null;
  }
}

export function predictLandingSpot(ball) {
  const targetY = BALL_CFG.radius;
  if (ball.y <= targetY + 0.05 && ball.vy <= 0) {
    return { x: ball.x, z: ball.z, t: 0 };
  }
  const a = 0.5 * BALL_CFG.gravity;
  const b = -ball.vy;
  const c = targetY - ball.y;
  const disc = Math.max(0, b * b - 4 * a * c);
  const t = Math.max(0, (-b + Math.sqrt(disc)) / (2 * a));
  return {
    x: Math.max(-PITCH.halfL + 1, Math.min(PITCH.halfL - 1, ball.x + ball.vx * t * 0.92)),
    z: Math.max(-PITCH.halfW + 1, Math.min(PITCH.halfW - 1, ball.z + ball.vz * t * 0.92)),
    t,
  };
}

export function getGoalTargetX(teamKey) {
  return TEAMS[teamKey].attackDir * PITCH.halfL;
}
