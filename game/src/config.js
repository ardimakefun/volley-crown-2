// Core constants, teams, rosters, formations, and tuning parameters for VOLLEY CROWN 2.
export const STEP = 1 / 60;

export const PITCH = {
  length: 100,
  width: 64,
  halfL: 50,
  halfW: 32,
  goalW: 12,
  goalH: 3.9,
  goalD: 3.4,
  boxL: 16.5,
  boxW: 38,
  sixL: 5.5,
  sixW: 18,
  circleR: 9.15,
  penaltySpotX: 39,
};

export const BALL_CFG = {
  radius: 0.48,
  gravity: 17.5,
  airDrag: 0.28,
  groundFriction: 2.35,
  bounceRestitution: 0.56,
  postRestitution: 0.72,
  maxSpeed: 46,
};

export const RULES = {
  halfRealSec: 180,
  matchMinTotal: 90,
  groundGoalPts: 1,
  volleyGoalPts: 2,
  pressRadius: 5.4,
  doubleTeamSec: 0.82,
  tiredThreshold: 25,
  possessionRadius: 2.6,
  controlRadius: 2.1,
  volleyMinHeight: 0.65,
  volleyReachRadius: 3.6,
};

export const PLAYER_CFG = {
  baseSpeed: 10.8,
  sprintMult: 1.38,
  carrierMult: 0.91,
  tiredSpeedMult: 0.75,
  tiredJumpMult: 0.68,
  sprintDrain: 18,
  pressDrain: 10,
  jogRecover: 6,
  standRecover: 12,
  volleyBurstCost: 12,
};

export const TEAMS = {
  home: {
    key: 'home',
    short: 'SOLAR',
    name: 'Solar Crest',
    primary: '#E84B15',
    trim: '#FFD166',
    shorts: '#1E242B',
    gkShirt: '#2AA198',
    attackDir: 1,
  },
  away: {
    key: 'away',
    short: 'FJORD',
    name: 'Fjord Vale',
    primary: '#F7FAFF',
    trim: '#164682',
    shorts: '#164682',
    gkShirt: '#7B3FE4',
    attackDir: -1,
  },
};

export const ROSTER = {
  home: [
    { number: 1, name: 'Ciro Penn', short: 'C. Penn', role: 'GK', x: -46.5, z: 0 },
    { number: 2, name: 'Bram Hend', short: 'B. Hend', role: 'DEF', x: -29, z: 12 },
    { number: 4, name: 'Lukas Orlo', short: 'L. Orlo', role: 'DEF', x: -29, z: -12 },
    { number: 8, name: 'Tessa Bram', short: 'T. Bram', role: 'MID', x: -13, z: -15 },
    { number: 10, name: 'Devon Taro', short: 'D. Taro', role: 'MID', x: -11, z: 0 },
    { number: 7, name: 'Nadia Korr', short: 'N. Korr', role: 'MID', x: -13, z: 16 },
    { number: 9, name: 'Marek Solis', short: 'M. Solis', role: 'FWD', x: -2.2, z: 0 },
  ],
  away: [
    { number: 1, name: 'Jonas Keld', short: 'J. Keld', role: 'GK', x: 46.5, z: 0 },
    { number: 2, name: 'Rolf Berg', short: 'R. Berg', role: 'DEF', x: 29, z: -12 },
    { number: 5, name: 'Soren Lind', short: 'S. Lind', role: 'DEF', x: 29, z: 12 },
    { number: 6, name: 'Piotr Noll', short: 'P. Noll', role: 'MID', x: 13, z: 16 },
    { number: 10, name: 'Kian Holm', short: 'K. Holm', role: 'MID', x: 11, z: 0 },
    { number: 11, name: 'Oskar Vane', short: 'O. Vane', role: 'MID', x: 13, z: -15 },
    { number: 9, name: 'Henrik Dal', short: 'H. Dal', role: 'FWD', x: 4.5, z: 0 },
  ],
};

export const AD_BOARDS = [
  { label: 'SOLSTICE BOWL', accent: '#FFD166' },
  { label: 'VOLLEY CROWN 2', accent: '#E84B15' },
  { label: 'CREST SPORTS', accent: '#38BDF8' },
  { label: 'VALE ROAST', accent: '#F59E0B' },
  { label: 'APEX TURF', accent: '#34D399' },
  { label: 'AERO BALL', accent: '#FB7185' },
  { label: 'SUNLINE', accent: '#FBBF24' },
  { label: 'FORGE BOOTS', accent: '#A78BFA' },
];
