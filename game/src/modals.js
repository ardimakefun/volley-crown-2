// Opaque modals for Kickoff title card, Full-Time summary + split-bar stats, and Pause screen.
import { TEAMS } from './config.js';
import { drawShield } from './hud2d.js';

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

export function renderKickoffCard(ctx) {
  // Compact opaque title card over the upper stand (leaves all 14 players, ball, centre circle & both goals clear)
  const x = 260;
  const y = 98;
  const w = 760;
  const h = 166;

  ctx.save();
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = '#0D1522';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#FFD166';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  drawCrownIcon(ctx, 412, y + 40, 24, '#FFD166');
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 46px system-ui, sans-serif';
  ctx.fillText('VOLLEY CROWN 2', 640, y + 42);
  drawCrownIcon(ctx, 868, y + 40, 24, '#FFD166');

  ctx.fillStyle = '#FDBA74';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('Solar Crest vs Fjord Vale  ·  Solstice Bowl  ·  7v7', 640, y + 78);

  ctx.fillStyle = '#E2E8F0';
  ctx.font = '700 13.5px system-ui, sans-serif';
  ctx.fillText(
    'Ground goals count 1. Connect any lofted pass and finish on a first-touch volley before it bounces for 2.',
    640,
    y + 104,
  );

  // Controls strip
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillText(
    'WASD Move  ·  Mouse Aim  ·  LMB Pass  ·  RMB/C Loft  ·  Space Volley/Shoot  ·  Shift Sprint  ·  E Press  ·  Q Switch',
    640,
    y + 126,
  );

  // CTA pill
  roundRect(ctx, 540, y + 137, 200, 24, 6);
  ctx.fillStyle = '#E84B15';
  ctx.fill();
  ctx.strokeStyle = '#FFD166';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 13px system-ui, sans-serif';
  ctx.fillText('ENTER — KICK OFF', 640, y + 150);
  ctx.restore();
}

export function renderFullTimeModal(ctx, world, stats) {
  const { match } = world;
  const x = 330;
  const y = 112;
  const w = 620;
  const h = 496;

  ctx.save();
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = '#0D1522';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#FFD166';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFD166';
  ctx.font = '800 14px system-ui, sans-serif';
  ctx.fillText('FULL TIME  ·  GROUND +1 / VOLLEY +2', 640, y + 26);

  // Teams & Score
  drawShield(ctx, 410, y + 64, TEAMS.home.primary, TEAMS.home.trim, false);
  drawShield(ctx, 870, y + 64, TEAMS.away.primary, TEAMS.away.trim, true);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SOLAR CREST', 436, y + 65);
  ctx.textAlign = 'right';
  ctx.fillText('FJORD VALE', 844, y + 65);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFD166';
  ctx.font = '900 38px system-ui, sans-serif';
  ctx.fillText(`${stats.home.points} – ${stats.away.points}`, 640, y + 65);

  // Divider
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 28, y + 92);
  ctx.lineTo(x + w - 28, y + 92);
  ctx.stroke();

  // Two-column scorers proving +1 / +2 arithmetic
  const homeScorers = match.scorers.filter((s) => s.team === 'home');
  const awayScorers = match.scorers.filter((s) => s.team === 'away');
  const maxScorerRows = Math.max(1, Math.min(4, Math.max(homeScorers.length, awayScorers.length)));

  ctx.font = '700 12.5px system-ui, sans-serif';
  for (let i = 0; i < maxScorerRows; i += 1) {
    const ry = y + 112 + i * 20;
    const hs = homeScorers[i];
    if (hs) {
      ctx.textAlign = 'left';
      ctx.fillStyle = hs.isVolley ? '#FDE047' : '#E2E8F0';
      const tag = hs.isVolley ? `(+2 VOLLEY)` : '(+1)';
      ctx.fillText(`${hs.name} ${hs.minute}'  ${tag}`, x + 36, ry);
      if (hs.isVolley) drawCrownIcon(ctx, x + 210, ry - 1, 11, '#FFD166');
    }
    const as = awayScorers[i];
    if (as) {
      ctx.textAlign = 'right';
      ctx.fillStyle = as.isVolley ? '#93C5FD' : '#E2E8F0';
      const tag = as.isVolley ? `(+2 VOLLEY)` : '(+1)';
      ctx.fillText(`${as.name} ${as.minute}'  ${tag}`, x + w - 36, ry);
      if (as.isVolley) drawCrownIcon(ctx, x + w - 210, ry - 1, 11, '#60A5FA');
    }
  }

  // Stats table with split colour bars
  const statStartY = y + 206;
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
    const ry = statStartY + idx * 34;
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FDBA74';
    ctx.fillText(row.leftText, x + 36, ry);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#CBD5E1';
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText(row.label, 640, ry);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#93C5FD';
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.fillText(row.rightText, x + w - 36, ry);

    const barX = x + 36;
    const barW = w - 72;
    const barY = ry + 11;
    const total = Math.max(1, row.lv + row.rv);
    const leftW = (row.lv / total) * barW;
    ctx.fillStyle = '#E84B15';
    ctx.fillRect(barX, barY, leftW, 5);
    ctx.fillStyle = '#3B82F6';
    ctx.fillRect(barX + leftW, barY, barW - leftW, 5);
  });

  // Footer CTA
  roundRect(ctx, 520, y + 448, 240, 32, 8);
  ctx.fillStyle = '#E84B15';
  ctx.fill();
  ctx.strokeStyle = '#FFD166';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 14px system-ui, sans-serif';
  ctx.fillText('ENTER — REMATCH', 640, y + 465);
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
