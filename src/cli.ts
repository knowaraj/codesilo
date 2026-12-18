import { Command } from "commander";
import pc from "picocolors";
import pkg from "../package.json" with { type: "json" };
import { history } from "./git.js";
import { rollup } from "./rollup.js";

const BAR_WIDTH = 16;
const OWNER_WIDTH = 18;
const OWNERSHIP_WIDTH = BAR_WIDTH + 6; // bar (16) + "  " (2) + "100%" (4)

const bar = (r: number, w = BAR_WIDTH) => "█".repeat(Math.round(r * w)).padEnd(w, "░");

const ago = (ts: number) => {
  if (ts <= 0) return "-";
  const d = Math.floor((Date.now() / 1000 - ts) / 86400);
  return d < 1 ? "today" : d < 60 ? `${d}d ago` : d < 730 ? `${Math.floor(d / 30)}mo ago` : `${Math.floor(d / 365)}y ago`;
};

const truncate = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1)}…` : s);

const parsePositiveInt = (val: string, flag: string) => {
  const n = Number(val);
  if (!Number.isInteger(n) || n < 1) {
    throw new Error(`${flag} must be a positive integer (got "${val}")`);
  }
  return n;
};

const formatError = (err: unknown) => {
  const stderr = (err as { stderr?: string }).stderr?.trim();
  if (stderr) return stderr.split("\n")[0];
  return (err as Error).message.split("\n")[0];
};

new Command()
  .name("repolens")
  .version(pkg.version)
  .description("Who actually owns your codebase")
  .argument("[dir]", "git repo", ".")
  .option("-d, --depth <n>", "folder depth", "1")
  .option("-n, --top <n>", "rows", "20")
  .option("--since <when>", 'e.g. "1 year ago"')
  .option("--json", "JSON output")
  .action((dir: string, o: { depth: string; top: string; since?: string; json?: boolean }) => {
    try {
      const depth = parsePositiveInt(o.depth, "--depth");
      const top = parsePositiveInt(o.top, "--top");
      const areas = rollup(history(dir, o.since), depth).slice(0, top);

      if (o.json) return void console.log(JSON.stringify(areas, null, 2));
      if (areas.length === 0) {
        console.log(pc.dim("No matching git history found."));
        return;
      }

      const pathW = areas.reduce((m, a) => Math.max(m, a.path.length), 4);
      const busW = areas.reduce((m, a) => Math.max(m, String(a.busFactor).length), 3);
      const lastW = areas.reduce((m, a) => Math.max(m, ago(a.last).length), 4);

      const header = [
        "AREA".padEnd(pathW),
        "OWNERSHIP".padEnd(OWNERSHIP_WIDTH),
        "OWNER".padEnd(OWNER_WIDTH),
        "BUS".padStart(busW),
        "LAST".padEnd(lastW),
      ].join("  ");

      const rule = [
        "─".repeat(pathW),
        "─".repeat(OWNERSHIP_WIDTH),
        "─".repeat(OWNER_WIDTH),
        "─".repeat(busW),
        "─".repeat(lastW),
      ].join("  ");

      console.log(pc.dim(pc.bold(header)));
      console.log(pc.dim(rule));

      for (const a of areas) {
        const risky = a.busFactor === 1 && a.share > 0.8;
        const c = risky ? pc.red : a.share > 0.6 ? pc.yellow : pc.green;
        const pct = `${String(Math.round(a.share * 100)).padStart(3)}%`;
        const owner = truncate(a.owner, OWNER_WIDTH).padEnd(OWNER_WIDTH);
        const bus = String(a.busFactor).padStart(busW);
        const last = ago(a.last).padEnd(lastW);
        console.log(
          `${a.path.padEnd(pathW)}  ${c(bar(a.share))}  ${pct}  ${owner}  ${bus}  ${pc.dim(last)}${risky ? pc.red("  ⚠") : ""}`
        );
      }
    } catch (e) {
      console.error(pc.red("repolens: " + formatError(e)));
      process.exit(1);
    }
  })
  .parse();
