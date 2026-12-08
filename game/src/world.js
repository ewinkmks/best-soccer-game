// The game's rules and state, with no drawing and no browser in it: two
// five-a-side teams, the ball, kick-offs, goals, the 2-minute clock, stamina
// and celebrations. step() advances one fixed step and returns what happened
// as bit flags, so the caller can react without the world knowing about
// screens or sound.

import {
  BALL, CELEBRATION_SECONDS, CROWD_GOAL, CROWD_MISS, CROWD_SAVE, GOAL,
  KEEPER, MATCH_SECONDS, PITCH, PLAYER, TEAM_BLUE, TEAM_RED,
} from './config.js';
import { moveBall, nearestToBall, clampToPitch } from './physics.js';
import { decideAiMove, decideKeeperMove, pickPassTarget } from './ai.js';

export const EVENT_GOAL_RED = 1;
export const EVENT_GOAL_BLUE = 2;
export const EVENT_FULL_TIME = 4;
export const EVENT_KICK = 8;
export const EVENT_SAVE = 16;
export const EVENT_MISS = 32;

const RED = 0;
const BLUE = 1;

/** Home positions, as fractions of the pitch, from each team's own goal. */
const SPOTS = [
  { x: 0.06, y: 0.5, keeper: true },
  { x: 0.3, y: 0.22 },
  { x: 0.3, y: 0.78 },
  { x: 0.55, y: 0.38 },
  { x: 0.55, y: 0.62 },
];

function makePlayer(team, index, spot) {
  return {
    team, index, keeper: !!spot.keeper,
    homeX: spot.x, homeY: spot.y,
    x: 0, y: 0, vx: 0, vy: 0,
    stamina: PLAYER.staminaMax, sprinting: false,
    name: team === RED ? `R${index + 1}` : `B${index + 1}`,
  };
}

