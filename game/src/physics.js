// Ball and player movement on the pitch: friction, bounces off the touch
// lines, and finding the nearest player to a loose ball. No drawing here.

import { BALL, GOAL, PITCH, PLAYER } from './config.js';

export function clampToPitch(player, radius) {
  player.x = Math.min(PITCH.x + PITCH.width - radius, Math.max(PITCH.x + radius, player.x));
  player.y = Math.min(PITCH.y + PITCH.height - radius, Math.max(PITCH.y + radius, player.y));
}

/** Advance a free ball one step. Returns 0; goals are judged by world.js. */
export function moveBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const slow = Math.max(0, 1 - BALL.friction * dt);
  ball.vx *= slow;
  ball.vy *= slow;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > BALL.maxSpeed) {
    ball.vx = (ball.vx / speed) * BALL.maxSpeed;
    ball.vy = (ball.vy / speed) * BALL.maxSpeed;
  }
  const cy = PITCH.y + PITCH.height / 2;
  const inMouth = Math.abs(ball.y - cy) < GOAL.mouth / 2;
  // Top and bottom touch lines always bounce the ball back in.
  if (ball.y < PITCH.y + BALL.radius) { ball.y = PITCH.y + BALL.radius; ball.vy = Math.abs(ball.vy); }
  if (ball.y > PITCH.y + PITCH.height - BALL.radius) { ball.y = PITCH.y + PITCH.height - BALL.radius; ball.vy = -Math.abs(ball.vy); }
  // Goal lines bounce, except inside the mouth where a goal can happen.
  if (!inMouth) {
    if (ball.x < PITCH.x + BALL.radius) { ball.x = PITCH.x + BALL.radius; ball.vx = Math.abs(ball.vx); }
    if (ball.x > PITCH.x + PITCH.width - BALL.radius) { ball.x = PITCH.x + PITCH.width - BALL.radius; ball.vx = -Math.abs(ball.vx); }
  }
  // Behind the goal, stop the ball going far: it is dead until the kick-off.
  if (ball.x < PITCH.x - GOAL.depth - 30) ball.vx = Math.abs(ball.vx) * 0.2;
  if (ball.x > PITCH.x + PITCH.width + GOAL.depth + 30) ball.vx = -Math.abs(ball.vx) * 0.2;
  return 0;
}

/** The nearest player within `reach` of the ball, or null. */
export function nearestToBall(players, ball, reach) {
  let best = null;
  let bestDistance = Infinity;
  for (const p of players) {
    const d = Math.hypot(ball.x - p.x, ball.y - p.y);
    if (d < reach && d < bestDistance) { best = p; bestDistance = d; }
  }
  return best;
}

/** Distance from a player to the ball. */
export function ballDistance(player, ball) {
  return Math.hypot(ball.x - player.x, ball.y - player.y);
}

export { PLAYER };
