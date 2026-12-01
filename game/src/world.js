// The game's rules and state, with no drawing and no browser in it: the lantern-ship,
// the falling light shards, golden sunshards and void embers, the wave director, the
// colour-chain combo, near-miss dare bonuses, score, lives and waves. step() advances one
// fixed step and returns what happened as bit flags, so the caller can react (sound,
// particles, announcements) without the world knowing about screens or sound. Nothing
// here allocates after createWorld returns.

import {
  COMBO_MAX, EMBER, FIELD, LIVES, MAX_WAVE, SHARD, SHARD_COLORS, SHIP, SUN,
  WAVE_BONUS, WAVE_SECONDS,
} from './config.js';
import { randomPick, randomRange } from './random.js';

export const EVENT_CATCH = 1;
export const EVENT_HIT = 2;
export const EVENT_OVER = 4;
export const EVENT_WAVE = 8;
export const EVENT_NEAR = 16;
export const EVENT_SUN = 32;

const KIND_SHARD = 'shard';
const KIND_SUN = 'sun';
const KIND_EMBER = 'ember';

const POOL_SHARDS = 72;
const POOL_EMBERS = 48;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createWorld(random) {
  const ship = {
    x: 0, y: 0, vx: 0, vy: 0, width: SHIP.width, height: SHIP.height,
    invulnerable: 0, tilt: 0,
  };
  const shards = [];
  for (let index = 0; index < POOL_SHARDS; index += 1) {
    shards.push({ active: false, kind: KIND_SHARD, color: 'cyan', x: 0, y: 0, size: 0, speed: 0, spin: 0, angle: 0 });
  }
  const embers = [];
  for (let index = 0; index < POOL_EMBERS; index += 1) {
    embers.push({ active: false, kind: KIND_EMBER, x: 0, y: 0, size: 0, speed: 0, spin: 0, angle: 0, nearChecked: false });
  }
  const state = {
    ship, shards, embers,
    score: 0, lives: LIVES, wave: 1, elapsed: 0,
    combo: 0, comboColor: null,
    shardTimer: 0, emberTimer: 0, sunTimer: 0, patternTimer: 0,
    /** Seconds left on the "WAVE N" banner, and the wave it names. */
    bannerTime: 0, bannerWave: 1,
    /** Screen shake and red flash left, in seconds. */
    shake: 0, flash: 0,
    /** The last catch, for the caller's popups: points, colour and position. */
    lastCatch: { points: 0, color: 'cyan', x: 0, y: 0, combo: 0 },
    lastNear: { x: 0, y: 0 },
  };

  function reset() {
    ship.x = (FIELD.width - ship.width) / 2;
    ship.y = FIELD.height - 130;
    ship.vx = 0;
    ship.vy = 0;
    ship.invulnerable = 0;
    ship.tilt = 0;
    for (const shard of shards) shard.active = false;
    for (const ember of embers) ember.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.elapsed = 0;
    state.combo = 0;
    state.comboColor = null;
    state.shardTimer = 0.4;
    state.emberTimer = 1.2;
    state.sunTimer = SUN.interval;
    state.patternTimer = 6;
    state.bannerTime = 0;
    state.bannerWave = 1;
    state.shake = 0;
    state.flash = 0;
  }

  function freeShard() {
    for (let index = 0; index < shards.length; index += 1) if (!shards[index].active) return shards[index];
    return null;
  }

  function freeEmber() {
    for (let index = 0; index < embers.length; index += 1) if (!embers[index].active) return embers[index];
    return null;
  }

  function shardSpeed() {
    return SHARD.speed + SHARD.speedPerWave * (state.wave - 1) + randomRange(random, 0, SHARD.speedJitter);
  }

  function emberSpeed() {
    return EMBER.speed + EMBER.speedPerWave * (state.wave - 1) + randomRange(random, 0, EMBER.speedJitter);
  }

  function spawnShard(x, y, color) {
    const shard = freeShard();
    if (shard === null) return;
    shard.active = true;
    shard.kind = KIND_SHARD;
    shard.color = color ?? randomPick(random, SHARD_COLORS);
    shard.size = SHARD.size;
    shard.width = SHARD.size;
    shard.height = SHARD.size;
    shard.x = x ?? randomRange(random, 8, FIELD.width - SHARD.size - 8);
    shard.y = y ?? -SHARD.size;
    shard.speed = shardSpeed();
    shard.spin = randomRange(random, -2.4, 2.4);
    shard.angle = randomRange(random, 0, Math.PI);
  }

  function spawnSun() {
    const shard = freeShard();
    if (shard === null) return;
    shard.active = true;
    shard.kind = KIND_SUN;
    shard.color = 'sun';
    shard.size = SUN.size;
    shard.width = SUN.size;
    shard.height = SUN.size;
    shard.x = randomRange(random, 20, FIELD.width - SUN.size - 20);
    shard.y = -SUN.size;
    shard.speed = SUN.speed + SHARD.speedPerWave * (state.wave - 1);
    shard.spin = 1.6;
    shard.angle = 0;
  }

  function spawnEmber(x, y) {
    const ember = freeEmber();
    if (ember === null) return;
    ember.active = true;
    ember.kind = KIND_EMBER;
    ember.size = EMBER.size;
    ember.width = EMBER.size;
    ember.height = EMBER.size;
    ember.x = x ?? randomRange(random, 8, FIELD.width - EMBER.size - 8);
    ember.y = y ?? -EMBER.size;
    ember.speed = emberSpeed();
    ember.spin = randomRange(random, -1.8, 1.8);
    ember.angle = randomRange(random, 0, Math.PI);
    ember.nearChecked = false;
  }

  /** A set-piece fall: a diagonal stream of one colour, or an ember wall with one gap. */
  function spawnPattern() {
    if (random() < 0.5) {
      const color = randomPick(random, SHARD_COLORS);
      const startX = randomRange(random, 120, FIELD.width - 320);
      const slope = random() < 0.5 ? 46 : -46;
      for (let n = 0; n < 5; n += 1) spawnShard(startX + slope * n, -SHARD.size - n * 44, color);
    } else {
      const gapX = randomRange(random, 120, FIELD.width - 200);
      for (let x = 16; x < FIELD.width - 16; x += 52) {
        if (x + EMBER.size > gapX && x < gapX + 110) continue;
        spawnEmber(x, -EMBER.size);
      }
      spawnShard(gapX + 30, -SHARD.size, randomPick(random, SHARD_COLORS));
      spawnShard(gapX + 62, -SHARD.size - 40, randomPick(random, SHARD_COLORS));
    }
  }

  function emberInterval() {
    return Math.max(EMBER.minInterval, EMBER.interval - EMBER.intervalPerWave * (state.wave - 1));
  }

  function moveShip(dt, steer) {
    const targetVx = steer.x * SHIP.speed;
    const targetVy = steer.y * SHIP.speed;
    if (steer.pointerActive) {
      const centreX = ship.x + ship.width / 2;
      const centreY = ship.y + ship.height / 2;
      const dx = steer.pointerX - centreX;
      const dy = steer.pointerY - centreY;
      const distance = Math.hypot(dx, dy);
      const wanted = Math.min(SHIP.speed, distance * 8);
      ship.vx = distance > 4 ? (dx / distance) * wanted : 0;
      ship.vy = distance > 4 ? (dy / distance) * wanted : 0;
    } else {
      ship.vx = targetVx;
      ship.vy = targetVy;
    }
    ship.x = Math.min(FIELD.width - ship.width, Math.max(0, ship.x + ship.vx * dt));
    ship.y = Math.min(SHIP.maxY, Math.max(SHIP.minY, ship.y + ship.vy * dt));
    ship.tilt += ((ship.vx / SHIP.speed) * 0.22 - ship.tilt) * Math.min(1, dt * 10);
  }

  function catchShard(shard) {
    shard.active = false;
    if (shard.kind === KIND_SUN) {
      const points = SUN.points * Math.max(1, state.combo);
      state.score += points;
      state.lastCatch = { points, color: 'sun', x: shard.x + shard.size / 2, y: shard.y, combo: state.combo };
      return EVENT_SUN;
    }
    if (shard.color === state.comboColor) state.combo = Math.min(COMBO_MAX, state.combo + 1);
    else {
      state.combo = 1;
      state.comboColor = shard.color;
    }
    const points = SHARD.points * state.combo;
    state.score += points;
    state.lastCatch = { points, color: shard.color, x: shard.x + shard.size / 2, y: shard.y, combo: state.combo };
    return EVENT_CATCH;
  }

  /**
   * One fixed step. `steer` is { x, y } in -1..1 plus pointer fields. With `harmless` set
   * (the title screen's backdrop) things fall but nothing touches the ship and nothing scores.
   */
  function step(dt, steer, harmless) {
    let events = 0;
    state.elapsed += dt;
    const wave = Math.min(MAX_WAVE, 1 + Math.floor(state.elapsed / WAVE_SECONDS));
    if (wave !== state.wave) {
      state.wave = wave;
      state.bannerTime = 2.2;
      state.bannerWave = wave;
      if (!harmless) {
        const bonus = WAVE_BONUS * (wave - 1);
        state.score += bonus;
        state.lastCatch = { points: bonus, color: 'sun', x: FIELD.width / 2, y: 220, combo: 0 };
        events |= EVENT_WAVE;
      }
    }
    if (state.bannerTime > 0) state.bannerTime -= dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt);

    moveShip(dt, steer);
    if (ship.invulnerable > 0) ship.invulnerable = Math.max(0, ship.invulnerable - dt);

    state.shardTimer -= dt;
    if (state.shardTimer <= 0) {
      spawnShard();
      state.shardTimer += SHARD.interval + random() * SHARD.intervalJitter;
    }
    state.emberTimer -= dt;
    if (state.emberTimer <= 0) {
      spawnEmber();
      state.emberTimer += emberInterval();
    }
    state.sunTimer -= dt;
    if (state.sunTimer <= 0) {
      spawnSun();
      state.sunTimer += SUN.interval + random() * 6;
    }
    if (state.wave >= 2) {
      state.patternTimer -= dt;
      if (state.patternTimer <= 0) {
        spawnPattern();
        state.patternTimer += 7 + random() * 4;
      }
    }

    for (let index = 0; index < shards.length; index += 1) {
      const shard = shards[index];
      if (!shard.active) continue;
      shard.y += shard.speed * dt;
      shard.angle += shard.spin * dt;
      if (shard.y > FIELD.height + 20) {
        shard.active = false;
        // A chained colour slipping past breaks the chain: chasing it is the risk.
        if (!harmless && shard.kind === KIND_SHARD && shard.color === state.comboColor) {
          state.combo = 0;
          state.comboColor = null;
        }
        continue;
      }
      if (harmless || !overlaps(shard, ship)) continue;
      events |= catchShard(shard);
    }

    for (let index = 0; index < embers.length; index += 1) {
      const ember = embers[index];
      if (!ember.active) continue;
      ember.y += ember.speed * dt;
      ember.angle += ember.spin * dt;
      if (ember.y > FIELD.height + 20) {
        ember.active = false;
        continue;
      }
      if (harmless) continue;
      const shipCentreX = ship.x + ship.width / 2;
      const emberCentreX = ember.x + ember.size / 2;
      if (!ember.nearChecked && ember.y > ship.y + ship.height) {
        ember.nearChecked = true;
        const gap = Math.abs(emberCentreX - shipCentreX) - (ship.width / 2 + ember.size / 2);
        if (gap > 0 && gap < EMBER.nearMissDistance) {
          state.score += EMBER.nearMissPoints;
          state.lastNear = { x: emberCentreX, y: ship.y + ship.height };
          events |= EVENT_NEAR;
        }
      }
      if (overlaps(ember, ship)) {
        ember.active = false;
        if (ship.invulnerable > 0) continue;
        state.lives -= 1;
        state.combo = 0;
        state.comboColor = null;
        ship.invulnerable = SHIP.invulnerable;
        state.shake = 0.35;
        state.flash = 0.25;
        events |= EVENT_HIT;
        if (state.lives === 0) {
          events |= EVENT_OVER;
          break;
        }
      }
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
