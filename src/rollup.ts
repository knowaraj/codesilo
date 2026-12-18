import type { FileStat } from "./git.js";

export interface Area {
  path: string;
  total: number;
  owner: string;
  share: number; // 0..1
  busFactor: number;
  last: number;
}

export function rollup(files: Map<string, FileStat>, depth: number): Area[] {
  const areas = new Map<string, { authors: Map<string, number>; last: number }>();
  for (const [path, f] of files) {
    const parts = path.split("/");
    const key = parts.slice(0, Math.min(depth, parts.length - 1)).join("/") || ".";
    const a = areas.get(key) ?? { authors: new Map(), last: 0 };
    for (const [who, n] of f.authors) a.authors.set(who, (a.authors.get(who) ?? 0) + n);
    a.last = Math.max(a.last, f.last);
    areas.set(key, a);
  }
  return [...areas].map(([path, a]) => {
    const sorted = [...a.authors].sort((x, y) => y[1] - x[1]);
    const total = sorted.reduce((s, [, n]) => s + n, 0) || 1;
    let acc = 0;
    let busFactor = 0;
    for (const [, n] of sorted) { acc += n; busFactor++; if (acc / total > 0.5) break; }
    return { path, total, owner: sorted[0]?.[0] ?? "?", share: (sorted[0]?.[1] ?? 0) / total, busFactor, last: a.last };
  }).sort((x, y) => y.total - x.total);
}
