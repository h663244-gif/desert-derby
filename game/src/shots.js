// Screenshot scenes behind ?shot=start|play|action|end. Each one plays the
// real rules forward from a fresh world at the fixed step, with no human
// input, so every frame is what a real match looks like and the same seed
// always gives the same frame.
import { PHASE_OVER, SHOT_CAPTURE_SPEED, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const PLAY_SECONDS = 24;
const ACTION_WARMUP_SECONDS = 18;
const ACTION_LIMIT_SECONDS = 45;
const END_LIMIT_SECONDS = 200;

/** Step the world with nobody at the controls: both teams play themselves. */
function simulate(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    world.step(STEP, null);
    if (world.state.phase === PHASE_OVER) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Unknown names stage the title cover.
 */
export function stageShot(name, world) {
  if (name === 'play') {
    world.reset(0);
    simulate(world, PLAY_SECONDS);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'action') {
    world.reset(0);
    // Let the match settle first, then play until a real shot is flying: a
    // shot leaves at 640 and is still over the capture speed a few steps
    // later, while a pass never tops 430. A few steps more and the shot
    // reads mid-flight in the frame.
    simulate(world, ACTION_WARMUP_SECONDS);
    const cap = Math.floor(ACTION_LIMIT_SECONDS / STEP);
    let caught = false;
    for (let i = 0; i < cap; i += 1) {
      world.step(STEP, null);
      const ball = world.state.ball;
      if (world.state.carrier < 0 && Math.hypot(ball.vx, ball.vy) > SHOT_CAPTURE_SPEED) {
        caught = true;
        break;
      }
      if (world.state.phase === PHASE_OVER) break;
    }
    if (caught) {
      for (let i = 0; i < 4; i += 1) world.step(STEP, null);
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    world.reset(0);
    simulate(world, END_LIMIT_SECONDS);
    return { screen: SCREEN_OVER, best: 0 };
  }
  world.reset(0);
  return { screen: SCREEN_TITLE, best: 0 };
}
