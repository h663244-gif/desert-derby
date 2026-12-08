// Desert Derby match simulation: fixed-step, seeded, no DOM. Five-a-side on
// sand: the ball rolls far (low friction), players sprint through dust, the
// keepers lunge, and the clock runs 2:00 down to FULL TIME.
import {
  BALL_FRICTION,
  BALL_RADIUS,
  BALL_STOP_SPEED,
  DRIBBLE_OFFSET,
  EVENT_GOAL,
  EVENT_OVER,
  GOAL,
  GOAL_BANNER_SECONDS,
  MATCH_SECONDS,
  PASS_SPEED,
  PHASE_GOAL,
  PHASE_OVER,
  PHASE_PLAY,
  PITCH,
  PLAYER_RADIUS,
  SHOOT_SPEED,
  SPEEDS,
  STEAL_TIME,
  STEP,
  TEAMS,
} from './config.js';

const CENTRE = { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };
const MOUTH_TOP = CENTRE.y - GOAL.mouth / 2;
const MOUTH_BOTTOM = CENTRE.y + GOAL.mouth / 2;

// Formation spots, absolute pitch coordinates. Team 0 (CRIMSON) attacks
// right; team 1 (EMERALD) mirrors and attacks left.
const SPOTS = [
  [
    { role: 'gk', x: 140, y: 376 },
    { role: 'df', x: 350, y: 250 },
    { role: 'df', x: 350, y: 502 },
    { role: 'fw', x: 580, y: 300 },
    { role: 'fw', x: 580, y: 452 },
  ],
  [
    { role: 'gk', x: 1140, y: 376 },
    { role: 'df', x: 930, y: 250 },
    { role: 'df', x: 930, y: 502 },
    { role: 'fw', x: 700, y: 300 },
    { role: 'fw', x: 700, y: 452 },
  ],
];

function makePlayer(team, index, spot) {
  return {
    team,
    index,
    role: spot.role,
    num: index + 1,
    x: spot.x,
    y: spot.y,
    vx: 0,
    vy: 0,
    home: { x: spot.x, y: spot.y },
    faceX: TEAMS[team].attacks,
    faceY: 0,
    steal: 0,
    shootCd: 0,
    lunge: 0,
  };
}

function goalTarget(team) {
  // The goal this team attacks: its centre, in absolute coordinates.
  return TEAMS[team].attacks === 1
    ? { x: PITCH.x + PITCH.width, y: CENTRE.y }
    : { x: PITCH.x, y: CENTRE.y };
}

function ownGoal(team) {
  return TEAMS[team].attacks === 1
    ? { x: PITCH.x, y: CENTRE.y }
    : { x: PITCH.x + PITCH.width, y: CENTRE.y };
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function steer(player, tx, ty, speed) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) {
    player.vx = 0;
    player.vy = 0;
    return;
  }
  const slow = dist < 60 ? speed * (dist / 60) : speed;
  player.vx = (dx / dist) * slow;
  player.vy = (dy / dist) * slow;
  player.faceX = dx / dist;
  player.faceY = dy / dist;
}

