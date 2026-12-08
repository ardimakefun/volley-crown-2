// Match clock, half progression, kickoff resets, scoring arithmetic, and full-time state.
import { RULES, TEAMS } from './config.js';
import { applyFormationRoles, getFormationAnchor } from './tactics.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_PAUSE = 'pause';
export const PHASE_FULLTIME = 'fulltime';

function emptyTeamStats() {
  return {
    goals: 0,
    groundGoals: 0,
    volleyGoals: 0,
    points: 0,
    possessionSec: 0,
    shots: 0,
    shotsOnTarget: 0,
    passesAttempted: 0,
    passesCompleted: 0,
    loftedFeeds: 0,
    volleysAttempted: 0,
    tacklesWon: 0,
  };
}

export function createMatchState() {
  return {
    phase: PHASE_TITLE,
    half: 1,
    clockSec: 0,
    goalTimer: 0,
    lastGoal: null,
    kickoffTeam: 'home',
    scorers: [],
    stats: {
      home: emptyTeamStats(),
      away: emptyTeamStats(),
    },
  };
}

export function getMatchMinute(match) {
  const halfFrac = Math.min(1, match.clockSec / RULES.halfRealSec);
  const base = match.half === 1 ? 0 : 45;
  return base + halfFrac * 45;
}

export function formatClock(match) {
  if (match.phase === PHASE_FULLTIME) return '90:00';
  const totalSec = Math.round(getMatchMinute(match) * 60);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function resetKickoff(world, kickoffTeam = 'home') {
  world.match.kickoffTeam = kickoffTeam;
  world.ball.x = 0;
  world.ball.y = 0.48;
  world.ball.z = 0;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
  world.ball.spinZ = 0;
  world.ball.airborneFeed = false;
  world.ball.feedTeam = null;
  world.ball.feedPasserId = null;
  world.ball.bounceCount = 0;
  world.ball.isVolleyShot = false;
  world.ball.lastTouchTeam = kickoffTeam;
  world.ball.lastTouchPlayerId = null;
  world.ball.pendingPassFromTeam = null;
  world.ball.pendingPassFromId = null;
  world.ball.pendingPassTargetId = null;
  world.ball.trail = [];
  world.ball.crossArcPoints = [];
  world.ball.shotOrigin = null;

  for (const teamKey of ['home', 'away']) {
    applyFormationRoles(world, teamKey);
    const players = world.players.filter((p) => p.team === teamKey);
    players.forEach((p) => {
      const anchor = getFormationAnchor(world, teamKey, p.slotIndex);
      p.x = anchor.x;
      p.z = anchor.z;
      p.y = 0;
      p.vx = 0;
      p.vz = 0;
      p.vy = 0;
      p.facing = TEAMS[teamKey].attackDir > 0 ? 0 : Math.PI;
      p.pose = 'idle';
      p.poseTimer = 0;
      p.tackleCooldown = 0;
      p.tackleImmunity = 0;
      p.pressing = false;
      p.doubleTeamTimer = 0;
      if (kickoffTeam === 'away' && teamKey === 'away' && p.slotIndex === 6) {
        p.x = 1.6;
        p.z = 0;
      } else if (kickoffTeam === 'away' && teamKey === 'home' && p.slotIndex === 6) {
        p.x = -5.5;
        p.z = 0;
      }
    });
  }
  world.activePlayerId = world.players.find((p) => p.team === 'home' && p.slotIndex === 6)?.id ?? 0;
}

export function stepMatchClock(world, dt) {
  const { match } = world;
  if (match.phase === PHASE_GOAL) {
    match.goalTimer -= dt;
    if (match.goalTimer <= 0) {
      match.phase = PHASE_PLAY;
      const concededBy = match.lastGoal?.team === 'home' ? 'away' : 'home';
      resetKickoff(world, concededBy);
    }
    return;
  }
  if (match.phase !== PHASE_PLAY) return;

  match.clockSec += dt;
  if (match.clockSec >= RULES.halfRealSec) {
    if (match.half === 1) {
      match.half = 2;
      match.clockSec = 0;
      resetKickoff(world, 'away');
    } else {
      match.clockSec = RULES.halfRealSec;
      match.phase = PHASE_FULLTIME;
      world.camera.mode = 'broadcast';
      for (const p of world.players) {
        const homeWon = match.stats.home.points >= match.stats.away.points;
        const winner = (p.team === 'home' && homeWon) || (p.team === 'away' && !homeWon);
        p.pose = winner ? 'celebrate' : 'slump';
        p.poseTimer = 999;
      }
    }
  }
}

export function recordGoal(world, scoringTeam, points, isVolley) {
  const { match, ball, players } = world;
  const st = match.stats[scoringTeam];
  st.goals += 1;
  st.points += points;
  if (isVolley) st.volleyGoals += 1;
  else st.groundGoals += 1;

  const shooter =
    players.find((p) => p.id === ball.lastTouchPlayerId && p.team === scoringTeam) ??
    players.find((p) => p.team === scoringTeam && p.role === 'FWD');

  const minute = Math.max(1, Math.min(90, Math.floor(getMatchMinute(match)) + 1));
  const goalInfo = {
    team: scoringTeam,
    playerId: shooter ? shooter.id : -1,
    name: shooter ? shooter.short : TEAMS[scoringTeam].short,
    number: shooter ? shooter.number : 9,
    minute,
    points,
    isVolley,
  };
  match.scorers.push(goalInfo);
  match.lastGoal = goalInfo;
  match.phase = PHASE_GOAL;
  match.goalTimer = 2.4;

  for (const p of players) {
    p.pose = p.team === scoringTeam ? 'celebrate' : 'slump';
    p.poseTimer = 2.4;
  }
  return goalInfo;
}

export function startRematch(world) {
  world.match = createMatchState();
  world.match.phase = PHASE_PLAY;
  for (const p of world.players) {
    p.stamina = 100;
  }
  world.crowd.excitement = 0.25;
  world.crowd.confettiTimer = 0;
  world.camera.mode = 'broadcast';
  resetKickoff(world, 'home');
}
