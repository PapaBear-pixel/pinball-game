// The game itself: balls, score, the LAGOS and NEON rules, ramps, multiball, ball save and the
// high-score table. world.js owns every rule; physics.js owns the movement and table.js owns
// the shape of the table. A step is one fixed 1/60 s tick, so a scripted run always replays.

import {
  BALL,
  BUMPERS,
  FLIPPER,
  INLANES,
  LAGOS_LETTERS,
  NEON_LETTERS,
  PLUNGER,
  RAMPS,
  RULES,
  SCORE,
  SPINNER,
  TABLE,
} from './config.js';
import {
  closestPointOnSegment,
  collideCircleOutside,
  collideFlipper,
  collideSegment,
  createBall,
  createFlipper,
  flipperTip,
  integrateBall,
  swingFlipper,
} from './physics.js';
import {
  collideRamp,
  collideTopArc,
  kickBumper,
  rampEnd,
  tablePosts,
  tableWalls,
  touchingBumper,
  touchingInlane,
  touchingLagosTarget,
  touchingNeonTarget,
  touchingSlingshot,
  touchingSpinner,
} from './table.js';

export const EVENT_NONE = 0;
export const EVENT_LAUNCH = 1;
export const EVENT_BUMPER = 2;
export const EVENT_TARGET = 4;
export const EVENT_RAMP = 8;
export const EVENT_SPINNER = 16;
export const EVENT_SLINGSHOT = 32;
export const EVENT_ROLLOVER = 64;
export const EVENT_FLIPPER = 128;
export const EVENT_DRAIN = 256;
export const EVENT_BALL_SAVE = 512;
export const EVENT_MULTIBALL = 1024;
export const EVENT_RUSH = 2048;
export const EVENT_EXTRA_BALL = 4096;
export const EVENT_OVER = 8192;

const DEGREES = Math.PI / 180;

/** A fresh game: three balls, no score, nothing lit, the first ball waiting on the plunger. */
export function createWorld(random) {
  const state = {
    random,
    score: 0,
    multiplier: 1,
    ballsLeft: RULES.ballsPerGame,
    balls: [],
    ballsInPlay: 0,
    gameOver: false,
    started: false,
    /** The ball on the plunger, waiting to be launched, or null while a ball is in play. */
    plungerBall: null,
    /** True when the waiting ball is a fresh serve (its launch re-arms the ball save). */
    plungerFresh: true,
    plungerCharge: 0,
    charging: false,
    ballSaveSecondsLeft: 0,
    /** The ball save is armed once per ball: a saved ball is served without another save. */
    ballSaveArmed: true,
    rushSecondsLeft: 0,
    lagosLit: LAGOS_LETTERS.map(() => false),
    lagosCompletions: 0,
    neonLit: NEON_LETTERS.map(() => false),
    rampCount: 0,
    rampsThisGame: 0,
    extraBallAwarded: false,
    extraBallsHeld: 0,
    multiball: false,
    spinnerAngle: 0,
    spinnerSpin: 0,
    message: '',
    messageSecondsLeft: 0,
    flashBumper: null,
    flashSecondsLeft: 0,
    slingFlash: null,
    slingFlashSecondsLeft: 0,
    survivalSeconds: 0,
    leftFlipper: createFlipper(
      FLIPPER.leftPivotX,
      FLIPPER.pivotY,
      FLIPPER.length,
      FLIPPER.radius,
      FLIPPER.restDegrees * DEGREES,
      FLIPPER.activeDegrees * DEGREES,
    ),
    rightFlipper: createFlipper(
      FLIPPER.rightPivotX,
      FLIPPER.pivotY,
      FLIPPER.length,
      FLIPPER.radius,
      Math.PI - FLIPPER.restDegrees * DEGREES,
      Math.PI - FLIPPER.activeDegrees * DEGREES,
    ),
    inlanesLit: INLANES.map(() => false),
    /** Seconds before a target can score again, so the ball cannot farm one target. */
    lagosCooldown: LAGOS_LETTERS.map(() => 0),
    neonCooldown: NEON_LETTERS.map(() => 0),
    slingCooldown: { left: 0, right: 0 },
    highScores: [],
    lastEvents: [],
  };
  resetWorld(state);
  return { state, step: (dt, input) => stepWorld(state, dt, input), reset: () => resetWorld(state) };
}

