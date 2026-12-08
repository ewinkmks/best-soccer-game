// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred. Striped
// grass, marked areas, readable kits, a ball that reads at speed, and a
// scoreboard with the clock on top.

import { BALL, FIELD, FONT, GOAL, HUD_HEIGHT, KEEPER, PALETTE, PITCH, PLAYER, TEAM_BLUE, TEAM_RED } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 150, line: 32, bottom: 76 };

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight) {
    const key = `${size}|${weight || ''}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  /** Client pixels back to logical playfield coordinates. */
  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left) * (canvas.width / rect.width) / view.scale - view.x / view.scale,
      y: (clientY - rect.top) * (canvas.height / rect.height) / view.scale - view.y / view.scale,
    };
  }

  function drawStands() {
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // The crowd: rows of tiny dots in the stands above and below the pitch.
    for (let row = 0; row < 2; row += 1) {
      const y = row === 0 ? 84 : PITCH.y + PITCH.height + 8;
      for (let x = 8; x < FIELD.width - 8; x += 14) {
        const shade = ((x * 7 + row * 13) % 5) / 5;
        context.fillStyle = `rgba(255,${180 + Math.floor(shade * 60)},${120 + Math.floor(shade * 80)},0.75)`;
        context.fillRect(x, y + ((x * 3) % 4), 5, 5);
      }
    }
  }

  function drawPitch() {
    const { x, y, width, height } = PITCH;
    for (let stripe = 0; stripe < 8; stripe += 1) {
      context.fillStyle = stripe % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      context.fillRect(x + (stripe * width) / 8, y, width / 8, height);
    }
    context.strokeStyle = PALETTE.line;
    context.lineWidth = 3;
    context.strokeRect(x, y, width, height);
    // Halfway line and centre circle.
    context.beginPath();
    context.moveTo(x + width / 2, y);
    context.lineTo(x + width / 2, y + height);
    context.stroke();
    context.beginPath();
    context.arc(x + width / 2, y + height / 2, 70, 0, Math.PI * 2);
    context.stroke();
    // Penalty boxes and six-yard boxes, both ends.
    for (const side of [0, 1]) {
      const bx = side === 0 ? x : x + width - 170;
      context.strokeRect(bx, y + height / 2 - 130, 170, 260);
      const sx = side === 0 ? x : x + width - 70;
      context.strokeRect(sx, y + height / 2 - 70, 70, 140);
      context.beginPath();
      context.arc(side === 0 ? x + 118 : x + width - 118, y + height / 2, 4, 0, Math.PI * 2);
      context.fillStyle = PALETTE.line;
      context.fill();
    }
    // Corner arcs.
    for (const [cx, cy] of [[x, y], [x + width, y], [x, y + height], [x + width, y + height]]) {
      context.beginPath();
      context.arc(cx, cy, 18, 0, Math.PI * 2);
      context.stroke();
    }
  }

  function drawGoals() {
    const cy = PITCH.y + PITCH.height / 2;
    for (const side of [0, 1]) {
      const gx = side === 0 ? PITCH.x - GOAL.depth : PITCH.x + PITCH.width;
      context.fillStyle = 'rgba(255,255,255,0.92)';
      context.fillRect(gx, cy - GOAL.mouth / 2, GOAL.depth, GOAL.mouth);
      context.strokeStyle = '#222';
      context.lineWidth = 2;
      for (let i = 0; i <= 4; i += 1) {
        context.beginPath();
        context.moveTo(gx, cy - GOAL.mouth / 2 + (i * GOAL.mouth) / 4);
        context.lineTo(gx + GOAL.depth, cy - GOAL.mouth / 2 + (i * GOAL.mouth) / 4);
        context.stroke();
      }
      context.strokeRect(gx, cy - GOAL.mouth / 2, GOAL.depth, GOAL.mouth);
    }
  }

  function drawPlayer(p, controlled, time) {
    const team = p.team === 0 ? TEAM_RED : TEAM_BLUE;
    const shirt = p.keeper ? team.keeperShirt : team.shirt;
    // Shadow.
    context.fillStyle = 'rgba(0,0,0,0.25)';
    context.beginPath();
    context.ellipse(p.x, p.y + PLAYER.radius, PLAYER.radius, 5, 0, 0, Math.PI * 2);
    context.fill();
    // Controlled player ring.
    if (controlled) {
      context.strokeStyle = PALETTE.gold;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(p.x, p.y, PLAYER.radius + 6, 0, Math.PI * 2);
      context.stroke();
    }
    // Body: shirt circle, shorts, head.
    context.fillStyle = shirt;
    context.beginPath();
    context.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = team.shorts;
    context.fillRect(p.x - 7, p.y + 6, 14, 7);
    context.fillStyle = '#f2c89b';
    context.beginPath();
    context.arc(p.x, p.y - PLAYER.radius - 2, 7, 0, Math.PI * 2);
    context.fill();
    // Shirt number.
    text(String(p.index + 1), p.x, p.y + 5, 13, '#fff', 'center', true);
    // Stamina bar under the controlled player.
    if (controlled) {
      context.fillStyle = 'rgba(0,0,0,0.5)';
      context.fillRect(p.x - 18, p.y + PLAYER.radius + 8, 36, 6);
      context.fillStyle = p.stamina > 30 ? PALETTE.gold : PALETTE.red;
      context.fillRect(p.x - 18, p.y + PLAYER.radius + 8, 36 * (p.stamina / 100), 6);
    }
    void time;
  }

  function drawBall(ball, time) {
    const spin = time * 6;
    context.fillStyle = 'rgba(0,0,0,0.3)';
    context.beginPath();
    context.ellipse(ball.x, ball.y + BALL.radius + 2, BALL.radius, 4, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(ball.x, ball.y, BALL.radius, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#222';
    context.lineWidth = 1.5;
    context.stroke();
    // Pentagons that spin with the ball, so speed reads at a glance.
    context.fillStyle = '#222';
    for (let i = 0; i < 3; i += 1) {
      const a = spin + (i * Math.PI * 2) / 3;
      context.beginPath();
      context.arc(ball.x + Math.cos(a) * 5, ball.y + Math.sin(a) * 5, 2.6, 0, Math.PI * 2);
      context.fill();
    }
    // Motion trail when the ball flies.
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > 300) {
      context.strokeStyle = 'rgba(255,255,255,0.5)';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(ball.x, ball.y);
      context.lineTo(ball.x - (ball.vx / speed) * 34, ball.y - (ball.vy / speed) * 34);
      context.stroke();
    }
  }

  function clockText(seconds) {
    const left = Math.max(0, Math.ceil(seconds));
    return `${String(Math.floor(left / 60))}:${String(left % 60).padStart(2, '0')}`;
  }

  function drawHud(state) {
    // Scoreboard bar.
    context.fillStyle = PALETTE.panel;
    context.fillRect(0, 0, FIELD.width, HUD_HEIGHT);
    context.fillStyle = TEAM_RED.shirt;
    context.fillRect(24, 12, 10, 54);
    text(`${TEAM_RED.short}  ${state.scoreRed}  —  ${state.scoreBlue}  ${TEAM_BLUE.short}`, FIELD.width / 2, 48, 34, PALETTE.text, 'center', true);
    text(clockText(state.clock), FIELD.width - 30, 48, 34, PALETTE.gold, 'right', true);
    text('MERAPI STRIKERS vs TELUK BIRU', 48, 30, 15, PALETTE.muted, 'left');
    text('2-minute match', 48, 54, 15, PALETTE.muted, 'left');
    // Shot power meter while charging.
    if (state.charging) {
      const w = 220;
      const x = FIELD.width / 2 - w / 2;
      context.fillStyle = 'rgba(0,0,0,0.55)';
      context.fillRect(x - 4, HUD_HEIGHT + 6, w + 8, 16);
      context.fillStyle = state.shotPower > 0.7 ? PALETTE.red : PALETTE.gold;
      context.fillRect(x, HUD_HEIGHT + 10, w * state.shotPower, 8);
      text('SHOT POWER', FIELD.width / 2, HUD_HEIGHT + 44, 13, PALETTE.text, 'center', true);
    }
    // Crowd line under the pitch.
    text(state.crowd, FIELD.width / 2, FIELD.height - 8, 17, PALETTE.muted, 'center');
  }

  function drawCelebration(state) {
    if (state.phase !== 'celebrate') return;
    context.fillStyle = 'rgba(0,0,0,0.35)';
    context.fillRect(0, PITCH.y, FIELD.width, PITCH.height);
    text(state.celebration, FIELD.width / 2, FIELD.height / 2 - 10, 72, PALETTE.gold, 'center', true);
    text(`${state.scoreRed} — ${state.scoreBlue}`, FIELD.width / 2, FIELD.height / 2 + 44, 34, PALETTE.text, 'center', true);
    // Confetti.
    for (let i = 0; i < 40; i += 1) {
      const x = ((i * 173) % FIELD.width);
      const y = PITCH.y + ((i * 97 + Math.floor(state.phaseTimer * 120)) % PITCH.height);
      context.fillStyle = ['#f2c94c', '#e5484d', '#4c8dff', '#ffffff'][i % 4];
      context.fillRect(x, y, 7, 7);
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(18,41,26,0.96)';
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 3;
    context.strokeRect(x, y, PANEL.width, height);
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center', true);
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 22, PALETTE.gold, 'center', true);
  }

  const TITLE_LINES = [
    'Merapi Strikers (red) vs Teluk Biru (blue).',
    'Move: WASD or arrows. Shoot: hold Space, release to fire.',
    'Pass: X or Shift. Click: shoot toward the click.',
    'Sprint is automatic when you chase the ball far away,',
    'and drains stamina — it recovers when you slow down.',
    'First to lead after 2 minutes wins the match.',
  ];
  const PAUSED_LINES = ['The match waits for you.'];

  function draw(state, screen, best, time) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawStands();
    drawPitch();
    drawGoals();
    for (const p of state.players) drawPlayer(p, screen === SCREEN_PLAY && state.players.indexOf(p) === state.controlled, time);
    drawBall(state.ball, time);
    drawHud(state);
    drawCelebration(state);
    if (screen === SCREEN_TITLE) {
      drawPanel('MERAPI STRIKERS', TITLE_LINES, 'Press Space or click to kick off');
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      const result = state.scoreRed > state.scoreBlue ? 'Merapi win the match!' : state.scoreRed < state.scoreBlue ? 'Teluk take the match.' : 'A draw under the lights.';
      drawPanel('FULL TIME', [`${TEAM_RED.short} ${state.scoreRed} — ${state.scoreBlue} ${TEAM_BLUE.short}`, result, `Shots: ${state.shots}   Saves: ${state.saves}`], 'Press Space or click to play again');
    }
    void best;
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toLogical };
}
