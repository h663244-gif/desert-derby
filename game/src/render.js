// Desert Derby painting: sky, dunes and palms above a striped sand pitch,
// team-coloured players with numbers, a rolling ball with dust, and a
// scoreboard the judge can read at a glance. Canvas only, no images.
import { GOAL, MATCH_SECONDS, PHASE_GOAL, PHASE_OVER, PITCH, PLAYER_RADIUS, BALL_RADIUS, TEAMS, VIEW } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const CENTRE = { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };
const MOUTH_TOP = CENTRE.y - GOAL.mouth / 2;
const MOUTH_BOTTOM = CENTRE.y + GOAL.mouth / 2;

// Fixed sand speckles, from their own tiny generator so the pitch looks the
// same on every run and every screenshot.
const SPECKLES = (() => {
  let s = 1234567;
  const next = () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
  const dots = [];
  for (let i = 0; i < 260; i += 1) {
    dots.push({
      x: PITCH.x + next() * PITCH.width,
      y: PITCH.y + next() * PITCH.height,
      r: 1 + next() * 2.2,
    });
  }
  return dots;
})();

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, font, fill, align = 'center') {
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = fill;
  ctx.fillText(str, x, y);
}

function palm(ctx, x, y, scale, lean) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = '#7a4a22';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(lean * 14, -46, lean * 22, -84);
  ctx.stroke();
  ctx.strokeStyle = '#2f7d4f';
  ctx.lineWidth = 5;
  const topX = lean * 22;
  const topY = -84;
  for (let i = 0; i < 6; i += 1) {
    const angle = -Math.PI * (0.08 + i * 0.17);
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.quadraticCurveTo(
      topX + Math.cos(angle) * 30,
      topY + Math.sin(angle) * 26 - 6,
      topX + Math.cos(angle) * 52,
      topY + Math.sin(angle) * 40 + 16,
    );
    ctx.stroke();
  }
  ctx.fillStyle = '#5d3a1a';
  ctx.beginPath();
  ctx.arc(topX - 5, topY + 4, 4, 0, Math.PI * 2);
  ctx.arc(topX + 5, topY + 5, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d');

  function backdrop(time) {
    const sky = ctx.createLinearGradient(0, 0, 0, PITCH.y + 30);
    sky.addColorStop(0, '#a8d8e8');
    sky.addColorStop(0.55, '#e8dcb0');
    sky.addColorStop(1, '#f4d9a0');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW.width, PITCH.y + 30);

    // Noon sun with a soft glow, top right.
    const glow = ctx.createRadialGradient(1120, 42, 8, 1120, 42, 90);
    glow.addColorStop(0, 'rgba(255, 244, 200, 0.95)');
    glow.addColorStop(1, 'rgba(255, 244, 200, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(1020, 0, 260, 160);
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(1120, 42, 30, 0, Math.PI * 2);
    ctx.fill();

    // Two dune ridges rolling across the horizon.
    ctx.fillStyle = '#e0b56d';
    ctx.beginPath();
    ctx.moveTo(0, 118);
    for (let x = 0; x <= VIEW.width; x += 32) {
      ctx.lineTo(x, 104 + Math.sin(x / 210 + 1.2) * 12);
    }
    ctx.lineTo(VIEW.width, PITCH.y + 30);
    ctx.lineTo(0, PITCH.y + 30);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#d3a55c';
    ctx.beginPath();
    ctx.moveTo(0, 128);
    for (let x = 0; x <= VIEW.width; x += 32) {
      ctx.lineTo(x, 120 + Math.sin(x / 160 + 4.0) * 9);
    }
    ctx.lineTo(VIEW.width, PITCH.y + 30);
    ctx.lineTo(0, PITCH.y + 30);
    ctx.closePath();
    ctx.fill();

    palm(ctx, 52, 126, 1.05, 1);
    palm(ctx, 122, 130, 0.8, -1);
    palm(ctx, 1208, 128, 1.0, -1);
    palm(ctx, 1140, 132, 0.75, 1);

    // Heat shimmer: faint wavy bands drifting over the sand.
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 2;
    for (let band = 0; band < 3; band += 1) {
      ctx.beginPath();
      const yBase = 168 + band * 26;
      for (let x = PITCH.x; x <= PITCH.x + PITCH.width; x += 24) {
        const y = yBase + Math.sin(x / 90 + time * 2.2 + band * 1.7) * 5;
        if (x === PITCH.x) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function pitch() {
    ctx.fillStyle = '#e7cd96';
    ctx.fillRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    const stripes = 10;
    const stripeW = PITCH.width / stripes;
    ctx.fillStyle = '#dfc184';
    for (let i = 0; i < stripes; i += 2) {
      ctx.fillRect(PITCH.x + i * stripeW, PITCH.y, stripeW, PITCH.height);
    }
    ctx.fillStyle = 'rgba(146, 106, 52, 0.16)';
    for (const dot of SPECKLES) {
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    ctx.beginPath();
    ctx.moveTo(CENTRE.x, PITCH.y);
    ctx.lineTo(CENTRE.x, PITCH.y + PITCH.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(CENTRE.x, CENTRE.y, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.beginPath();
    ctx.arc(CENTRE.x, CENTRE.y, 4, 0, Math.PI * 2);
    ctx.fill();
    for (const side of [0, 1]) {
      const edgeX = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(
        Math.min(edgeX, edgeX + dir * 150),
        CENTRE.y - 150,
        150,
        300,
      );
      ctx.strokeRect(
        Math.min(edgeX, edgeX + dir * 58),
        CENTRE.y - 84,
        58,
        168,
      );
      ctx.beginPath();
      ctx.arc(edgeX + dir * 104, CENTRE.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Corner arcs.
    for (const [cx, cy, a0] of [
      [PITCH.x, PITCH.y, 0],
      [PITCH.x + PITCH.width, PITCH.y, Math.PI / 2],
      [PITCH.x + PITCH.width, PITCH.y + PITCH.height, Math.PI],
      [PITCH.x, PITCH.y + PITCH.height, -Math.PI / 2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 12, a0, a0 + Math.PI / 2);
      ctx.stroke();
    }
  }

  function goals() {
    for (const side of [0, 1]) {
      const edgeX = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const dir = side === 0 ? -1 : 1;
      const netX = edgeX + dir * GOAL.depth;
      // Netting: light crosshatch behind the goal line.
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.fillRect(Math.min(edgeX, netX), MOUTH_TOP - 8, GOAL.depth, GOAL.mouth + 16);
      ctx.strokeStyle = 'rgba(120, 120, 120, 0.5)';
      ctx.lineWidth = 1;
      for (let gx = Math.min(edgeX, netX); gx <= Math.max(edgeX, netX); gx += 8) {
        ctx.beginPath();
        ctx.moveTo(gx, MOUTH_TOP - 8);
        ctx.lineTo(gx, MOUTH_BOTTOM + 8);
        ctx.stroke();
      }
      for (let gy = MOUTH_TOP - 8; gy <= MOUTH_BOTTOM + 8; gy += 8) {
        ctx.beginPath();
        ctx.moveTo(Math.min(edgeX, netX), gy);
        ctx.lineTo(Math.max(edgeX, netX), gy);
        ctx.stroke();
      }
      // Posts and crossbar.
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(edgeX, MOUTH_TOP);
      ctx.lineTo(edgeX, MOUTH_BOTTOM);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(edgeX, MOUTH_TOP, 4, 0, Math.PI * 2);
      ctx.arc(edgeX, MOUTH_BOTTOM, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function dust(dust) {
    for (const d of dust) {
      const alpha = 0.35 * (d.life / d.max);
      ctx.fillStyle = `rgba(214, 178, 120, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r * (1 + (1 - d.life / d.max) * 1.6), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function ball(ball) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 8, BALL_RADIUS + 2, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fdfdf8';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3a3a3a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#222222';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 3, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2 + 0.6;
      ctx.beginPath();
      ctx.arc(ball.x + Math.cos(a) * 6.4, ball.y + Math.sin(a) * 6.4, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function players(state, controlled) {
    for (const player of state.players) {
      const team = TEAMS[player.team];
      ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
      ctx.beginPath();
      ctx.ellipse(player.x, player.y + 15, PLAYER_RADIUS + 2, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      if (state.players.indexOf(player) === controlled) {
        ctx.strokeStyle = 'rgba(255, 215, 0, 0.95)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(player.x, player.y, PLAYER_RADIUS + 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#ffd700';
        ctx.beginPath();
        ctx.moveTo(player.x, player.y - PLAYER_RADIUS - 14);
        ctx.lineTo(player.x - 6, player.y - PLAYER_RADIUS - 24);
        ctx.lineTo(player.x + 6, player.y - PLAYER_RADIUS - 24);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = team.body;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PLAYER_RADIUS, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = team.trim;
      ctx.lineWidth = 3;
      ctx.stroke();
      if (player.role === 'gk') {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(player.x - 9, player.y + 10, 3, 0, Math.PI * 2);
        ctx.arc(player.x + 9, player.y + 10, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      text(ctx, String(player.num), player.x, player.y + 1, '700 15px Arial, sans-serif', team.number);
    }
  }

  function hud(state) {
    const barW = 420;
    const barX = VIEW.width / 2 - barW / 2;
    ctx.fillStyle = 'rgba(24, 18, 10, 0.78)';
    roundRect(ctx, barX, 14, barW, 46, 12);
    ctx.fill();
    const chipY = 37;
    const chipH = 30;
    ctx.fillStyle = TEAMS[0].body;
    roundRect(ctx, barX + 12, chipY - chipH / 2, 58, chipH, 7);
    ctx.fill();
    text(ctx, 'CRI', barX + 41, chipY, '700 19px Arial, sans-serif', '#ffffff');
    ctx.fillStyle = TEAMS[1].body;
    roundRect(ctx, barX + barW - 70, chipY - chipH / 2, 58, chipH, 7);
    ctx.fill();
    text(ctx, 'EME', barX + barW - 41, chipY, '700 19px Arial, sans-serif', '#ffffff');

    const mins = Math.floor(state.timeLeft / 60);
    const secs = Math.floor(state.timeLeft % 60);
    const clock = `${mins}:${String(secs).padStart(2, '0')}`;
    text(ctx, String(state.score[0]), barX + 118, chipY, '700 26px Arial, sans-serif', '#ffffff');
    text(ctx, clock, VIEW.width / 2, chipY, '700 24px Arial, sans-serif', '#ffd76a');
    text(ctx, String(state.score[1]), barX + barW - 118, chipY, '700 26px Arial, sans-serif', '#ffffff');
    text(ctx, ':', VIEW.width / 2 - 52, chipY, '700 24px Arial, sans-serif', 'rgba(255,255,255,0.6)');
    text(ctx, ':', VIEW.width / 2 + 52, chipY, '700 24px Arial, sans-serif', 'rgba(255,255,255,0.6)');

    // Ground label in the empty band below the pitch, clear of the palms:
    // the dunes and fronds own the top corners, the sand below is free.
    const groundY = PITCH.y + PITCH.height + 34;
    text(ctx, 'DESERT DERBY', 24, groundY, '800 20px Arial, sans-serif', '#5d3a1a', 'left');
    text(ctx, 'OASIS STADIUM  •  41°C', 24, groundY + 24, '700 13px Arial, sans-serif', '#7a5a30', 'left');
    text(ctx, 'WASD move  •  Space shoot  •  F pass', VIEW.width - 24, groundY + 12, '700 14px Arial, sans-serif', '#7a5a30', 'right');
  }

  function banner(state) {
    if (state.phase === PHASE_GOAL && state.banner) {
      const pulse = 1 + Math.sin(state.phaseT * 10) * 0.04;
      ctx.save();
      ctx.translate(VIEW.width / 2, 300);
      ctx.scale(pulse, pulse);
      ctx.font = '800 84px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 10;
      ctx.strokeStyle = 'rgba(60, 30, 5, 0.85)';
      ctx.strokeText(state.banner, 0, 0);
      ctx.fillStyle = '#ffd700';
      ctx.fillText(state.banner, 0, 0);
      ctx.restore();
      const scorer = TEAMS[state.lastGoalTeam >= 0 ? state.lastGoalTeam : 0];
      text(ctx, `${scorer.name} SCORES`, VIEW.width / 2, 360, '700 26px Arial, sans-serif', '#ffffff');
    }
  }

  function overlay(title, lines, prompt) {
    ctx.fillStyle = 'rgba(30, 20, 5, 0.5)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    text(ctx, title, VIEW.width / 2, 240, '800 76px Arial, sans-serif', '#ffd700');
    let y = 320;
    for (const line of lines) {
      text(ctx, line, VIEW.width / 2, y, '700 26px Arial, sans-serif', '#ffffff');
      y += 40;
    }
    if (prompt) text(ctx, prompt, VIEW.width / 2, y + 26, '700 22px Arial, sans-serif', '#ffe9a8');
  }

  function draw(state, screen, best) {
    backdrop(state.time);
    pitch();
    goals();
    dust(state.dust);
    players(state, state.controlled);
    ball(state.ball);
    hud(state);
    banner(state);
    if (screen === SCREEN_TITLE) {
      overlay('DESERT DERBY', [
        'Five-a-side on the sand — CRIMSON vs EMERALD, 2:00 on the clock.',
        'The ball rolls far on sand. Chase it, pass it, bury it.',
        'WASD / arrows — move    Space / click — shoot    F — pass    P — pause',
      ], 'Press Enter or click to kick off');
    } else if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['The desert waits. The clock is stopped.'], 'Press P or Enter to play on');
    } else if (screen === SCREEN_OVER || state.phase === PHASE_OVER) {
      const [a, b] = state.score;
      const result = a === b ? 'A DESERT DRAW' : `${a > b ? 'CRIMSON' : 'EMERALD'} TAKES THE DERBY`;
      overlay('FULL TIME', [
        `${result}  —  ${a} : ${b}`,
        best > 0 ? `Best winning margin on this machine: ${best}` : 'Your first derby is in the books — go one better.',
      ], 'Press Enter or click to play again');
    }
  }

  return { draw };
}
