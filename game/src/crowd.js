// Stadium crowd excitement, goal-wave animation, camera flashes, and golden confetti bursts.
export function createCrowdState() {
  return {
    excitement: 0.22,
    wavePhase: 0,
    confettiTimer: 0,
    flashes: [],
  };
}

export function triggerGoalWave(crowd, isVolley) {
  crowd.excitement = isVolley ? 1.0 : 0.85;
  crowd.confettiTimer = isVolley ? 3.2 : 2.2;
}

export function updateCrowdExcitement(crowd, world, dt, rng) {
  const { ball, match } = world;
  const nearBox = Math.abs(ball.x) > 30;
  const targetIdle = match.phase === 'fulltime' ? 0.9 : ball.isVolleyShot ? 0.92 : nearBox ? 0.55 : 0.24;

  crowd.excitement += (targetIdle - crowd.excitement) * Math.min(1, dt * 3.0);
  crowd.wavePhase += dt * (2.5 + crowd.excitement * 7.5);
  if (crowd.confettiTimer > 0) crowd.confettiTimer = Math.max(0, crowd.confettiTimer - dt);

  if (crowd.excitement > 0.6 && rng.next() < crowd.excitement * 0.5 && crowd.flashes.length < 18) {
    const behindRightGoal = rng.next() < 0.45;
    crowd.flashes.push({
      x: behindRightGoal ? rng.range(57, 67) : rng.range(-56, 56),
      y: rng.range(4.5, 13.5),
      z: behindRightGoal ? rng.range(-24, 18) : rng.range(-52, -37),
      life: 0.3,
    });
  }
  for (let i = crowd.flashes.length - 1; i >= 0; i -= 1) {
    crowd.flashes[i].life -= dt;
    if (crowd.flashes[i].life <= 0) crowd.flashes.splice(i, 1);
  }
}
