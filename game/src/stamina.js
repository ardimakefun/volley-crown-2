// Player stamina system: sprint/press drain, jog/stand recovery, volley burst, and tired penalties.
import { PLAYER_CFG, RULES } from './config.js';

export function drainPlayerStamina(player, dt, sprinting, pressing, pressDrainMult = 1) {
  let drain = 0;
  if (sprinting) drain += PLAYER_CFG.sprintDrain;
  if (pressing) drain += PLAYER_CFG.pressDrain * pressDrainMult;
  player.stamina = Math.max(0, player.stamina - drain * dt);
}

export function recoverPlayerStamina(player, dt, isMoving) {
  const rate = isMoving ? PLAYER_CFG.jogRecover : PLAYER_CFG.standRecover;
  player.stamina = Math.min(100, player.stamina + rate * dt);
}

export function consumeJumpBurst(player) {
  player.stamina = Math.max(0, player.stamina - PLAYER_CFG.volleyBurstCost);
}

export function isPlayerTired(player) {
  return player.stamina < RULES.tiredThreshold;
}

export function getSpeedFactor(player) {
  return isPlayerTired(player) ? PLAYER_CFG.tiredSpeedMult : 1;
}

export function getJumpFactor(player) {
  return isPlayerTired(player) ? PLAYER_CFG.tiredJumpMult : 1;
}
