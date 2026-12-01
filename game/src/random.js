// A small seeded random source (mulberry32), so a screenshot seed replays the same game.
// Every random choice in the world goes through one of these, never Math.random.

export function createRandom(seed) {
  let state = seed >>> 0;
  return function random() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** A number in [min, max) from a random source. */
export function randomRange(random, min, max) {
  return min + random() * (max - min);
}

/** One element of `items`, picked by a random source. */
export function randomPick(random, items) {
  return items[Math.floor(random() * items.length)];
}
