// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between four screens: title, play, paused and full time.
//
// ?seed=N fixes the random pattern. ?shot=start|play|goal|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld, EVENT_FULL_TIME, EVENT_GOAL_BLUE, EVENT_GOAL_RED,
  EVENT_KICK, EVENT_SAVE,
} from './world.js';
import { ACTION_CONFIRM, ACTION_PASS, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sound = createSound();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, performance.now() / 1000);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, (x, y) => renderer.toLogical(x, y));
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let shootWasHeld = false;
  let justStarted = false;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    sound.unlock();
    world.reset();
    accumulator = 0;
    justStarted = true;
    screen = SCREEN_PLAY;
    announce('Playing. Merapi in red, Teluk in blue. Two minutes on the clock.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    sound.whistle();
    const margin = world.state.scoreRed - world.state.scoreBlue;
    if (margin > best) {
      best = margin;
      saveBest(best);
    }
    announce(`Full time. Merapi ${world.state.scoreRed}, Teluk ${world.state.scoreBlue}.`);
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
    return actions;
  }

  function step(passPressed) {
    if (screen === SCREEN_TITLE) return;
    const rawClick = input.takeClickShoot();
    const clickAim = justStarted ? null : rawClick;
    justStarted = false;
    const shootHeld = input.shootHeld() || clickAim !== null;
    const shootReleased = shootWasHeld && !shootHeld;
    shootWasHeld = shootHeld;
    const control = {
      move: input.move(),
      shootHeld,
      shootReleased,
      passPressed,
      mouseAim: clickAim || input.mouseAim(),
    };
    const events = world.step(STEP, control);
    if (events & EVENT_KICK) sound.kick();
    if (events & EVENT_SAVE) sound.save();
    if (events & (EVENT_GOAL_RED | EVENT_GOAL_BLUE)) {
      sound.goal();
      announce(world.state.crowd);
    }
    if (events & EVENT_FULL_TIME) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step(!!(actions & ACTION_PASS));
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
      shootWasHeld = input.shootHeld();
    }
    renderer.draw(world.state, screen, best, now / 1000);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Merapi Strikers. Press Space or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
