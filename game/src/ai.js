// Opponent and teammate brains: pressing, passing, shooting, and the
// goalkeeper's dive. Every decision is a small rule over positions, so the
// teams shape moves instead of all chasing the ball.

import { GOAL, KEEPER, PITCH, PLAYER } from './config.js';
import { ballDistance } from './physics.js';

function moveToward(player, tx, ty, speed) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const len = Math.hypot(dx, dy) || 1;
  return { x: (dx / len) * speed, y: (dy / len) * speed, sprinting: false, shoot: false, pass: false };
}

function holdSpot(player, speed) {
  const hx = PITCH.x + (player.team === 0 ? player.homeX : 1 - player.homeX) * PITCH.width;
  const hy = PITCH.y + player.homeY * PITCH.height;
  return moveToward(player, hx, hy, speed * 0.6);
}

/** Pick the best teammate to pass to: the most open one up the pitch. */
export function pickPassTarget(players, passer) {
  let best = null;
  let bestScore = -Infinity;
  const forward = passer.team === 0 ? 1 : -1;
  for (const mate of players) {
    if (mate.team !== passer.team || mate === passer || mate.keeper) continue;
    const progress = (mate.x - passer.x) * forward;
    const openness = 200 - Math.min(200, Math.abs(mate.y - passer.y));
    const score = progress + openness * 0.5;
    if (score > bestScore) { best = mate; bestScore = score; }
  }
  return best;
}

/** One step of brain for an outfield player. Returns velocity and actions. */
export function decideAiMove(player, players, ball, state, random) {
  const hasBall = ball.owner === player;
  const myGoalX = player.team === 0 ? PITCH.x : PITCH.x + PITCH.width;
  const attackX = player.team === 0 ? PITCH.x + PITCH.width : PITCH.x;
  const attackY = PITCH.y + PITCH.height / 2;
  const dist = ballDistance(player, ball);
  const sprinting = dist > PLAYER.sprintDistance && player.stamina > 20;
  const speed = sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;

  if (hasBall) {
    // Dribble at the goal; shoot in range, pass when pressed.
    const goalDist = Math.hypot(attackX - player.x, attackY - player.y);
    const pressed = players.some((o) => o.team !== player.team && !o.keeper && Math.hypot(o.x - player.x, o.y - player.y) < 70);
    if (goalDist < 300 && random() < 0.12) {
      return { x: 0, y: 0, sprinting: false, shoot: true, pass: false };
    }
    if (pressed && random() < 0.25) {
      return { x: 0, y: 0, sprinting: false, shoot: false, pass: true };
    }
    const mv = moveToward(player, attackX, attackY + (player.y < attackY ? 40 : -40), speed);
    mv.sprinting = sprinting;
    return mv;
  }

  if (ball.owner && ball.owner.team === player.team) {
    // Teammate has it: make a run up the pitch, staying open.
    const runX = player.x + (player.team === 0 ? 60 : -60);
    const mv = moveToward(player, runX, player.homeY * PITCH.height + PITCH.y, speed * 0.8);
    return mv;
  }

  if (ball.owner && ball.owner.team !== player.team) {
    // Opponent has it: the nearest two press, the rest hold shape.
    const teammates = players.filter((p) => p.team === player.team && !p.keeper);
    const sorted = [...teammates].sort((a, b) => ballDistance(a, ball) - ballDistance(b, ball));
    const pressing = sorted[0] === player || sorted[1] === player;
    if (pressing) {
      const mv = moveToward(player, ball.x, ball.y, speed);
      mv.sprinting = sprinting;
      return mv;
    }
    return holdSpot(player, speed);
  }

  // Loose ball: the nearest player chases it, the rest hold shape.
  const teammates = players.filter((p) => p.team === player.team && !p.keeper);
  const nearest = teammates.reduce((a, b) => (ballDistance(a, ball) < ballDistance(b, ball) ? a : b), teammates[0]);
  if (nearest === player) {
    const mv = moveToward(player, ball.x, ball.y, speed);
    mv.sprinting = sprinting;
    return mv;
  }
  return holdSpot(player, speed);
}

/** The keeper shuffles along the goal line and dives at close shots. */
export function decideKeeperMove(keeper, ball, state) {
  const goalX = keeper.team === 0 ? PITCH.x + 14 : PITCH.x + PITCH.width - 14;
  const cy = PITCH.y + PITCH.height / 2;
  const ballComing = ball.owner === null && Math.hypot(ball.vx, ball.vy) > 300;
  const targetY = ballComing
    ? Math.max(cy - KEEPER.diveRange, Math.min(cy + KEEPER.diveRange, ball.y))
    : Math.max(cy - 90, Math.min(cy + 90, ball.y * 0.4 + cy * 0.6));
  const dy = targetY - keeper.y;
  const speed = ballComing ? KEEPER.diveSpeed : KEEPER.speed;
  const step = Math.max(-speed, Math.min(speed, dy * 6));
  return { x: (goalX - keeper.x) * 4, y: step };
}
