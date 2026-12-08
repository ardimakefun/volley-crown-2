// Selectable 7v7 formations (2-3-1, 3-2-1, 2-2-2) and press intensities (LOW, MID, HIGH).
import { TEAMS } from './config.js';

export const FORMATION_ORDER = ['2-3-1', '3-2-1', '2-2-2'];
export const PRESS_ORDER = ['LOW', 'MID', 'HIGH'];

export const FORMATIONS = {
  '2-3-1': {
    key: '2-3-1',
    label: '2-3-1',
    slots: [
      { role: 'GK', x: -46.5, z: 0 },
      { role: 'DEF', x: -29, z: 12 },
      { role: 'DEF', x: -29, z: -12 },
      { role: 'MID', x: -13, z: -15 },
      { role: 'MID', x: -11, z: 0 },
      { role: 'MID', x: -13, z: 16 },
      { role: 'FWD', x: -2.2, z: 0 },
    ],
    attackShift: { DEF: 6, MID: 11, FWD: 16 },
    defenseDrop: { DEF: 5, MID: 2, FWD: 1 },
  },
  '3-2-1': {
    key: '3-2-1',
    label: '3-2-1',
    slots: [
      { role: 'GK', x: -46.5, z: 0 },
      { role: 'DEF', x: -30, z: 15 },
      { role: 'DEF', x: -30, z: -15 },
      { role: 'DEF', x: -27, z: 0 },
      { role: 'MID', x: -12, z: -11 },
      { role: 'MID', x: -12, z: 11 },
      { role: 'FWD', x: -2.2, z: 0 },
    ],
    attackShift: { DEF: 4, MID: 10, FWD: 17 },
    defenseDrop: { DEF: 7, MID: 4, FWD: 2 },
  },
  '2-2-2': {
    key: '2-2-2',
    label: '2-2-2',
    slots: [
      { role: 'GK', x: -46.5, z: 0 },
      { role: 'DEF', x: -29, z: 12 },
      { role: 'DEF', x: -29, z: -12 },
      { role: 'MID', x: -15, z: -14 },
      { role: 'MID', x: -15, z: 14 },
      { role: 'FWD', x: -4.5, z: 8.5 },
      { role: 'FWD', x: -2.2, z: -5.5 },
    ],
    attackShift: { DEF: 7, MID: 12, FWD: 17 },
    defenseDrop: { DEF: 4, MID: 2, FWD: 0 },
  },
};

export const PRESS_LEVELS = {
  LOW: {
    key: 'LOW',
    label: 'LOW',
    pressRadius: 4.0,
    engageRange: 6.2,
    maxPressers: 1,
    staminaDrainMult: 0.65,
    doubleTeamSec: 2.6,
    linePushX: -4,
    tackleAttemptRate: 0.55,
  },
  MID: {
    key: 'MID',
    label: 'MID',
    pressRadius: 5.2,
    engageRange: 8.6,
    maxPressers: 2,
    staminaDrainMult: 1.0,
    doubleTeamSec: 1.95,
    linePushX: 0,
    tackleAttemptRate: 0.95,
  },
  HIGH: {
    key: 'HIGH',
    label: 'HIGH',
    pressRadius: 6.4,
    engageRange: 9.6,
    maxPressers: 3,
    staminaDrainMult: 1.38,
    doubleTeamSec: 1.85,
    linePushX: 3,
    tackleAttemptRate: 1.05,
  },
};

export function createTacticsState() {
  return {
    home: { formation: '2-3-1', press: 'HIGH' },
    away: { formation: '3-2-1', press: 'MID' },
  };
}

export function getTeamTactics(world, teamKey) {
  const state = world.tactics?.[teamKey] ?? { formation: '2-3-1', press: 'MID' };
  const formationDef = FORMATIONS[state.formation] ?? FORMATIONS['2-3-1'];
  const pressCfg = PRESS_LEVELS[state.press] ?? PRESS_LEVELS.MID;
  return {
    formation: formationDef.key,
    press: pressCfg.key,
    formationDef,
    pressCfg,
  };
}

export function getPressConfig(world, teamKey) {
  return getTeamTactics(world, teamKey).pressCfg;
}

export function getFormationAnchor(world, teamKey, slotIndex) {
  const { formationDef } = getTeamTactics(world, teamKey);
  const slot = formationDef.slots[slotIndex] ?? formationDef.slots[0];
  const dir = TEAMS[teamKey].attackDir;
  return {
    x: dir > 0 ? slot.x : -slot.x,
    z: dir > 0 ? slot.z : -slot.z,
    role: slot.role,
    attackShift: formationDef.attackShift,
    defenseDrop: formationDef.defenseDrop,
  };
}

export function applyFormationRoles(world, teamKey) {
  const { formationDef } = getTeamTactics(world, teamKey);
  for (const p of world.players) {
    if (p.team !== teamKey) continue;
    const slot = formationDef.slots[p.slotIndex];
    if (slot) p.role = slot.role;
  }
}

export function setFormation(world, teamKey, formationKey) {
  if (!FORMATIONS[formationKey]) return false;
  if (!world.tactics) world.tactics = createTacticsState();
  world.tactics[teamKey].formation = formationKey;
  applyFormationRoles(world, teamKey);

  // Immediately reflect formation shift on the pitch when selecting tactics on title card
  if (world.match?.phase === 'title') {
    for (const p of world.players) {
      if (p.team !== teamKey) continue;
      const anchor = getFormationAnchor(world, teamKey, p.slotIndex);
      p.x = anchor.x;
      p.z = anchor.z;
      p.vx = 0;
      p.vz = 0;
    }
  }
  return true;
}

export function cycleFormation(world, teamKey) {
  const cur = getTeamTactics(world, teamKey).formation;
  const idx = FORMATION_ORDER.indexOf(cur);
  const next = FORMATION_ORDER[(idx + 1) % FORMATION_ORDER.length];
  setFormation(world, teamKey, next);
  return next;
}

export function setPressLevel(world, teamKey, pressKey) {
  if (!PRESS_LEVELS[pressKey]) return false;
  if (!world.tactics) world.tactics = createTacticsState();
  world.tactics[teamKey].press = pressKey;
  return true;
}

export function cyclePressLevel(world, teamKey) {
  const cur = getTeamTactics(world, teamKey).press;
  const idx = PRESS_ORDER.indexOf(cur);
  const next = PRESS_ORDER[(idx + 1) % PRESS_ORDER.length];
  setPressLevel(world, teamKey, next);
  return next;
}

export function formatTacticsChip(world, teamKey = 'home') {
  const { formation, press } = getTeamTactics(world, teamKey);
  return `${formation} · PRESS ${press}`;
}
