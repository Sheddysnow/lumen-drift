// The screenshot scenes behind ?shot=title|play|wave|over. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot,
// so the frame is what a short game really looks like and the same seed always gives the
// same frame. The play pilot chases the chained colour and keeps clear of embers; the
// wave pilot does the same four waves in; the over pilot drifts with the keys held flat,
// so it is caught out once the embers speed up, as a careless player is.

import { FIELD, SHIP, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const TITLE_SECONDS = 4;
const PLAY_SECONDS = 26;
const WAVE_SECONDS = 103;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;
/** How far ahead, in seconds, the autopilot checks each way it could move. */
const HORIZON_PLAY = 0.7;
/** Extra room, each side, it keeps between the ship and an ember. */
const MARGIN = 14;

/** Seconds until moving with `dx` runs the ship into an ember; Infinity when it never does. */
function timeToHit(state, dx, horizon) {
  const ship = state.ship;
  for (let t = SAMPLE; t <= horizon; t += SAMPLE) {
    const x = Math.min(FIELD.width - ship.width, Math.max(0, ship.x + dx * SHIP.speed * t));
    for (let index = 0; index < state.embers.length; index += 1) {
      const ember = state.embers[index];
      if (!ember.active) continue;
      const y = ember.y + ember.speed * t;
      if (y + ember.size > ship.y && y < ship.y + ship.height && ember.x < x + ship.width + MARGIN && ember.x + ember.size > x - MARGIN) return t;
    }
  }
  return Infinity;
}

/**
 * Steer toward the lowest shard of the chained colour (any shard when no chain is going),
 * unless that way is about to be hit; then take the way that is hit last.
 */
function autopilot(state, horizon) {
  const ship = state.ship;
  let target = null;
  for (let index = 0; index < state.shards.length; index += 1) {
    const shard = state.shards[index];
    if (!shard.active || shard.kind !== 'shard') continue;
    if (state.comboColor !== null && shard.color !== state.comboColor) continue;
    if (target === null || shard.y > target.y) target = shard;
  }
  if (target === null) {
    for (let index = 0; index < state.shards.length; index += 1) {
      const shard = state.shards[index];
      if (!shard.active || shard.kind !== 'shard') continue;
      if (target === null || shard.y > target.y) target = shard;
    }
  }
  const targetX = target === null ? FIELD.width / 2 : target.x + target.size / 2;
  const centre = ship.x + ship.width / 2;
  const wanted = targetX > centre + 10 ? 1 : targetX < centre - 10 ? -1 : 0;
  let best = wanted;
  let bestTime = timeToHit(state, wanted, horizon);
  for (const direction of [0, -1, 1]) {
    if (direction === wanted) continue;
    const time = timeToHit(state, direction, horizon);
    if (time > bestTime) {
      bestTime = time;
      best = direction;
    }
  }
  // Drift down toward the falling shards when it is safe, up when an ember crowds the ship.
  let dy = 0;
  if (bestTime === Infinity && target !== null && target.y > ship.y + 120) dy = 1;
  else if (bestTime < 0.3) dy = -1;
  return { x: best, y: dy, pointerActive: false, pointerX: 0, pointerY: 0 };
}

/** A flat steer: the ship holds its course and never dodges. */
function carelessSteer() {
  return { x: 0, y: 0, pointerActive: false, pointerX: 0, pointerY: 0 };
}

/**
 * Set `world` to the named scene (title, play, wave or over; any other name is title) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'wave' && name !== 'over') {
    for (let index = 0; index < TITLE_SECONDS / STEP; index += 1) {
      world.step(STEP, carelessSteer(), true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'over' ? END_LIMIT_SECONDS : name === 'wave' ? WAVE_SECONDS : PLAY_SECONDS;
  const steer = name === 'over' ? carelessSteer : autopilot;
  for (let index = 0; index < limit / STEP; index += 1) {
    if (world.step(STEP, steer(world.state, HORIZON_PLAY), false) & EVENT_OVER) break;
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
