import { execFileSync } from "node:child_process";

export interface FileStat {
  authors: Map<string, number>; // author -> lines changed
  last: number; // unix seconds
}

const git = (cwd: string, args: string[]) =>
  execFileSync("git", ["-c", "core.quotePath=false", ...args], {
    cwd,
    encoding: "utf8",
    maxBuffer: 1 << 30,
    stdio: ["ignore", "pipe", "pipe"],
  });

export function history(cwd: string, since?: string): Map<string, FileStat> {
  const live = new Set(git(cwd, ["ls-files"]).split("\n").filter(Boolean));
  if (live.size === 0) return new Map();

  let log = "";
  try {
    log = git(cwd, [
      "log", "--relative", "--no-merges", "--numstat", "--format=@%aN|%at",
      ...(since ? [`--since=${since}`] : []),
    ]);
  } catch (err) {
    const stderr = (err as { stderr?: string }).stderr ?? "";
    if (stderr.includes("does not have any commits yet")) return new Map();
    throw err;
  }

  const files = new Map<string, FileStat>();
  let author = "";
  let ts = 0;
  for (const line of log.split("\n")) {
    if (!line) continue;
    if (line.startsWith("@")) {
      const i = line.lastIndexOf("|");
      author = line.slice(1, i);
      ts = Number(line.slice(i + 1));
      continue;
    }
    const [a, d, ...rest] = line.split("\t");
    const path = rest.join("\t");
    if (!path || a === "-" || !live.has(path)) continue; // binary, renamed or deleted
    const f = files.get(path) ?? { authors: new Map(), last: 0 };
    f.authors.set(author, (f.authors.get(author) ?? 0) + Number(a) + Number(d));
    f.last = Math.max(f.last, ts);
    files.set(path, f);
  }
  return files;
}
