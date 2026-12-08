// Crisp 1280x720 2D canvas HUD: scoreboard, clock, rule badge, tactical chip, stamina card, minimap, and projected pitch tags.
import { PITCH, RULES, TEAMS } from './config.js';
import { formatClock, PHASE_GOAL, PHASE_PLAY } from './match.js';
import { countActivePressers } from './pressing.js';
import { formatTacticsChip } from './tactics.js';
import { predictLandingSpot } from './ball3d.js';
import { getActivePlayer } from './world.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function rectsOverlap(a, b, pad = 4) {
  return (
    a.x < b.x + b.w + pad &&
    a.x + a.w + pad > b.x &&
    a.y < b.y + b.h + pad &&
    a.y + a.h + pad > b.y
  );
}

export function drawShield(ctx, cx, cy, primary, trim, isRight = false) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.moveTo(-13, -15);
  ctx.lineTo(13, -15);
  ctx.lineTo(13, 2);
  ctx.quadraticCurveTo(13, 14, 0, 18);
  ctx.quadraticCurveTo(-13, 14, -13, 2);
  ctx.closePath();
  ctx.fillStyle = primary;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = trim;
  ctx.stroke();

  ctx.beginPath();
  if (isRight) {
    ctx.moveTo(-11, -12);
    ctx.lineTo(11, 8);
    ctx.lineTo(11, 2);
    ctx.lineTo(-5, -13);
  } else {
    ctx.rect(-11, -13, 22, 6);
  }
  ctx.fillStyle = trim;
  ctx.fill();
  ctx.restore();
}

function drawMinimap(ctx, world) {
  const x = 540;
  const y = 628;
  const w = 200;
  const h = 78;

  ctx.save();
  roundRect(ctx, x, y, w, h, 8);
  ctx.fillStyle = 'rgba(11, 20, 32, 0.92)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.55)';
  ctx.stroke();

  const pad = 12;
  const px = x + pad;
  const py = y + 8;
  const pw = w - pad * 2;
  const ph = h - 16;

  // Pitch floor inside minimap
  ctx.fillStyle = '#185930';
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(px, py, pw, ph);

  // Halfway line & centre circle
  ctx.beginPath();
  ctx.moveTo(px + pw * 0.5, py);
  ctx.lineTo(px + pw * 0.5, py + ph);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(px + pw * 0.5, py + ph * 0.5, 9, 0, Math.PI * 2);
  ctx.stroke();

  // Penalty boxes
  const boxW = (PITCH.boxL / PITCH.length) * pw;
  const boxH = (PITCH.boxW / PITCH.width) * ph;
  ctx.strokeRect(px, py + (ph - boxH) * 0.5, boxW, boxH);
  ctx.strokeRect(px + pw - boxW, py + (ph - boxH) * 0.5, boxW, boxH);

  // Bold white/gold brackets for BOTH goals (proves both goals even during Volley Cam!)
  const goalH = 18;
  const gy = py + (ph - goalH) * 0.5;
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#FFD166';
  ctx.beginPath();
  ctx.moveTo(px, gy);
  ctx.lineTo(px - 6, gy);
  ctx.lineTo(px - 6, gy + goalH);
  ctx.lineTo(px, gy + goalH);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(px + pw, gy);
  ctx.lineTo(px + pw + 6, gy);
  ctx.lineTo(px + pw + 6, gy + goalH);
  ctx.lineTo(px + pw, gy + goalH);
  ctx.stroke();

  // Players
  const toMX = (wx) => px + ((wx + PITCH.halfL) / PITCH.length) * pw;
  const toMY = (wz) => py + ((wz + PITCH.halfW) / PITCH.width) * ph;

  for (const p of world.players) {
    const mx = toMX(p.x);
    const my = toMY(p.z);
    ctx.beginPath();
    ctx.arc(mx, my, p.id === world.activePlayerId ? 4.2 : 3.2, 0, Math.PI * 2);
    ctx.fillStyle = p.team === 'home' ? '#FF6B2B' : '#F8FAFC';
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = p.team === 'home' ? '#111827' : '#164682';
    ctx.stroke();
  }

  // Ball
  const bx = toMX(world.ball.x);
  const by = toMY(world.ball.z);
  ctx.beginPath();
  ctx.arc(bx, by, 4, 0, Math.PI * 2);
  ctx.fillStyle = world.ball.isVolleyShot || world.ball.airborneFeed ? '#FFD166' : '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#0F1622';
  ctx.stroke();
  ctx.restore();
}

