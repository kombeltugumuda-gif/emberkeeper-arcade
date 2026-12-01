// A small seeded generator (mulberry32). A fixed seed replays the same field,
// which is what makes a screenshot deterministic; the live game rolls a fresh
// seed on every visit so no two runs open the same way.
export function createRandom(seed) {
  let s = seed >>> 0;

  function next() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function range(min, max) {
    return min + next() * (max - min);
  }

  return {
    next,
    range,
    int(min, max) {
      return Math.floor(range(min, max + 1));
    },
    pick(list) {
      return list[Math.floor(next() * list.length)];
    },
    chance(p) {
      return next() < p;
    },
  };
}