export function createWorld(random) {
  const players = [];
  for (let team = 0; team < 2; team += 1) {
    for (let index = 0; index < 5; index += 1) {
      players.push(makePlayer(team, index, SPOTS[index]));
    }
  }
  const ball = { x: 0, y: 0, vx: 0, vy: 0, owner: null, lastTouch: null };
  const state = {
    players, ball,
    scoreRed: 0, scoreBlue: 0,
    clock: MATCH_SECONDS, phase: 'kickoff',
    phaseTimer: 0, crowd: 'The crowd hums. Merapi in red, Teluk in blue.',
    celebration: '', shotPower: 0, charging: false,
    controlled: 3, shots: 0, saves: 0, stealTimer: 0, lastSaveShotId: -1, freeTimer: 0,
  };

  function placeForKickoff(kickoffTeam) {
    const cx = PITCH.x + PITCH.width / 2;
    const cy = PITCH.y + PITCH.height / 2;
    for (const p of players) {
      const spot = SPOTS[p.index];
      const dir = p.team === RED ? 1 : -1;
      p.x = PITCH.x + (p.team === RED ? spot.x : 1 - spot.x) * PITCH.width;
      p.y = PITCH.y + spot.y * PITCH.height;
      p.vx = 0; p.vy = 0; p.stamina = PLAYER.staminaMax; p.sprinting = false;
      void dir;
    }
    // The kick-off taker stands beside the ball.
    const taker = players[kickoffTeam === RED ? 3 : 8];
    taker.x = cx + (kickoffTeam === RED ? -28 : 28);
    taker.y = cy;
    ball.x = cx; ball.y = cy; ball.vx = 0; ball.vy = 0;
    ball.owner = taker; ball.lastTouch = taker;
    state.controlled = kickoffTeam === RED ? 3 : 8;
    state.phase = 'play';
    state.phaseTimer = 0;
    state.shotPower = 0; state.charging = false;
  }

  function reset() {
    state.scoreRed = 0; state.scoreBlue = 0;
    state.clock = MATCH_SECONDS;
    state.crowd = 'The crowd hums. Merapi in red, Teluk in blue.';
    state.celebration = ''; state.shots = 0; state.saves = 0;
    placeForKickoff(RED);
  }

  function teamOf(player) { return player.team; }

  function goalScored(team) {
    if (team === RED) state.scoreRed += 1; else state.scoreBlue += 1;
    state.celebration = team === RED ? 'GOAL! MERAPI!' : 'GOAL! TELUK!';
    state.crowd = CROWD_GOAL[Math.floor(random() * CROWD_GOAL.length)];
    state.phase = 'celebrate';
    state.phaseTimer = CELEBRATION_SECONDS;
    ball.vx = 0; ball.vy = 0; ball.owner = null;
    return team === RED ? EVENT_GOAL_RED : EVENT_GOAL_BLUE;
  }

  function shoot(player, power, aimX, aimY) {
    const dx = aimX - ball.x;
    const dy = aimY - ball.y;
    const len = Math.hypot(dx, dy) || 1;
    const speed = PLAYER.kickPower + power * (PLAYER.shotPowerMax - PLAYER.kickPower);
    ball.vx = (dx / len) * speed;
    ball.vy = (dy / len) * speed;
    ball.owner = null;
    ball.lastTouch = player;
    ball.shotId = (ball.shotId || 0) + 1;
    state.freeTimer = 0.35;
    state.shots += 1;
    state.shotPower = 0; state.charging = false;
    return EVENT_KICK;
  }

  function passBall(player) {
    const target = pickPassTarget(players, player);
    if (!target) return 0;
    const dx = target.x - ball.x;
    const dy = target.y - ball.y;
    const len = Math.hypot(dx, dy) || 1;
    ball.vx = (dx / len) * PLAYER.passSpeed;
    ball.vy = (dy / len) * PLAYER.passSpeed;
    ball.owner = null;
    ball.lastTouch = player;
    state.freeTimer = 0.35;
    return EVENT_KICK;
  }

  /** The controlled red player: WASD/arrows move, Space charges a shot, X or Shift passes. */
  function controlRed(dt, move, shootHeld, shootReleased, passPressed, mouseAim) {
    const player = players[state.controlled];
    if (!player || player.keeper) return 0;
    let events = 0;
    const hasBall = ball.owner === player;
    if (hasBall && shootHeld) {
      state.charging = true;
      state.shotPower = Math.min(1, state.shotPower + dt * 1.4);
    }
    if (hasBall && shootReleased) {
      const goalX = PITCH.x + PITCH.width + GOAL.depth;
      const goalY = mouseAim ? mouseAim.y : PITCH.y + PITCH.height / 2 + (random() - 0.5) * 90;
      events |= shoot(player, state.shotPower, mouseAim ? mouseAim.x : goalX, goalY);
    }
    if (hasBall && passPressed) events |= passBall(player);
    const farFromBall = Math.hypot(ball.x - player.x, ball.y - player.y) > PLAYER.sprintDistance;
    const sprinting = farFromBall && player.stamina > 5 && (move.x !== 0 || move.y !== 0);
    const speed = sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
    player.sprinting = sprinting;
    const len = Math.hypot(move.x, move.y) || 1;
    player.vx = (move.x / len) * speed * (move.x || move.y ? 1 : 0);
    player.vy = (move.y / len) * speed * (move.x || move.y ? 1 : 0);
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    clampToPitch(player, PLAYER.radius);
    if (player.sprinting) player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * dt);
    else player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRecover * dt);
    return events;
  }

  function stepAi(dt) {
    for (const p of players) {
      if (p.team === RED && p.index === state.controlled) continue;
      if (p.keeper) {
        const mv = decideKeeperMove(p, ball, state);
        p.x += mv.x * dt; p.y += mv.y * dt;
        clampToPitch(p, KEEPER.radius);
        continue;
      }
      const mv = decideAiMove(p, players, ball, state, random);
      p.x += mv.x * dt; p.y += mv.y * dt;
      clampToPitch(p, PLAYER.radius);
      if (mv.shoot && ball.owner === p) {
        const goalX = p.team === RED ? PITCH.x + PITCH.width + GOAL.depth : PITCH.x - GOAL.depth;
        const goalY = PITCH.y + PITCH.height / 2 + (random() - 0.5) * 100;
        shoot(p, 0.35 + random() * 0.5, goalX, goalY);
      } else if (mv.pass && ball.owner === p) {
        passBall(p);
      }
      if (mv.sprinting) p.stamina = Math.max(0, p.stamina - PLAYER.staminaDrain * dt);
      else p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRecover * dt);
      p.sprinting = mv.sprinting;
    }
  }

  function stepBall(dt) {
    let events = 0;
    if (ball.owner) {
      const o = ball.owner;
      ball.x = o.x + (o.team === RED ? 20 : -20);
      ball.y = o.y + 14;
      ball.vx = 0; ball.vy = 0;
      return events;
    }
    events |= moveBall(ball, dt);
    // Goal? The ball crossed a goal line inside the mouth.
    const cy = PITCH.y + PITCH.height / 2;
    if (ball.x < PITCH.x - GOAL.depth && Math.abs(ball.y - cy) < GOAL.mouth / 2) {
      events |= goalScored(BLUE);
    } else if (ball.x > PITCH.x + PITCH.width + GOAL.depth && Math.abs(ball.y - cy) < GOAL.mouth / 2) {
      events |= goalScored(RED);
    }
    // A loose ball is claimed by the nearest player who reaches it, once
    // the kick has travelled clear of the kicker's feet.
    if (state.phase === 'play' && state.freeTimer <= 0) {
      const taker = nearestToBall(players, ball, PLAYER.controlRadius);
      if (taker) {
        ball.owner = taker;
        ball.lastTouch = taker;
        if (taker.team === RED && !taker.keeper) state.controlled = players.indexOf(taker);
      }
    }
    return events;
  }

  function keeperSaveCheck() {
    // One save attempt per shot: a keeper within reach of the ball's line
    // smothers it about half the time; a shot to the corner beats him.
    if (ball.shotId === undefined || ball.shotId === state.lastSaveShotId) return 0;
    state.lastSaveShotId = ball.shotId;
    for (const p of players) {
      if (!p.keeper) continue;
      const speed = Math.hypot(ball.vx, ball.vy);
      if (speed > 380 && Math.hypot(ball.x - p.x, ball.y - p.y) < KEEPER.diveRange * 0.28 && random() < 0.55) {
        ball.vx *= -0.25; ball.vy *= 0.4;
        ball.owner = p; ball.lastTouch = p;
        state.saves += 1;
        state.crowd = CROWD_SAVE[Math.floor(random() * CROWD_SAVE.length)];
        return EVENT_SAVE;
      }
    }
    return 0;
  }

  /** Tackling: an opponent glued to the ball carrier can poke it loose. */
  function tackleCheck(dt) {
    if (!ball.owner || state.stealTimer > 0) return;
    const owner = ball.owner;
    for (const p of players) {
      if (p.team === owner.team) continue;
      if (Math.hypot(p.x - owner.x, p.y - owner.y) < 28 && random() < dt * 1.1) {
        const dx = ball.x - p.x;
        const dy = ball.y - p.y;
        const len = Math.hypot(dx, dy) || 1;
        ball.owner = null;
        ball.vx = (dx / len) * 170;
        ball.vy = (dy / len) * 170;
        state.stealTimer = 1.0;
        return;
      }
    }
  }

  function step(dt, control) {
    let events = 0;
    if (state.phase === 'celebrate') {
      state.phaseTimer -= dt;
      moveBall(ball, dt);
      if (state.phaseTimer <= 0) {
        const conceding = state.celebration.includes('MERAPI') ? BLUE : RED;
        placeForKickoff(conceding);
      }
      return events;
    }
    if (state.phase !== 'play') return events;
    state.clock -= dt;
    if (state.freeTimer > 0) state.freeTimer -= dt;
    if (state.clock <= 0) {
      state.clock = 0;
      state.phase = 'fulltime';
      return EVENT_FULL_TIME;
    }
    if (control) events |= controlRed(dt, control.move, control.shootHeld, control.shootReleased, control.passPressed, control.mouseAim);
    stepAi(dt);
    if (state.stealTimer > 0) state.stealTimer -= dt;
    tackleCheck(dt);
    // A keeper who smothered the ball distributes it up the pitch at once.
    if (ball.owner && ball.owner.keeper) events |= passBall(ball.owner);
    events |= stepBall(dt);
    if (ball.owner === null && Math.hypot(ball.vx, ball.vy) > 380) events |= keeperSaveCheck();
    // Near miss: a fast shot that flies past the goal mouth.
    if (ball.owner === null && (ball.x < PITCH.x - 40 || ball.x > PITCH.x + PITCH.width + 40)) {
      if (Math.abs(ball.y - (PITCH.y + PITCH.height / 2)) > GOAL.mouth / 2 + 30) {
        state.crowd = CROWD_MISS[Math.floor(random() * CROWD_MISS.length)];
        events |= EVENT_MISS;
      }
    }
    return events;
  }

  reset();
  return { state, reset, step, teamName: (t) => (t === RED ? TEAM_RED.name : TEAM_BLUE.name) };
}