export function resetWorld(state) {
  state.score = 0;
  state.multiplier = 1;
  state.ballsLeft = RULES.ballsPerGame;
  state.balls = [];
  state.ballsInPlay = 0;
  state.gameOver = false;
  state.started = false;
  state.plungerBall = null;
  state.plungerCharge = 0;
  state.charging = false;
  state.ballSaveSecondsLeft = 0;
  state.rushSecondsLeft = 0;
  state.lagosLit = LAGOS_LETTERS.map(() => false);
  state.lagosCompletions = 0;
  state.neonLit = NEON_LETTERS.map(() => false);
  state.rampCount = 0;
  state.rampsThisGame = 0;
  state.extraBallAwarded = false;
  state.extraBallsHeld = 0;
  state.multiball = false;
  state.spinnerAngle = 0;
  state.spinnerSpin = 0;
  state.message = '';
  state.messageSecondsLeft = 0;
  state.flashBumper = null;
  state.flashSecondsLeft = 0;
  state.slingFlash = null;
  state.slingFlashSecondsLeft = 0;
  state.survivalSeconds = 0;
  state.leftFlipper.angle = state.leftFlipper.restAngle;
  state.rightFlipper.angle = state.rightFlipper.restAngle;
  state.inlanesLit = INLANES.map(() => false);
  state.lagosCooldown = LAGOS_LETTERS.map(() => 0);
  state.neonCooldown = NEON_LETTERS.map(() => 0);
  state.slingCooldown = { left: 0, right: 0 };
  state.ballSaveArmed = true;
  state.lastEvents = [];
  serveBall(state);
}

function serveBall(state, armed = true) {
  state.plungerBall = createBall(PLUNGER.ballX, PLUNGER.ballY);
  state.plungerCharge = 0;
  state.charging = false;
  state.plungerFresh = true;
  state.ballSaveArmed = armed;
  state.ballSaveSecondsLeft = armed ? RULES.ballSaveSeconds : 0;
}

function addScore(state, basePoints) {
  const points = basePoints * state.multiplier;
  state.score += points;
  return points;
}

function showMessage(state, message, seconds) {
  state.message = message;
  state.messageSecondsLeft = seconds;
}

function lightLagosLetter(state, index) {
  if (state.lagosLit[index]) return EVENT_NONE;
  state.lagosLit[index] = true;
  if (state.lagosLit.every(Boolean)) return completeLagos(state);
  return EVENT_NONE;
}

function completeLagos(state) {
  state.lagosLit = LAGOS_LETTERS.map(() => false);
  state.lagosCompletions += 1;
  addScore(state, SCORE.lagosComplete);
  if (state.multiplier < RULES.maxMultiplier) state.multiplier += 1;
  state.rushSecondsLeft = RULES.rushSeconds;
  if (state.lagosCompletions >= RULES.lagosForMultiball) {
    state.lagosCompletions = 0;
    startMultiball(state, 3);
    showMessage(state, 'LAGOS x3 — THREE-BALL MULTIBALL!', 3);
    return EVENT_MULTIBALL | EVENT_RUSH;
  }
  showMessage(state, `LAGOS! Multiplier x${state.multiplier} — NEON RUSH!`, 3);
  return EVENT_RUSH;
}

function lightNeonLetter(state, index) {
  if (state.neonLit[index]) return EVENT_NONE;
  state.neonLit[index] = true;
  if (state.neonLit.every(Boolean)) {
    state.neonLit = NEON_LETTERS.map(() => false);
    startMultiball(state, 2);
    showMessage(state, 'NEON! MULTIBALL!', 3);
    return EVENT_MULTIBALL;
  }
  return EVENT_NONE;
}

function startMultiball(state, balls) {
  const extra = balls - 1;
  for (let index = 0; index < extra; index += 1) {
    const ball = createBall(PLUNGER.ballX - 8 * index, PLUNGER.ballY - 4 * index);
    ball.vy = -(700 + state.random() * 500);
    ball.vx = (state.random() - 0.5) * 300;
    state.balls.push(ball);
  }
  state.ballsInPlay += extra;
  state.multiball = true;
  state.ballSaveSecondsLeft = Math.max(state.ballSaveSecondsLeft, RULES.ballSaveSeconds);
}

