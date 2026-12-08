// The screenshot scenes behind ?shot=start|play|multiball|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot that
// launches the ball and flips a flipper when the ball drops toward it, so the frame is what a
// short game really looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_DRAIN, EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 30;
const MULTIBALL_SECONDS = 14;
const END_LIMIT_SECONDS = 600;

/**
 * The autopilot: launch when a ball waits on the plunger, and flip the flipper on the side the
 * ball is falling toward. `flip` is false for the end scene's clumsy pilot, which never flips
 * and so drains every ball. `skill` is how early it reacts.
 */
export function autopilotInput(state, skill, flip = true) {
  const input = { leftFlipper: false, rightFlipper: false, charging: false, launch: false };
  if (state.plungerBall) {
    // Charge fully, then let go: a full-power launch that clears the top arc and orbits.
    if (state.plungerCharge < 1) {
      input.charging = true;
      return input;
    }
    input.launch = true;
    return input;
  }
  if (!flip) return input;
  for (const ball of state.balls) {
    if (ball.vy < 80 || ball.y < 480) continue;
    const reactAt = 640 - skill * 120;
    if (ball.y < reactAt) continue;
    if (ball.x < 380) input.leftFlipper = true;
    else input.rightFlipper = true;
  }
  return input;
}

function runFor(world, seconds, skill) {
  const steps = Math.floor(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    const events = world.step(STEP, autopilotInput(world.state, skill));
    if (events & EVENT_OVER) return true;
  }
  return false;
}

/**
 * Set `world` to the named scene (start, play, multiball or end; any other name is start) and
 * return the screen to draw over it and the high scores to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'multiball' && name !== 'end') {
    // The attract scene: a few seconds in, the ball still waiting on the plunger.
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { leftFlipper: false, rightFlipper: false, charging: false, launch: false });
    }
    return { screen: SCREEN_TITLE, highScores: [] };
  }
  if (name === 'play') {
    const over = runFor(world, PLAY_SECONDS, 1);
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, highScores: [{ score: world.state.score }] };
  }
  if (name === 'multiball') {
    // Play a while to build a score, then light NEON by hand and let the balls fly: the frame
    // is a real multiball, staged through the game's own rules.
    runFor(world, 12, 1);
    world.state.neonLit = [true, true, true];
    world.state.ballsInPlay = world.state.balls.length;
    const { state } = world;
    const extra = 2;
    for (let index = 0; index < extra; index += 1) {
      const ball = { x: 680 - 8 * index, y: 657 - 4 * index, vx: (state.random() - 0.5) * 300, vy: -(700 + state.random() * 500), radius: 11, onRamp: null, rampSide: null };
      state.balls.push(ball);
    }
    state.ballsInPlay += extra;
    state.multiball = true;
    state.ballSaveSecondsLeft = 8;
    state.message = 'NEON! MULTIBALL!';
    state.messageSecondsLeft = 3;
    const over = runFor(world, MULTIBALL_SECONDS, 0.8);
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, highScores: [{ score: world.state.score }] };
  }
  // The end scene: a clumsy pilot that never flips, so all three balls drain. Ball save is off
  // for this scene, so every drain costs a ball and the game ends.
  for (let index = 0; index < END_LIMIT_SECONDS / STEP; index += 1) {
    world.state.ballSaveSecondsLeft = 0;
    const events = world.step(STEP, autopilotInput(world.state, 1, false));
    if (events & EVENT_OVER) break;
  }
  const finalScore = world.state.score;
  return { screen: SCREEN_OVER, highScores: [{ score: finalScore }] };
}
