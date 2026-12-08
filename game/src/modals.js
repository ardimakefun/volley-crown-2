// Semi-transparent modals for interactive Kickoff tactical selector, Full-Time summary + split-bar stats, and Pause screen.
import { TEAMS } from './config.js';
import { drawShield } from './hud2d.js';
import { FORMATION_ORDER, formatTacticsChip, getTeamTactics, PRESS_ORDER } from './tactics.js';

const KICKOFF_CARD = { x: 362, y: 104, w: 556, h: 200 };
const PILL_X = [596, 698, 800];
const PILL_W = 92;
const PILL_H = 22;
const FORM_ROW_Y = KICKOFF_CARD.y + 89;
const PRESS_ROW_Y = KICKOFF_CARD.y + 117;
const CTA_RECT = { x: 540, y: KICKOFF_CARD.y + 168, w: 200, h: 24 };

function inRect(cx, cy, rx, ry, rw, rh) {
  return cx >= rx && cx <= rx + rw && cy >= ry && cy <= ry + rh;
}

export function hitTestKickoffCard(cx, cy) {
  for (let i = 0; i < FORMATION_ORDER.length; i += 1) {
    if (inRect(cx, cy, PILL_X[i], FORM_ROW_Y, PILL_W, PILL_H)) {
      return { type: 'formation', value: FORMATION_ORDER[i] };
    }
  }
  for (let i = 0; i < PRESS_ORDER.length; i += 1) {
    if (inRect(cx, cy, PILL_X[i], PRESS_ROW_Y, PILL_W, PILL_H)) {
      return { type: 'press', value: PRESS_ORDER[i] };
    }
  }
  if (inRect(cx, cy, CTA_RECT.x, CTA_RECT.y, CTA_RECT.w, CTA_RECT.h)) {
    return { type: 'kickoff', value: true };
  }
  return null;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function drawCrownIcon(ctx, cx, cy, size = 12, color = '#FFD166') {
  ctx.save();
  ctx.translate(cx, cy);
  const s = size * 0.5;
  ctx.beginPath();
  ctx.moveTo(-s, s * 0.65);
  ctx.lineTo(-s, -s * 0.35);
  ctx.lineTo(-s * 0.42, s * 0.12);
  ctx.lineTo(0, -s * 0.72);
  ctx.lineTo(s * 0.42, s * 0.12);
  ctx.lineTo(s, -s * 0.35);
  ctx.lineTo(s, s * 0.65);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

export function renderKickoffCard(ctx, world) {
  // Compact semi-transparent title card (43.4% width <= 45% cap) with selectable formation & press
  const { x, y, w, h } = KICKOFF_CARD;
  const { formation, press } = world ? getTeamTactics(world, 'home') : { formation: '2-3-1', press: 'HIGH' };

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 14;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = 'rgba(11, 18, 30, 0.78)';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.92)';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 3;

  drawCrownIcon(ctx, 444, y + 28, 20, '#FFD166');
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText('VOLLEY CROWN 2', 640, y + 28);
  drawCrownIcon(ctx, 836, y + 28, 20, '#FFD166');

  ctx.fillStyle = '#FDBA74';
  ctx.font = '700 12.5px system-ui, sans-serif';
  ctx.fillText('Solar Crest vs Fjord Vale  ·  Solstice Bowl  ·  7v7', 640, y + 52);

  ctx.fillStyle = '#FDE047';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText('Ground goal = 1 pt  ·  Lofted pass + first-touch volley = 2 pts', 640, y + 72);

  // Interactive Formation selector row
  ctx.shadowBlur = 0;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '800 11.5px system-ui, sans-serif';
  ctx.fillText('FORMATION [F / 1-3]', x + 26, FORM_ROW_Y + PILL_H * 0.5);

  FORMATION_ORDER.forEach((fKey, idx) => {
    const px = PILL_X[idx];
    const active = fKey === formation;
    roundRect(ctx, px, FORM_ROW_Y, PILL_W, PILL_H, 6);
    ctx.fillStyle = active ? '#E84B15' : 'rgba(30, 41, 59, 0.88)';
    ctx.fill();
    ctx.lineWidth = active ? 1.8 : 1.1;
    ctx.strokeStyle = active ? '#FFD166' : 'rgba(148, 163, 184, 0.45)';
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = active ? '#FFFFFF' : '#CBD5E1';
    ctx.font = active ? '900 12px system-ui, sans-serif' : '700 11.5px system-ui, sans-serif';
    ctx.fillText(fKey, px + PILL_W * 0.5, FORM_ROW_Y + PILL_H * 0.5 + 0.5);
  });

  // Interactive Press selector row
  ctx.textAlign = 'left';
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '800 11.5px system-ui, sans-serif';
  ctx.fillText('PRESS LEVEL [T]', x + 26, PRESS_ROW_Y + PILL_H * 0.5);

  PRESS_ORDER.forEach((pKey, idx) => {
    const px = PILL_X[idx];
    const active = pKey === press;
    roundRect(ctx, px, PRESS_ROW_Y, PILL_W, PILL_H, 6);
    ctx.fillStyle = active ? '#DC2626' : 'rgba(30, 41, 59, 0.88)';
    ctx.fill();
    ctx.lineWidth = active ? 1.8 : 1.1;
    ctx.strokeStyle = active ? '#FFD166' : 'rgba(148, 163, 184, 0.45)';
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = active ? '#FFFFFF' : '#CBD5E1';
    ctx.font = active ? '900 12px system-ui, sans-serif' : '700 11.5px system-ui, sans-serif';
    ctx.fillText(pKey, px + PILL_W * 0.5, PRESS_ROW_Y + PILL_H * 0.5 + 0.5);
  });

  // Controls strip
  ctx.textAlign = 'center';
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '600 10.5px system-ui, sans-serif';
  ctx.fillText('WASD Move · LMB Pass · RMB Loft · Space Volley · Shift Sprint · E Press', 640, y + 153);

  // CTA pill
  roundRect(ctx, CTA_RECT.x, CTA_RECT.y, CTA_RECT.w, CTA_RECT.h, 6);
  ctx.fillStyle = '#E84B15';
  ctx.fill();
  ctx.strokeStyle = '#FFD166';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 12px system-ui, sans-serif';
  ctx.fillText('ENTER — KICK OFF', 640, CTA_RECT.y + CTA_RECT.h * 0.5 + 0.5);
  ctx.restore();
}

export function renderFullTimeModal(ctx, world, stats) {
  const { match } = world;
  // Compact semi-transparent modal (40.0% width <= 50% cap) keeping pitch and both goals visible around it
  const x = 384;
  const y = 138;
  const w = 512;
  const h = 444;
  const pad = 26;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 14;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = 'rgba(11, 18, 30, 0.80)';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.92)';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 3;
  ctx.fillStyle = '#FFD166';
  ctx.font = '800 12.5px system-ui, sans-serif';
  ctx.fillText('FULL TIME  ·  GROUND +1 / VOLLEY +2', 640, y + 20);

  // Teams & Score
  ctx.shadowBlur = 0;
  drawShield(ctx, x + 42, y + 49, TEAMS.home.primary, TEAMS.home.trim, false);
  drawShield(ctx, x + w - 42, y + 49, TEAMS.away.primary, TEAMS.away.trim, true);

  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 3;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SOLAR CREST', x + 62, y + 49);
  ctx.textAlign = 'right';
  ctx.fillText('FJORD VALE', x + w - 62, y + 49);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFD166';
  ctx.font = '900 32px system-ui, sans-serif';
  ctx.fillText(`${stats.home.points} – ${stats.away.points}`, 640, y + 49);

  // Tactics summary line
  ctx.shadowBlur = 0;
  ctx.font = '800 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#FDBA74';
  ctx.fillText(formatTacticsChip(world, 'home'), x + pad, y + 73);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#94A3B8';
  ctx.font = '700 10.5px system-ui, sans-serif';
  ctx.fillText('TACTICS', 640, y + 73);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#93C5FD';
  ctx.font = '800 11px system-ui, sans-serif';
  ctx.fillText(formatTacticsChip(world, 'away'), x + w - pad, y + 73);

  // Divider
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.30)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + pad, y + 86);
  ctx.lineTo(x + w - pad, y + 86);
  ctx.stroke();

  // Two-column scorers proving +1 / +2 arithmetic
  const homeScorers = match.scorers.filter((s) => s.team === 'home');
  const awayScorers = match.scorers.filter((s) => s.team === 'away');
  const maxScorerRows = Math.max(1, Math.min(4, Math.max(homeScorers.length, awayScorers.length)));

  ctx.font = '700 11.5px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 3;
  for (let i = 0; i < maxScorerRows; i += 1) {
    const ry = y + 101 + i * 17;
    const hs = homeScorers[i];
    if (hs) {
      ctx.textAlign = 'left';
      ctx.fillStyle = hs.isVolley ? '#FDE047' : '#E2E8F0';
      const lineText = `${hs.name} ${hs.minute}'  ${hs.isVolley ? '(+2 VOLLEY)' : '(+1)'}`;
      ctx.fillText(lineText, x + pad, ry);
      if (hs.isVolley) {
        const tw = ctx.measureText(lineText).width;
        drawCrownIcon(ctx, x + pad + tw + 10, ry - 1, 10, '#FFD166');
      }
    }
    const as = awayScorers[i];
    if (as) {
      ctx.textAlign = 'right';
      ctx.fillStyle = as.isVolley ? '#93C5FD' : '#E2E8F0';
      const lineText = `${as.name} ${as.minute}'  ${as.isVolley ? '(+2 VOLLEY)' : '(+1)'}`;
      ctx.fillText(lineText, x + w - pad, ry);
      if (as.isVolley) {
        const tw = ctx.measureText(lineText).width;
        drawCrownIcon(ctx, x + w - pad - tw - 10, ry - 1, 10, '#60A5FA');
      }
    }
  }

  // Stats table with split colour bars
  const statStartY = y + 166;
  const rows = [
    {
      label: 'Goals (1× / 2× Volley)',
      leftText: `${stats.home.goals} (${stats.home.groundGoals}/${stats.home.volleyGoals})`,
      rightText: `${stats.away.goals} (${stats.away.groundGoals}/${stats.away.volleyGoals})`,
      lv: stats.home.goals,
      rv: stats.away.goals,
    },
    {
      label: 'Possession',
      leftText: `${stats.homePoss}%`,
      rightText: `${stats.awayPoss}%`,
      lv: stats.homePoss,
      rv: stats.awayPoss,
    },
    {
      label: 'Shots (on target)',
      leftText: `${stats.home.shots} (${stats.home.shotsOnTarget})`,
      rightText: `${stats.away.shots} (${stats.away.shotsOnTarget})`,
      lv: stats.home.shots,
      rv: stats.away.shots,
    },
    {
      label: 'Passes completed',
      leftText: `${stats.home.passesCompleted}/${stats.home.passesAttempted}`,
      rightText: `${stats.away.passesCompleted}/${stats.away.passesAttempted}`,
      lv: stats.home.passesCompleted,
      rv: stats.away.passesCompleted,
    },
    {
      label: 'Lofted feeds into box',
      leftText: `${stats.home.loftedFeeds}`,
      rightText: `${stats.away.loftedFeeds}`,
      lv: stats.home.loftedFeeds,
      rv: stats.away.loftedFeeds,
    },
    {
      label: 'First-touch volleys',
      leftText: `${stats.home.volleysAttempted}`,
      rightText: `${stats.away.volleysAttempted}`,
      lv: stats.home.volleysAttempted,
      rv: stats.away.volleysAttempted,
    },
    {
      label: 'Press tackles won',
      leftText: `${stats.home.tacklesWon}`,
      rightText: `${stats.away.tacklesWon}`,
      lv: stats.home.tacklesWon,
      rv: stats.away.tacklesWon,
    },
  ];

  rows.forEach((row, idx) => {
    const ry = statStartY + idx * 29;
    ctx.font = '800 12.5px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FDBA74';
    ctx.fillText(row.leftText, x + pad, ry);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#E2E8F0';
    ctx.font = '700 11.5px system-ui, sans-serif';
    ctx.fillText(row.label, 640, ry);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#93C5FD';
    ctx.font = '800 12.5px system-ui, sans-serif';
    ctx.fillText(row.rightText, x + w - pad, ry);

    const barX = x + pad;
    const barW = w - pad * 2;
    const barY = ry + 10;
    const total = Math.max(1, row.lv + row.rv);
    const leftW = (row.lv / total) * barW;
    ctx.fillStyle = '#E84B15';
    ctx.fillRect(barX, barY, leftW, 5);
    ctx.fillStyle = '#3B82F6';
    ctx.fillRect(barX + leftW, barY, barW - leftW, 5);
  });

  // Footer CTA
  ctx.shadowBlur = 0;
  roundRect(ctx, 540, y + 402, 200, 28, 7);
  ctx.fillStyle = '#E84B15';
  ctx.fill();
  ctx.strokeStyle = '#FFD166';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 13px system-ui, sans-serif';
  ctx.fillText('ENTER — REMATCH', 640, y + 416);
  ctx.restore();
}

export function renderPauseOverlay(ctx) {
  ctx.save();
  roundRect(ctx, 470, 290, 340, 120, 12);
  ctx.fillStyle = 'rgba(13, 21, 34, 0.96)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#FFD166';
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 28px system-ui, sans-serif';
  ctx.fillText('PAUSED', 640, 334);
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText('Press P to resume  ·  Press R for rematch', 640, 376);
  ctx.restore();
}
