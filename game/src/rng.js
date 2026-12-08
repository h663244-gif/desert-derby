// A small deterministic RNG (mulberry32) so a seeded match always replays
// the same way: screenshot scenes and the local simulation harness agree.
export function createRng(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  return {
    next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    range(min, max) {
      return min + this.next() * (max - min);
    },
    pick(list) {
      return list[Math.floor(this.next() * list.length)];
    },
    // A fresh stream seeded from this one, for deterministic sub-systems
    // (dust, crowd noise) that must not disturb the match's own draws.
    fork() {
      return createRng(Math.floor(this.next() * 4294967296));
    },
  };
}
