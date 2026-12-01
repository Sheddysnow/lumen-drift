// Lumen Drift: every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends
// on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const SHIP = {
  width: 56,
  height: 48,
  speed: 540,
  invulnerable: 1.6,
  /** The band the ship may roam in, so it never hides behind the HUD. */
  minY: 90,
  maxY: 690,
};

export const LIVES = 3;

/** One wave lasts this long; wave N starts at (N - 1) * WAVE_SECONDS of play. */
export const WAVE_SECONDS = 25;
export const MAX_WAVE = 12;

export const SHARD = {
  size: 26,
  /** A shard of the colour you are chaining is worth 10 times the combo. */
  points: 10,
  speed: 205,
  speedPerWave: 22,
  speedJitter: 70,
  interval: 0.5,
  intervalJitter: 0.35,
};

/** The golden sunshard: rare, fast, worth five shards at the current combo. */
export const SUN = {
  size: 34,
  points: 50,
  speed: 330,
  /** Seconds between sunshard appearances, give or take. */
  interval: 17,
};

export const EMBER = {
  size: 30,
  speed: 215,
  speedPerWave: 20,
  speedJitter: 60,
  /** Seconds between embers at wave 1; each wave shaves a little off, to a floor. */
  interval: 1.7,
  intervalPerWave: 0.11,
  minInterval: 0.42,
  /** A void ember that slips past within this many pixels of the ship pays a dare bonus. */
  nearMissDistance: 46,
  nearMissPoints: 5,
};

/** Combo multiplier caps here: eight catches of one colour in a row. */
export const COMBO_MAX = 8;
/** Points for clearing a wave, times the wave just finished. */
export const WAVE_BONUS = 100;

/** The three shard colours: catch one colour in a row to raise the combo. */
export const SHARD_COLORS = ['cyan', 'magenta', 'amber'];

export const PALETTE = {
  backdrop: '#070a1a',
  skyTop: '#0b1030',
  skyBottom: '#1a0f38',
  nebulaPink: '#7a2d6e',
  nebulaTeal: '#14506b',
  ship: '#ffe9a8',
  shipCore: '#fff6d8',
  shardCyan: '#37e6ff',
  shardMagenta: '#ff5fd0',
  shardAmber: '#ffb02e',
  sun: '#ffd94d',
  ember: '#ff3b30',
  emberCore: '#7a0e0e',
  panel: '#141a33',
  panelEdge: '#3d4a7a',
  text: '#f4f6ff',
  muted: '#9aa5c8',
  gold: '#ffd94d',
  danger: '#ff6b5e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'lumen-drift.best';
