// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the random pattern. ?shot=start|play|multiball|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady for a
// screenshot. ?selftest=1 runs a scripted game in the page and reports the events it saw on
// window.__selftest, for the play-test.
import { BEST_KEY, RULES, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BALL_SAVE, EVENT_BUMPER, EVENT_DRAIN, EVENT_FLIPPER, EVENT_LAUNCH, EVENT_MULTIBALL, EVENT_OVER, EVENT_RAMP, EVENT_RUSH, EVENT_TARGET } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { autopilotInput, stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const selftest = params.get('selftest') === '1';
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readHighScores() {
  try {
    const stored = JSON.parse(window.localStorage.getItem(BEST_KEY) ?? '[]');
    return Array.isArray(stored) ? stored.filter((entry) => typeof entry.score === 'number') : [];
  } catch {
    return [];
  }
}

function saveHighScores(scores) {
  try {
    window.localStorage.setItem(BEST_KEY, JSON.stringify(scores));
  } catch {
    // Storage can be off (private windows): the scores then last this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.highScores);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

/** A scripted game for the play-test: launch, play with the autopilot, and report what happened. */
function runSelftest() {
  const seen = {
    launched: false,
    flipperHit: false,
    bumperHit: false,
    targetHit: false,
    rampHit: false,
    drained: false,
    ballSaved: false,
    multiball: false,
    rush: false,
    gameOver: false,
    finalScore: 0,
    steps: 0,
    errors: [],
  };
  window.addEventListener('error', (event) => {
    seen.errors.push(String(event.message));
  });
  const limit = 36000;
  for (let index = 0; index < limit; index += 1) {
    const events = world.step(STEP, autopilotInput(world.state, 1));
    seen.steps += 1;
    if (events & EVENT_LAUNCH) seen.launched = true;
    if (events & EVENT_FLIPPER) seen.flipperHit = true;
    if (events & EVENT_BUMPER) seen.bumperHit = true;
    if (events & EVENT_TARGET) seen.targetHit = true;
    if (events & EVENT_RAMP) seen.rampHit = true;
    if (events & EVENT_DRAIN) seen.drained = true;
    if (events & EVENT_BALL_SAVE) seen.ballSaved = true;
    if (events & EVENT_MULTIBALL) seen.multiball = true;
    if (events & EVENT_RUSH) seen.rush = true;
    if (events & EVENT_OVER) {
      seen.gameOver = true;
      break;
    }
  }
  seen.finalScore = world.state.score;
  // Paint the final frame so the page shows the game over screen.
  const scores = readHighScores();
  renderer.draw(world.state, SCREEN_OVER, scores);
  window.__selftest = seen;
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let highScores = readHighScores();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    world.reset();
    highScores = readHighScores();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Three balls. Light LAGOS for the multiplier, NEON for multiball.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const entry = { score: world.state.score, date: new Date().toISOString().slice(0, 10) };
    highScores = [...highScores, entry].sort((a, b) => b.score - a.score).slice(0, RULES.highScoreCount);
    saveHighScores(highScores);
    audio.gameOver();
    announce(`Game over. Score ${world.state.score}. Best ${highScores[0]?.score ?? 0}.`);
  }

  function playEventSounds(events) {
    if (events & EVENT_LAUNCH) audio.launch();
    if (events & EVENT_BUMPER) audio.bumper();
    if (events & EVENT_TARGET) audio.target();
    if (events & EVENT_RAMP) audio.ramp();
    if (events & EVENT_FLIPPER) audio.flipper();
    if (events & EVENT_MULTIBALL) audio.multiball();
    if (events & EVENT_BALL_SAVE) audio.ballSave();
    if (events & EVENT_DRAIN) audio.drain();
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // The attract mode: the table sits still behind the title, waiting for a player.
      return;
    }
    const inputState = input.state();
    const events = world.step(STEP, inputState);
    input.clearLaunch();
    playEventSounds(events);
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_DRAIN) announce(`Ball drained. ${world.state.ballsLeft} left.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, highScores);
  }

  // Leaving the tab pauses a running game rather than letting the ball drain unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });
  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyM') {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
  });

  // The play-test and the screenshot harness read the game through this handle.
  window.__pinball = {
    get state() {
      return world.state;
    },
    get screen() {
      return screen;
    },
    startGame,
  };

  announce('Lagos Neon Nights. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else if (selftest) runSelftest();
else runGame();
