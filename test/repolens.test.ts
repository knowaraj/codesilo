import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { rollup } from "../src/rollup.js";
import { history } from "../src/git.js";
import type { FileStat } from "../src/git.js";

test("rollup aggregates by depth and computes busFactor", () => {
  const files = new Map<string, FileStat>([
    ["README.md", { authors: new Map([["Alice", 10]]), last: 100 }],
    ["src/cli.ts", { authors: new Map([["Alice", 90], ["Bob", 10]]), last: 200 }],
    ["src/utils/a.ts", { authors: new Map([["Bob", 40], ["Carol", 40], ["Dave", 20]]), last: 300 }],
  ]);

  const d1 = rollup(files, 1);
  assert.equal(d1.length, 2);
  assert.equal(d1[0].path, "src");
  assert.equal(d1[0].total, 200);
  assert.equal(d1[0].owner, "Alice");
  assert.equal(d1[0].share, 90 / 200);
  assert.equal(d1[0].busFactor, 2); // Alice (90) + Bob (50) = 140 > 100
  assert.equal(d1[0].last, 300);

  assert.equal(d1[1].path, ".");
  assert.equal(d1[1].busFactor, 1);

  const d2 = rollup(files, 2);
  assert.deepEqual(
    d2.map((a) => a.path),
    ["src", "src/utils", "."]
  );
});

test("history and built CLI work on a real git repo", () => {
  const dir = mkdtempSync(join(tmpdir(), "repolens-test-"));
  try {
    const git = (args: string[], author = "Alice") =>
      execFileSync("git", args, {
        cwd: dir,
        encoding: "utf8",
        env: {
          ...process.env,
          GIT_AUTHOR_NAME: author,
          GIT_AUTHOR_EMAIL: `${author.toLowerCase()}@example.com`,
          GIT_COMMITTER_NAME: author,
          GIT_COMMITTER_EMAIL: `${author.toLowerCase()}@example.com`,
        },
      });

    git(["init"]);
    // Empty repo without commits returns empty map
    assert.equal(history(dir).size, 0);

    mkdirSync(join(dir, "src"));
    writeFileSync(join(dir, "src/index.ts"), "a\nb\nc\nd\ne\n");
    writeFileSync(join(dir, "README.md"), "hello\n");
    git(["add", "."], "Alice");
    git(["commit", "-m", "init"], "Alice");

    writeFileSync(join(dir, "src/index.ts"), "a\nb\nc\nd\ne\nf\n");
    git(["add", "."], "Bob");
    git(["commit", "-m", "bob edit"], "Bob");

    const stats = history(dir);
    assert.equal(stats.get("src/index.ts")?.authors.get("Alice"), 5);
    assert.equal(stats.get("src/index.ts")?.authors.get("Bob"), 1);

    // Subdirectory invocation via --relative
    const subStats = history(join(dir, "src"));
    assert.equal(subStats.get("index.ts")?.authors.get("Alice"), 5);

    const cliPath = join(process.cwd(), "dist/cli.js");
    const out = execFileSync("node", [cliPath, dir], { encoding: "utf8" });
    const plain = out.replace(/\x1B\[[0-9;]*m/g, "");
    assert.match(plain, /AREA\s+OWNERSHIP\s+OWNER\s+BUS\s+LAST/);
    assert.match(plain, /src\s+.*83%\s+Alice\s+1\s+today\s+⚠/);

    const jsonOut = execFileSync("node", [cliPath, dir, "--json"], { encoding: "utf8" });
    const parsed = JSON.parse(jsonOut);
    assert.equal(parsed[0].path, "src");
    assert.equal(parsed[0].owner, "Alice");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
