// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot (chase the ball, shoot in range, pass when pressed),
// so the frame is what a real game looks like and the same seed always
// gives the same frame.

import { GOAL, PITCH, STEP } from './config.js';
import { EVENT_FULL_TIME, EVENT_GOAL_BLUE, EVENT_GOAL_RED } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Steer the controlled red player toward the ball and shoot in range. */
function autopilot(world, charge) {
  const state = world.state;
  const player = state.players[state.controlled];
  const ball = state.ball;
  const goalX = PITCH.x + PITCH.width;
  const goalY = PITCH.y + PITCH.height / 2;
  let shootHeld = false;
  let shootReleased = false;
  let mouseAim = null;
  if (ball.owner === player) {
    const dist = Math.hypot(goalX - player.x, goalY - player.y);
    if (dist < 380) {
      charge.time += STEP;
      shootHeld = true;
      mouseAim = { x: goalX + 20, y: goalY - 55 };
      if (charge.time > 0.3) { shootReleased = true; charge.time = 0; }
    }
  }
  const tx = ball.owner === player ? goalX : ball.x;
  const ty = ball.owner === player ? goalY : ball.y;
  const dx = tx - player.x;
  const dy = ty - player.y;
  const len = Math.hypot(dx, dy) || 1;
  const move = { x: dx / len, y: dy / len, sprinting: false };
  if (Math.abs(dx) < 12) move.x = 0;
  if (Math.abs(dy) < 12) move.y = 0;
  return { move, shootHeld, shootReleased, passPressed: false, mouseAim };
}

function playFor(world, seconds, stopOnGoal) {
  const charge = { time: 0 };
  let events = 0;
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    events = world.step(STEP, autopilot(world, charge));
    if (stopOnGoal && (events & (EVENT_GOAL_RED | EVENT_GOAL_BLUE))) return events;
    if (events & EVENT_FULL_TIME) return events;
  }
  return events;
}

export function stageShot(name, world) {
  if (name === 'start') {
    world.reset();
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    world.reset();
    playFor(world, 38, false);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'goal') {
    world.reset();
    playFor(world, 25, true);
    // If the autopilot has not scored yet, set up a close-range shot and
    // try again a few times: the cover scene must show a real celebration.
    for (let attempt = 0; attempt < 8 && world.state.phase !== 'celebrate'; attempt += 1) {
      const state = world.state;
      const striker = state.players[3];
      striker.x = PITCH.x + PITCH.width - 220;
      striker.y = PITCH.y + PITCH.height / 2;
      state.ball.owner = striker;
      state.ball.x = striker.x + 20;
      state.ball.y = striker.y + 14;
      state.controlled = 3;
      const charge = { time: 0 };
      for (let i = 0; i < 90; i += 1) {
        const control = { move: { x: 1, y: 0, sprinting: false }, shootHeld: i < 30, shootReleased: i === 30, passPressed: false, mouseAim: { x: PITCH.x + PITCH.width + 20, y: PITCH.y + PITCH.height / 2 - 55 } };
        const events = world.step(STEP, control);
        void charge;
        if (events & (EVENT_GOAL_RED | EVENT_GOAL_BLUE)) break;
        if (world.state.phase !== 'play') break;
      }
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // end: play the whole 2-minute match out, celebrations included.
  world.reset();
  playFor(world, 200, false);
  return { screen: SCREEN_OVER, best: 0 };
}

export { GOAL };
