// Merapi Strikers: every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };
export const HUD_HEIGHT = 78;

/** The pitch rectangle, inside the HUD and the crowd stands. */
export const PITCH = { x: 56, y: 96, width: 1168, height: 560 };

/** Goal mouth: centred vertically, 150px tall. */
export const GOAL = { depth: 26, mouth: 150 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** A 2-minute match, in seconds. */
export const MATCH_SECONDS = 120;

/** Seconds the goal celebration lasts before the next kick-off. */
export const CELEBRATION_SECONDS = 2.6;

export const BALL = { radius: 11, friction: 0.55, maxSpeed: 980 };

export const PLAYER = {
  radius: 15,
  walkSpeed: 235,
  sprintSpeed: 330,
  sprintDistance: 260,
  staminaMax: 100,
  staminaDrain: 34,
  staminaRecover: 22,
  kickPower: 620,
  shotPowerMax: 950,
  passSpeed: 520,
  controlRadius: 34,
};

export const KEEPER = { radius: 16, speed: 300, diveSpeed: 520, diveRange: 130 };

export const TEAM_RED = {
  name: 'Merapi Strikers',
  short: 'MERAPI',
  shirt: '#d92626',
  shorts: '#ffffff',
  socks: '#d92626',
  trim: '#ffffff',
  keeperShirt: '#f2c94c',
};

export const TEAM_BLUE = {
  name: 'Teluk Biru',
  short: 'TELUK',
  shirt: '#2563eb',
  shorts: '#0f2a5c',
  socks: '#2563eb',
  trim: '#ffffff',
  keeperShirt: '#22c55e',
};

export const PALETTE = {
  backdrop: '#0c1f14',
  grassA: '#2f9e44',
  grassB: '#2a8f3e',
  line: 'rgba(255,255,255,0.85)',
  panel: '#12291a',
  text: '#f4f7f2',
  muted: '#a8c4ae',
  gold: '#f2c94c',
  red: '#e5484d',
  blue: '#4c8dff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Crowd lines shouted after goals, saves and near misses. */
export const CROWD_GOAL = [
  'GOOOL! The stands erupt!',
  'What a finish! The crowd is on its feet!',
  'Merapi magic! The fans sing all night!',
  'Top bins! Nobody saw that coming!',
];
export const CROWD_SAVE = [
  'What a save! The keeper flies!',
  'Denied! The crowd gasps!',
];
export const CROWD_MISS = [
  'So close! Inches wide!',
  'The crowd holds its breath...',
];

export const BEST_KEY = 'merapi-strikers.best';
