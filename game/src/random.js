// A small seeded generator (mulberry32): the same seed plays the same
// match, which is what makes the screenshot scenes repeatable and the
// hand-in deterministic. The game never calls the built-in random.
export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An integer in [0, n) from the seeded generator. */
export function randomInt(random, n) {
  return Math.floor(random() * n);
}

/** Pick one item from a list with the seeded generator. */
export function randomPick(random, list) {
  return list[randomInt(random, list.length)];
}

/** A value in [min, max) from the seeded generator. */
export function randomRange(random, min, max) {
  return min + random() * (max - min);
}
