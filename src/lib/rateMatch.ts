/** Find the best saved rate whose name contains ALL keywords of at least one alternative. */
export function matchRate(rates: { name: string; unit: string; rate: number }[], keywordSets: string[][], unit?: string) {
  let best: { rate: (typeof rates)[number]; score: number } | null = null;
  for (const rate of rates) {
    const name = rate.name.toLowerCase();
    for (const set of keywordSets) {
      if (!set.every(word => name.includes(word.toLowerCase()))) continue;
      // Prefer more specific matches and matching units.
      const score = set.length * 10 + (unit && rate.unit === unit ? 5 : 0) + (rate.rate > 0 ? 1 : 0);
      if (!best || score > best.score) best = { rate, score };
    }
  }
  return best?.rate ?? null;
}