function launchPlunger(state) {
  const power = PLUNGER.minSpeed + (PLUNGER.maxSpeed - PLUNGER.minSpeed) * state.plungerCharge;
  const ball = state.plungerBall;
  state.plungerBall = null;
  state.plungerCharge = 0;
  state.charging = false;
  ball.vy = -power;
  ball.vx = 0;
  state.balls.push(ball);
  state.ballsInPlay += 1;
  state.started = true;
  // A fresh serve re-arms the ball save; a ball that fell back down the lane and is launched
  // again keeps whatever save time it had left.
  if (state.plungerFresh) state.ballSaveSecondsLeft = RULES.ballSaveSeconds;
  state.plungerFresh = false;
  return EVENT_LAUNCH;
}

function drainBall(state, index) {
  state.balls.splice(index, 1);
  state.ballsInPlay -= 1;
  if (state.ballSaveSecondsLeft > 0) {
    serveBall(state, false);
    showMessage(state, 'BALL SAVED!', 2);
    return EVENT_DRAIN | EVENT_BALL_SAVE;
  }
  if (state.ballsInPlay > 0) {
    state.multiball = false;
    return EVENT_DRAIN;
  }
  state.multiball = false;
  if (state.extraBallsHeld > 0) {
    state.extraBallsHeld -= 1;
    state.ballsLeft += 1;
    showMessage(state, 'EXTRA BALL!', 2);
  }
  state.ballsLeft -= 1;
  if (state.ballsLeft <= 0) {
    state.gameOver = true;
    return EVENT_DRAIN | EVENT_OVER;
  }
  serveBall(state);
  return EVENT_DRAIN;
}

