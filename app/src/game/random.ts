export type Rng = () => number;

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function pick<T>(items: readonly T[], rng: Rng): T {
  return items[Math.floor(rng() * items.length)];
}

export function pickDistractors<T>(
  answer: T,
  pool: readonly T[],
  count: number,
  rng: Rng,
  key: (value: T) => string = String,
): T[] {
  const seen = new Set<string>([key(answer)]);
  const candidates: T[] = [];
  for (const item of shuffle(pool, rng)) {
    const k = key(item);
    if (seen.has(k)) continue;
    seen.add(k);
    candidates.push(item);
    if (candidates.length === count) break;
  }
  return candidates;
}

export function randomSeed(): number {
  return (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
}