export function renderHud2D(ctx, world, renderer) {
  const { match, ball } = world;
  const homePts = match.stats.home.points;
  const awayPts = match.stats.away.points;

  // 1. Top-centre scoreboard pill
  ctx.save();
  roundRect(ctx, 420, 12, 440, 62, 12);
  ctx.fillStyle = '#0F1724';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.72)';
  ctx.stroke();

  // Team colour blocks
  roundRect(ctx, 428, 20, 128, 46, 8);
  ctx.fillStyle = TEAMS.home.primary;
  ctx.fill();
  drawShield(ctx, 450, 43, TEAMS.home.primary, TEAMS.home.trim, false);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 20px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('SOLAR', 470, 44);

  roundRect(ctx, 724, 20, 128, 46, 8);
  ctx.fillStyle = '#EBF2FC';
  ctx.fill();
  drawShield(ctx, 830, 43, TEAMS.away.primary, TEAMS.away.trim, true);
  ctx.fillStyle = '#123666';
  ctx.font = '900 20px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('FJORD', 808, 44);

  // Big score digits
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${homePts}  –  ${awayPts}`, 640, 45);

  // Clock tab beneath scoreboard
  roundRect(ctx, 558, 74, 164, 28, 8);
  ctx.fillStyle = '#141E30';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.45)';
  ctx.stroke();
  const halfLabel = match.phase === 'fulltime' ? 'FT' : match.half === 1 ? '1ST' : '2ND';
  ctx.fillStyle = '#FFD166';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText(`${formatClock(match)}  ·  ${halfLabel}`, 640, 89);

  // 2. Top-left 2x Volley Rule badge
  const isAirborne = ball.airborneFeed && ball.bounceCount === 0;
  roundRect(ctx, 24, 18, 284, 46, 10);
  ctx.fillStyle = isAirborne ? '#D97706' : '#0F1724';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = isAirborne ? '#FEF08A' : 'rgba(255, 209, 102, 0.5)';
  ctx.stroke();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(isAirborne ? 'AIRBORNE · 2× VOLLEY LIVE!' : 'GROUND +1  ·  VOLLEY +2', 166, 42);

  // 3. Top-right Stadium / Active Press badge
  const carrier = world.players.find((p) => p.id === world.carrierId) ?? null;
  const activePressers = countActivePressers(world, carrier);
  const anyPressing = match.phase === PHASE_PLAY && world.players.some((p) => p.pressing);
  roundRect(ctx, 972, 18, 284, 46, 10);
  ctx.fillStyle = match.phase === PHASE_PLAY && (activePressers >= 2 || anyPressing) ? '#991B1B' : '#0F1724';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle =
    match.phase === PHASE_PLAY && (activePressers >= 2 || anyPressing) ? '#FCA5A5' : 'rgba(148, 163, 184, 0.45)';
  ctx.stroke();
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText(
    match.phase === 'fulltime'
      ? 'FINAL WHISTLE · 7v7'
      : activePressers >= 2
        ? 'DOUBLE PRESS · TRAP!'
        : anyPressing
          ? 'PRESS ACTIVE [E]'
          : 'SOLSTICE BOWL · 7v7',
    1114,
    42,
  );

  // 4. Center hero callout during live 2x volley shot flight
  if (ball.isVolleyShot && match.phase === PHASE_PLAY) {
    roundRect(ctx, 515, 110, 250, 32, 8);
    ctx.fillStyle = 'rgba(180, 83, 9, 0.96)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#FDE047';
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 16px system-ui, sans-serif';
    ctx.fillText('2× VOLLEY STRIKE!', 640, 127);
  }

  // 5. Bottom-left active player stamina card
  const active = getActivePlayer(world);
  if (active && match.phase !== 'fulltime') {
    roundRect(ctx, 24, 634, 316, 70, 10);
    ctx.fillStyle = 'rgba(15, 23, 36, 0.94)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.55)';
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.fillText(`#${active.number} ${active.name.toUpperCase()}`, 40, 654);

    const stamPct = Math.round(active.stamina);
    ctx.textAlign = 'right';
    ctx.fillStyle = stamPct < RULES.tiredThreshold ? '#F87171' : '#FFD166';
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.fillText(`STAMINA ${stamPct}%`, 324, 654);

    // Stamina bar
    roundRect(ctx, 40, 668, 284, 11, 5);
    ctx.fillStyle = '#1E293B';
    ctx.fill();
    const fillW = Math.max(8, (284 * stamPct) / 100);
    roundRect(ctx, 40, 668, fillW, 11, 5);
    ctx.fillStyle = stamPct < RULES.tiredThreshold ? '#EF4444' : stamPct < 50 ? '#F59E0B' : '#22C55E';
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#94A3B8';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillText('LMB Pass · RMB Loft · Space Volley · Shift Sprint · E Press', 40, 693);
  }

  // 6. Minimap (proves both goals always) & Bottom-right Tactical Chip
  drawMinimap(ctx, world);

  if (match.phase !== 'fulltime') {
    roundRect(ctx, 980, 644, 276, 60, 10);
    ctx.fillStyle = 'rgba(15, 23, 36, 0.94)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.55)';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFD166';
    ctx.font = '900 15.5px system-ui, sans-serif';
    ctx.fillText(formatTacticsChip(world, 'home'), 1118, 666);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillText('TACTICS  [F] Form · [T] Press', 1118, 688);
  }

  // 7. Projected pitch micro-tags during live play (2x landing ring, TIRED 15-24%, PRESS)
  if (match.phase === PHASE_PLAY && renderer && world.camera.mode !== 'volley') {
    const drawnBoxes = [];
    const canPlace = (box) => {
      if (box.x < 36 || box.x + box.w > 1244 || box.y < 118 || box.y + box.h > 622) return false;
      return !drawnBoxes.some((b) => rectsOverlap(box, b, 6));
    };

    if (isAirborne) {
      const land = predictLandingSpot(ball);
      const pt = renderer.projectWorld(land.x, 0.2, land.z);
      const box = { x: pt.x - 32, y: pt.y + 12, w: 64, h: 20 };
      if (pt.visible && canPlace(box)) {
        roundRect(ctx, box.x, box.y, box.w, box.h, 5);
        ctx.fillStyle = 'rgba(217, 119, 6, 0.96)';
        ctx.fill();
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '900 11.5px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('2× ZONE', pt.x, box.y + 10.5);
        drawnBoxes.push(box);
      }
    }

    let tiredShown = 0;
    for (const p of world.players) {
      const stamPct = Math.round(p.stamina);
      if (stamPct >= 15 && stamPct <= 24 && tiredShown < 1) {
        const pt = renderer.projectWorld(p.x, p.y + 3.2, p.z);
        const box = { x: pt.x - 39, y: pt.y - 12, w: 78, h: 20 };
        if (pt.visible && canPlace(box)) {
          roundRect(ctx, box.x, box.y, box.w, box.h, 5);
          ctx.fillStyle = 'rgba(153, 27, 27, 0.95)';
          ctx.fill();
          ctx.strokeStyle = '#FCA5A5';
          ctx.lineWidth = 1.3;
          ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '800 11.5px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`TIRED ${stamPct}%`, pt.x, box.y + 10.5);
          drawnBoxes.push(box);
          tiredShown += 1;
        }
      }
    }

    let pressTagsShown = 0;
    for (const p of world.players) {
      if (p.pressing && pressTagsShown < 2) {
        const pt = renderer.projectWorld(p.x, 0.1, p.z + 2.5);
        const box = { x: pt.x - 28, y: pt.y - 10, w: 56, h: 20 };
        if (pt.visible && canPlace(box)) {
          roundRect(ctx, box.x, box.y, box.w, box.h, 5);
          ctx.fillStyle = 'rgba(220, 38, 38, 0.94)';
          ctx.fill();
          ctx.strokeStyle = '#FCA5A5';
          ctx.lineWidth = 1.1;
          ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '800 11.5px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('PRESS', pt.x, box.y + 10.5);
          drawnBoxes.push(box);
          pressTagsShown += 1;
        }
      }
    }
  }

  // 8. Live goal celebration banner
  if (match.phase === PHASE_GOAL && match.lastGoal) {
    const g = match.lastGoal;
    roundRect(ctx, 430, 126, 420, 56, 12);
    ctx.fillStyle = g.isVolley ? '#B45309' : '#0F1724';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#FFD166';
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      g.isVolley ? `2× VOLLEY CROWN!  ${g.name} (+2)` : `GOAL!  ${g.name} (+1)`,
      640,
      155,
    );
  }

  ctx.restore();
}