export function createWorld(rng) {
  const state = {
    rng,
    time: 0,
    timeLeft: MATCH_SECONDS,
    score: [0, 0],
    phase: PHASE_PLAY,
    phaseT: 0,
    banner: '',
    players: [],
    ball: { x: CENTRE.x, y: CENTRE.y, vx: 0, vy: 0 },
    carrier: -1,
    freeT: 0,
    kickoffTeam: 0,
    controlled: -1,
    dust: [],
    lastGoalTeam: -1,
  };

  function reset(kickoffTeam) {
    state.timeLeft = MATCH_SECONDS;
    state.score = [0, 0];
    state.phase = PHASE_PLAY;
    state.phaseT = 0;
    state.banner = '';
    state.kickoffTeam = kickoffTeam;
    state.players = [];
    for (let team = 0; team < 2; team += 1) {
      for (let i = 0; i < 5; i += 1) state.players.push(makePlayer(team, i, SPOTS[team][i]));
    }
    // The kicking team's lead forward starts on the ball.
    const kicker = state.players[kickoffTeam * 5 + 3];
    kicker.x = CENTRE.x - TEAMS[kickoffTeam].attacks * 26;
    kicker.y = CENTRE.y;
    state.ball = { x: CENTRE.x, y: CENTRE.y, vx: 0, vy: 0 };
    state.carrier = kickoffTeam * 5 + 3;
    state.freeT = 0;
    state.dust = [];
    state.lastGoalTeam = -1;
    state.controlled = -1;
  }

  function kickoffAfterGoal(concededTeam) {
    state.phase = PHASE_PLAY;
    state.phaseT = 0;
    state.banner = '';
    state.kickoffTeam = concededTeam;
    state.players = [];
    for (let team = 0; team < 2; team += 1) {
      for (let i = 0; i < 5; i += 1) state.players.push(makePlayer(team, i, SPOTS[team][i]));
    }
    const kicker = state.players[concededTeam * 5 + 3];
    kicker.x = CENTRE.x - TEAMS[concededTeam].attacks * 26;
    kicker.y = CENTRE.y;
    state.ball = { x: CENTRE.x, y: CENTRE.y, vx: 0, vy: 0 };
    state.carrier = concededTeam * 5 + 3;
    state.freeT = 0;
    state.dust = [];
  }

  function nearestToBall(team) {
    let best = -1;
    let bestDist = Infinity;
    for (const p of state.players) {
      if (p.team !== team) continue;
      const d = Math.hypot(p.x - state.ball.x, p.y - state.ball.y);
      if (d < bestDist) {
        bestDist = d;
        best = p.team * 5 + p.index;
      }
    }
    return best;
  }

  function releaseBall(vx, vy) {
    state.ball.vx = vx;
    state.ball.vy = vy;
    state.carrier = -1;
    state.freeT = 0.28;
  }

  function shootFrom(player, aimX, aimY) {
    const dx = aimX - state.ball.x;
    const dy = aimY - state.ball.y;
    const len = Math.hypot(dx, dy) || 1;
    releaseBall((dx / len) * SHOOT_SPEED, (dy / len) * SHOOT_SPEED);
    player.shootCd = 0.6;
  }

  function passFrom(player, aimX, aimY) {
    // Pick the teammate best aligned with the aim direction, preferring one
    // upfield; fall back to the nearest teammate.
    let best = null;
    let bestScore = -Infinity;
    const dx = aimX - player.x;
    const dy = aimY - player.y;
    const aimLen = Math.hypot(dx, dy) || 1;
    for (const mate of state.players) {
      if (mate.team !== player.team || mate === player) continue;
      const mx = mate.x - player.x;
      const my = mate.y - player.y;
      const dist = Math.hypot(mx, my) || 1;
      const align = (mx * dx + my * dy) / (dist * aimLen);
      const upfield = (mate.x - player.x) * TEAMS[player.team].attacks;
      const score = align * 2 + upfield / 400 - dist / 900;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    if (!best) return;
    const lead = 0.35;
    const tx = best.x + best.vx * lead;
    const ty = best.y + best.vy * lead;
    const px = tx - state.ball.x;
    const py = ty - state.ball.y;
    const len = Math.hypot(px, py) || 1;
    releaseBall((px / len) * PASS_SPEED, (py / len) * PASS_SPEED);
    player.shootCd = 0.35;
  }

  function aiDrive(player, dt) {
    const ball = state.ball;
    const carrier = state.carrier >= 0 ? state.players[state.carrier] : null;
    const target = goalTarget(player.team);
    const own = ownGoal(player.team);
    player.shootCd = Math.max(0, player.shootCd - dt);

    if (player.role === 'gk') {
      // Track the ball along the line, lunge when a fast ball comes in.
      const guardX = own.x + (TEAMS[player.team].attacks === 1 ? 26 : -26);
      const guardY = clamp(ball.y, MOUTH_TOP - 10, MOUTH_BOTTOM + 10);
      const ballComing =
        Math.hypot(ball.vx, ball.vy) > 240 &&
        Math.abs(ball.x - own.x) < 210 &&
        Math.sign(ball.vx) === -TEAMS[player.team].attacks;
      if (ballComing && player.lunge <= 0) player.lunge = 0.45;
      if (player.lunge > 0) {
        player.lunge -= dt;
        steer(player, ball.x, ball.y, SPEEDS.keeperLunge);
      } else {
        steer(player, guardX, guardY, SPEEDS.keeper);
      }
      return;
    }

    if (carrier === player) {
      // Dribble at the goal, weaving a little side to side; shoot in range,
      // pass when crowded.
      const distGoal = Math.hypot(target.x - player.x, target.y - player.y);
      const nearestFoe = nearestFoeDist(player);
      if (distGoal < 330 && player.shootCd <= 0 && rng.next() < dt * 1.6) {
        const corner = rng.next() < 0.5 ? MOUTH_TOP + 14 : MOUTH_BOTTOM - 14;
        shootFrom(player, target.x, corner + rng.range(-8, 8));
        return;
      }
      if (nearestFoe < 36 && player.shootCd <= 0 && rng.next() < dt * 1.4) {
        passFrom(player, target.x, target.y + rng.range(-120, 120));
        return;
      }
      steer(player, target.x, target.y + rng.range(-26, 26), SPEEDS.ai * SPEEDS.carrier);
      return;
    }

    if (carrier && carrier.team === player.team) {
      // Support run: push upfield into space, off the ball.
      const lane = player.role === 'df' ? 0.35 : 0.62;
      const tx = ball.x + TEAMS[player.team].attacks * 210 * lane;
      const ty = player.home.y + (ball.y - CENTRE.y) * 0.25;
      steer(player, clamp(tx, PITCH.x + 40, PITCH.x + PITCH.width - 40), clamp(ty, PITCH.y + 30, PITCH.y + PITCH.height - 30), SPEEDS.ai * 0.85);
      return;
    }

    if (carrier) {
      // Opponent has it: closest presses, the rest drop goal-side.
      const chaser = nearestToBall(player.team);
      if (state.players[chaser] === player) {
        steer(player, ball.x, ball.y, SPEEDS.ai);
      } else {
        const midX = (ball.x + own.x) / 2;
        steer(player, midX + (player.home.x - CENTRE.x) * 0.3, player.home.y + (ball.y - CENTRE.y) * 0.2, SPEEDS.ai * 0.8);
      }
      return;
    }

    // Loose ball: closest chases, the rest hold their shape.
    const chaser = nearestToBall(player.team);
    if (state.players[chaser] === player) {
      steer(player, ball.x, ball.y, SPEEDS.ai);
    } else {
      steer(player, player.home.x, player.home.y + (ball.y - CENTRE.y) * 0.15, SPEEDS.ai * 0.8);
    }
  }

  function nearestFoeDist(player) {
    let best = Infinity;
    for (const other of state.players) {
      if (other.team === player.team) continue;
      best = Math.min(best, Math.hypot(other.x - player.x, other.y - player.y));
    }
    return best;
  }

  function spawnDust(x, y, strength) {
    if (state.dust.length > 90) return;
    state.dust.push({
      x: x + rng.range(-6, 6),
      y: y + rng.range(-3, 5),
      vx: rng.range(-24, 24),
      vy: rng.range(-34, -8),
      life: rng.range(0.35, 0.6),
      max: 0.6,
      r: rng.range(3, 6) * strength,
    });
  }

  function step(dt, human) {
    state.time += dt;
    // Dust always drifts, even between phases.
    for (let i = state.dust.length - 1; i >= 0; i -= 1) {
      const d = state.dust[i];
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vy -= 6 * dt;
      d.life -= dt;
      if (d.life <= 0) state.dust.splice(i, 1);
    }

    if (state.phase === PHASE_OVER) return 0;
    if (state.phase === PHASE_GOAL) {
      state.phaseT -= dt;
      if (state.phaseT <= 0) kickoffAfterGoal(1 - state.lastGoalTeam);
      return 0;
    }

    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      state.phase = PHASE_OVER;
      state.banner = '';
      return EVENT_OVER;
    }
    state.freeT = Math.max(0, state.freeT - dt);

    // Who the human drives: the carrier when we have it, else nearest.
    if (human) {
      state.controlled =
        state.carrier >= 0 && state.players[state.carrier].team === 0
          ? state.carrier
          : nearestToBall(0);
    } else {
      state.controlled = -1;
    }

    for (const player of state.players) {
      if (human && state.players.indexOf(player) === state.controlled) continue;
      aiDrive(player, dt);
    }

    if (human && state.controlled >= 0) {
      const player = state.players[state.controlled];
      const speed = (state.carrier === state.controlled ? SPEEDS.human * SPEEDS.carrier : SPEEDS.human);
      player.vx = human.move.x * speed;
      player.vy = human.move.y * speed;
      if (human.move.x !== 0 || human.move.y !== 0) {
        player.faceX = human.move.x;
        player.faceY = human.move.y;
      }
      if (state.carrier === state.controlled && player.shootCd <= 0) {
        if (human.shoot) {
          const aim = human.aim.seen
            ? human.aim
            : { x: goalTarget(0).x, y: goalTarget(0).y };
          shootFrom(player, aim.x, aim.y);
        } else if (human.pass) {
          const aim = human.aim.seen
            ? human.aim
            : { x: goalTarget(0).x, y: goalTarget(0).y };
          passFrom(player, aim.x, aim.y);
        }
      }
      player.shootCd = Math.max(0, player.shootCd - dt);
    }

    // Integrate players, keep them on the sand, separate overlaps.
    for (const player of state.players) {
      player.x = clamp(player.x + player.vx * dt, PITCH.x + 8, PITCH.x + PITCH.width - 8);
      player.y = clamp(player.y + player.vy * dt, PITCH.y + 8, PITCH.y + PITCH.height - 8);
      const speed = Math.hypot(player.vx, player.vy);
      if (speed > 215 && rng.next() < dt * 7) spawnDust(player.x, player.y + 14, 1);
    }
    for (let i = 0; i < state.players.length; i += 1) {
      for (let j = i + 1; j < state.players.length; j += 1) {
        const a = state.players[i];
        const b = state.players[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const min = PLAYER_RADIUS * 2 - 2;
        if (dist > 0 && dist < min) {
          const push = (min - dist) / 2;
          const nx = dx / dist;
          const ny = dy / dist;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }

    // The ball: carried, or free and rolling on the sand.
    const ball = state.ball;
    if (state.carrier >= 0) {
      const carrier = state.players[state.carrier];
      const fx = carrier.faceX;
      const fy = carrier.faceY;
      const fl = Math.hypot(fx, fy) || 1;
      ball.x = carrier.x + (fx / fl) * DRIBBLE_OFFSET;
      ball.y = carrier.y + (fy / fl) * DRIBBLE_OFFSET;
      ball.vx = 0;
      ball.vy = 0;

      // Tackles: an opponent glued to the carrier wins it after a beat.
      for (const foe of state.players) {
        if (foe.team === carrier.team) continue;
        const d = Math.hypot(foe.x - carrier.x, foe.y - carrier.y);
        if (d < 21) {
          foe.steal += dt;
          if (foe.steal >= STEAL_TIME) {
            state.carrier = state.players.indexOf(foe);
            state.freeT = 0.15;
            for (const p of state.players) p.steal = 0;
            break;
          }
        } else {
          foe.steal = 0;
        }
      }
    } else {
      const decay = Math.exp(-BALL_FRICTION * dt);
      ball.vx *= decay;
      ball.vy *= decay;
      if (Math.hypot(ball.vx, ball.vy) < BALL_STOP_SPEED) {
        ball.vx = 0;
        ball.vy = 0;
      }
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      if (Math.hypot(ball.vx, ball.vy) > 380 && rng.next() < dt * 8) {
        spawnDust(ball.x, ball.y + 7, 0.8);
      }

      // Goal or boards: inside the mouth it is a goal, anywhere else the
      // low desert boards bounce the ball back into play.
      if (ball.x < PITCH.x - 2 && ball.y > MOUTH_TOP && ball.y < MOUTH_BOTTOM) {
        return scoreGoal(1);
      }
      if (ball.x > PITCH.x + PITCH.width + 2 && ball.y > MOUTH_TOP && ball.y < MOUTH_BOTTOM) {
        return scoreGoal(0);
      }
      if (ball.x < PITCH.x + BALL_RADIUS) {
        ball.x = PITCH.x + BALL_RADIUS;
        ball.vx = Math.abs(ball.vx) * 0.7;
      }
      if (ball.x > PITCH.x + PITCH.width - BALL_RADIUS) {
        ball.x = PITCH.x + PITCH.width - BALL_RADIUS;
        ball.vx = -Math.abs(ball.vx) * 0.7;
      }
      if (ball.y < PITCH.y + BALL_RADIUS) {
        ball.y = PITCH.y + BALL_RADIUS;
        ball.vy = Math.abs(ball.vy) * 0.7;
      }
      if (ball.y > PITCH.y + PITCH.height - BALL_RADIUS) {
        ball.y = PITCH.y + PITCH.height - BALL_RADIUS;
        ball.vy = -Math.abs(ball.vy) * 0.7;
      }

      // The keeper smothers a fast ball that reaches him.
      for (const player of state.players) {
        if (player.role !== 'gk') continue;
        const d = Math.hypot(player.x - ball.x, player.y - ball.y);
        if (d < PLAYER_RADIUS + BALL_RADIUS + 8 && Math.hypot(ball.vx, ball.vy) > 120) {
          ball.vx = -ball.vx * 0.45 + rng.range(-60, 60);
          ball.vy = -ball.vy * 0.45 + rng.range(-90, 90);
          ball.x += Math.sign(ball.vx || 1) * 6;
          state.freeT = 0.22;
        }
      }

      // A still-enough ball beside a player is trapped and dribbled.
      if (state.freeT <= 0 && Math.hypot(ball.vx, ball.vy) < 110) {
        let best = -1;
        let bestDist = 25;
        for (let i = 0; i < state.players.length; i += 1) {
          const p = state.players[i];
          const d = Math.hypot(p.x - ball.x, p.y - ball.y);
          if (d < bestDist) {
            bestDist = d;
            best = i;
          }
        }
        if (best >= 0) {
          state.carrier = best;
          const p = state.players[best];
          p.faceX = TEAMS[p.team].attacks;
          p.faceY = 0;
        }
      }
    }
    return 0;
  }

  function scoreGoal(team) {
    state.score[team] += 1;
    state.lastGoalTeam = team;
    state.phase = PHASE_GOAL;
    state.phaseT = GOAL_BANNER_SECONDS;
    state.banner = 'GOAL!';
    state.carrier = -1;
    state.ball.vx = 0;
    state.ball.vy = 0;
    return EVENT_GOAL;
  }

  reset(0);
  return { state, step, reset, goalTarget, ownGoal, centre: CENTRE };
}