function stepBall(state, ball, dt, events) {
  const substep = dt / 2;
  for (let sub = 0; sub < 2; sub += 1) {
    integrateBall(ball, substep);
    collideTopArc(ball);
    for (const wall of tableWalls()) {
      collideSegment(ball, wall.x1, wall.y1, wall.x2, wall.y2, wall.restitution);
    }
    for (const post of tablePosts()) {
      collideCircleOutside(ball, post.x, post.y, post.radius, 0.4);
    }
    // The flippers are live: a ball they catch while snapping up gets their speed. A ball
    // merely resting on a still flipper is not a hit.
    if (collideFlipper(ball, state.leftFlipper, 0.2) && Math.abs(state.leftFlipper.angularVelocity) > 1) events |= EVENT_FLIPPER;
    if (collideFlipper(ball, state.rightFlipper, 0.2) && Math.abs(state.rightFlipper.angularVelocity) > 1) events |= EVENT_FLIPPER;
    for (const ramp of RAMPS) {
      const inChannel = collideRamp(ball, ramp);
      if (inChannel) {
        const end = rampEnd(ball, ramp);
        if (ball.onRamp !== ramp) {
          ball.onRamp = ramp;
          ball.rampSide = end;
        } else if (ball.rampSide !== end && ball.rampSide !== null) {
          // The ball crossed the whole channel: a completed ramp shot.
          ball.onRamp = null;
          ball.rampSide = null;
          state.rampCount += 1;
          state.rampsThisGame += 1;
          const points = state.multiball ? SCORE.rampMultiball : SCORE.ramp;
          addScore(state, points);
          events |= EVENT_RAMP;
          showMessage(state, `${ramp.name === 'left' ? 'LEFT' : 'RIGHT'} RAMP +${points * state.multiplier}!`, 1.5);
          if (state.rampsThisGame >= RULES.rampsForExtraBall && !state.extraBallAwarded) {
            state.extraBallAwarded = true;
            state.extraBallsHeld += 1;
            events |= EVENT_EXTRA_BALL;
            showMessage(state, '5 RAMPS — EXTRA BALL EARNED!', 3);
          }
        }
      } else if (ball.onRamp === ramp) {
        ball.onRamp = null;
        ball.rampSide = null;
      }
      // A ball that stalls at the top of a ramp's inner arc is balanced, not stuck: nudge it
      // back toward the mouth it came in through, so it rolls out and play goes on.
      if (ball.onRamp === ramp && Math.hypot(ball.vx, ball.vy) < 50) {
        ball.vx += (ball.rampSide === 'left' ? -1 : 1) * 240 * substep;
      }
    }
  }

  // Bumper: a hard kick and points, with a flash the renderer shows. The kick is radial, plus
  // a sideways nudge so a ball dead above a bumper cannot bounce on it vertically forever.
  const bumper = touchingBumper(ball);
  if (bumper) {
    kickBumper(ball, bumper, 780);
    ball.vx += (state.random() - 0.5) * 300;
    addScore(state, state.rushSecondsLeft > 0 ? SCORE.bumperRush : SCORE.bumper);
    state.flashBumper = bumper;
    state.flashSecondsLeft = 0.25;
    events |= EVENT_BUMPER;
  }

  const lagos = touchingLagosTarget(ball);
  if (lagos) {
    const index = LAGOS_LETTERS.indexOf(lagos.letter);
    const wasLit = state.lagosLit[index];
    if (state.lagosCooldown[index] <= 0) {
      addScore(state, SCORE.target);
      if (!wasLit) events |= lightLagosLetter(state, index);
      state.lagosCooldown[index] = 0.6;
      events |= EVENT_TARGET;
    }
    // Knock the ball back off the target, with a sideways nudge so it falls on a new letter
    // instead of farming the same one.
    ball.vy = -Math.abs(ball.vy) - 120;
    ball.vx += (state.random() - 0.5) * 200;
  }

  const neon = touchingNeonTarget(ball);
  if (neon) {
    const index = NEON_LETTERS.indexOf(neon.letter);
    const wasLit = state.neonLit[index];
    if (state.neonCooldown[index] <= 0) {
      addScore(state, SCORE.target);
      if (!wasLit) events |= lightNeonLetter(state, index);
      state.neonCooldown[index] = 0.6;
      events |= EVENT_TARGET;
    }
    // The NEON targets stand on the right wall: knock the ball back left, into the table.
    ball.vx = -Math.abs(ball.vx) - 120;
    ball.vy += (state.random() - 0.5) * 120;
  }

  const inlane = touchingInlane(ball);
  if (inlane && !state.inlanesLit[INLANES.indexOf(inlane)]) {
    state.inlanesLit[INLANES.indexOf(inlane)] = true;
    addScore(state, SCORE.rollover);
    events |= EVENT_ROLLOVER;
    if (state.inlanesLit.every(Boolean)) {
      state.inlanesLit = INLANES.map(() => false);
      addScore(state, SCORE.inlanesBoth);
      showMessage(state, 'BOTH LANES — BONUS +500!', 2);
    }
  }

  if (touchingSpinner(ball)) {
    if (state.spinnerSpin === 0) {
      addScore(state, SCORE.spinner);
      events |= EVENT_SPINNER;
    }
    state.spinnerSpin = 14;
  }

  const sling = touchingSlingshot(ball);
  if (sling && state.slingCooldown[sling.name] <= 0) {
    // The kick faces the table: up and toward the middle, away from the wall behind it.
    const dx = sling.x2 - sling.x1;
    const dy = sling.y2 - sling.y1;
    const length = Math.hypot(dx, dy);
    const nx = sling.name === 'left' ? dy / length : -dy / length;
    const ny = sling.name === 'left' ? -dx / length : dx / length;
    ball.vx += nx * 420;
    ball.vy += ny * 420;
    addScore(state, SCORE.slingshot);
    state.slingFlash = sling.name;
    state.slingFlashSecondsLeft = 0.2;
    state.slingCooldown[sling.name] = 0.3;
    events |= EVENT_SLINGSHOT;
  }

  // A ball that has sat almost still for two seconds, and is not cradled on a flipper, is
  // wedged somewhere: nudge it loose so play never stalls.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < 100) {
    ball.stillSeconds += dt;
    if (ball.stillSeconds > 2 && !touchingFlipper(state, ball)) {
      ball.vx += (state.random() - 0.5) * 300;
      ball.vy -= 180;
      ball.stillSeconds = 0;
    }
  } else {
    ball.stillSeconds = 0;
  }
  return events;
}

/** Whether the ball is resting on (or cradled by) either flipper. */
function touchingFlipper(state, ball) {
  for (const flipper of [state.leftFlipper, state.rightFlipper]) {
    const tip = flipperTip(flipper);
    const closest = closestPointOnSegment(ball.x, ball.y, flipper.pivotX, flipper.pivotY, tip.x, tip.y);
    if (closest.distance < ball.radius + flipper.radius + 4) return true;
  }
  return false;
}

