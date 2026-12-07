// VOLLEY CROWN 2 core rule: lofted passes forge a 2x airborne window until the ball bounces or turns over.
import { RULES } from './config.js';

export function markAirborneFeed(ball, passer) {
  ball.airborneFeed = true;
  ball.feedTeam = passer.team;
  ball.feedPasserId = passer.id;
  ball.bounceCount = 0;
  ball.isVolleyShot = false;
}

export function clearAirborneOnBounce(ball) {
  ball.bounceCount += 1;
  if (ball.bounceCount >= 1) {
    ball.airborneFeed = false;
    ball.feedTeam = null;
    ball.feedPasserId = null;
  }
}

export function clearAirborneOnTurnover(ball) {
  ball.airborneFeed = false;
  ball.feedTeam = null;
  ball.feedPasserId = null;
  ball.isVolleyShot = false;
  ball.crossArcPoints = [];
}

export function isVolleyEligible(ball, player) {
  if (!ball.airborneFeed) return false;
  if (ball.feedTeam !== player.team) return false;
  if (ball.feedPasserId === player.id) return false;
  if (ball.bounceCount > 0) return false;
  return ball.y >= RULES.volleyMinHeight;
}

export function awardGoalPoints(ball) {
  const isVolley = Boolean(ball.isVolleyShot);
  return {
    isVolley,
    points: isVolley ? RULES.volleyGoalPts : RULES.groundGoalPts,
  };
}