/**
 * One fixed step of the game. `input` carries the flipper states, the plunger charge and a
 * launch request. Returns the events of this step, as EVENT_* flags, and records them on the
 * state for the screenshot scenes and the play-test to read.
 */
export function stepWorld(state, dt, input) {
  let events = EVENT_NONE;
  state.lastEvents = [];

  if (state.gameOver) return events;

  state.leftFlipper.active = Boolean(input.leftFlipper);
  state.rightFlipper.active = Boolean(input.rightFlipper);
  swingFlipper(state.leftFlipper, dt, state.leftFlipper.active ? FLIPPER.upSpeed : FLIPPER.downSpeed);
  swingFlipper(state.rightFlipper, dt, state.rightFlipper.active ? FLIPPER.upSpeed : FLIPPER.downSpeed);

  if (state.plungerBall) {
    if (input.charging) {
      state.charging = true;
      state.plungerCharge = Math.min(1, state.plungerCharge + dt / 1.2);
    } else if (input.launch || (state.charging && !input.charging)) {
      events |= launchPlunger(state);
    }
  }

  for (let index = state.balls.length - 1; index >= 0; index -= 1) {
    const ball = state.balls[index];
    events = stepBall(state, ball, dt, events);
    if (ball.y > TABLE.drainY) {
      events |= drainBall(state, index);
      if (state.gameOver) break;
    }
  }

  // A ball that falls back down the plunger lane and comes to rest on its floor is returned
  // to the plunger, so a weak launch never strands a ball in the lane.
  if (!state.plungerBall && !state.gameOver) {
    for (let index = state.balls.length - 1; index >= 0; index -= 1) {
      const ball = state.balls[index];
      if (ball.x > TABLE.laneDividerX + 4 && ball.y > 640 && Math.hypot(ball.vx, ball.vy) < 60) {
        state.balls.splice(index, 1);
        state.ballsInPlay -= 1;
        state.plungerBall = createBall(PLUNGER.ballX, PLUNGER.ballY);
        state.plungerCharge = 0;
        state.charging = false;
        state.plungerFresh = false;
        break;
      }
    }
  }

  if (state.rushSecondsLeft > 0) {
    state.rushSecondsLeft -= dt;
    if (state.rushSecondsLeft <= 0) state.rushSecondsLeft = 0;
  }
  for (let index = 0; index < state.lagosCooldown.length; index += 1) {
    if (state.lagosCooldown[index] > 0) state.lagosCooldown[index] -= dt;
  }
  for (let index = 0; index < state.neonCooldown.length; index += 1) {
    if (state.neonCooldown[index] > 0) state.neonCooldown[index] -= dt;
  }
  if (state.slingCooldown.left > 0) state.slingCooldown.left -= dt;
  if (state.slingCooldown.right > 0) state.slingCooldown.right -= dt;
  if (state.ballSaveSecondsLeft > 0) {
    state.ballSaveSecondsLeft -= dt;
    if (state.ballSaveSecondsLeft <= 0) state.ballSaveSecondsLeft = 0;
  }
  if (state.messageSecondsLeft > 0) {
    state.messageSecondsLeft -= dt;
    if (state.messageSecondsLeft <= 0) {
      state.message = '';
      state.messageSecondsLeft = 0;
    }
  }
  if (state.flashSecondsLeft > 0) state.flashSecondsLeft -= dt;
  if (state.slingFlashSecondsLeft > 0) state.slingFlashSecondsLeft -= dt;
  if (state.spinnerSpin > 0) {
    state.spinnerAngle += state.spinnerSpin * dt;
    state.spinnerSpin = Math.max(0, state.spinnerSpin - dt * 20);
  }

  // A point a second for keeping a ball alive, times the multiplier.
  if (state.ballsInPlay > 0) {
    state.survivalSeconds += dt;
    if (state.survivalSeconds >= 1) {
      state.survivalSeconds -= 1;
      addScore(state, SCORE.survivalPerSecond);
    }
  }

  if (events & EVENT_MULTIBALL) state.multiball = true;
  state.lastEvents.push(events);
  return events;
}

/** The points a bumper is worth right now (NEON RUSH pays five times). */
export function bumperPoints(state) {
  return state.rushSecondsLeft > 0 ? SCORE.bumperRush : SCORE.bumper;
}

export { BALL, BUMPERS, SCORE, TABLE };
