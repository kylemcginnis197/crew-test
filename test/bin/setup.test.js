import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
import { test } from "node:test";
import { parseEnv, promisify } from "node:util";
import { git, root, runScript, tempDir } from "./helpers.js";

const readEnv = (dir) => parseEnv(readFileSync(join(dir, ".env"), "utf8"));

function project(t) {
  const main = join(tempDir(t), "main");
  mkdirSync(join(main, "bin"), { recursive: true });
  cpSync(join(root, "bin/setup"), join(main, "bin/setup"));
  cpSync(join(root, ".env.example"), join(main, ".env.example"));
  mkdirSync(join(main, "tool"));
  writeFileSync(join(main, "tool/package.json"), '{"name":"tool","version":"1.0.0"}');
  const manifest = { name: "fixture", version: "1.0.0", type: "module", dependencies: { tool: "file:tool" } };
  writeFileSync(join(main, "package.json"), JSON.stringify(manifest));
  execFileSync("npm", ["install", "--package-lock-only", "--offline"], { cwd: main });
  writeFileSync(join(main, ".gitignore"), ".env\nnode_modules/\n");
  git(main, "init", "-qb", "main");
  git(main, "add", "-A");
  git(main, "commit", "-qm", "fixture");
  const worktree = join(main, "../ticket");
  git(main, "worktree", "add", "-q", worktree);
  return { main, worktree };
}

test("a worktree gets the main .env values and its own free port", (t) => {
  const { main, worktree } = project(t);
  assert.equal(runScript(main, "bin/setup").status, 0);
  writeFileSync(join(main, ".env"), `${readFileSync(join(main, ".env"), "utf8")}\nEXTRA=kept\n`);
  assert.equal(runScript(worktree, "bin/setup").status, 0);

  const ports = [readEnv(main).PORT, readEnv(worktree).PORT].map(Number);
  assert.ok(ports.every((port) => port >= 1024 && port <= 65535), `ports ${ports}`);
  assert.notEqual(ports[0], ports[1]);
  assert.equal(readEnv(worktree).EXTRA, "kept");
  assert.ok(existsSync(join(worktree, "node_modules/tool")), "packages are installed");
});

test("running setup again keeps the port and the edits", (t) => {
  const { main } = project(t);
  runScript(main, "bin/setup");
  const before = `${readFileSync(join(main, ".env"), "utf8")}\nEXTRA=mine\n`;
  writeFileSync(join(main, ".env"), before);
  assert.equal(runScript(main, "bin/setup").status, 0);
  assert.match(before, /^PORT=\d+$/m);
  assert.equal(readFileSync(join(main, ".env"), "utf8"), before);
});

test("a port another program uses is skipped", async (t) => {
  const { main, worktree } = project(t);
  runScript(main, "bin/setup");
  const first = Number(readEnv(main).PORT);
  const server = createServer();
  t.after(() => server.close());
  await new Promise((resolve) => server.listen(first + 1, "127.0.0.1", resolve));
  runScript(worktree, "bin/setup");
  const second = Number(readEnv(worktree).PORT);
  assert.ok(second > 0);
  assert.ok(![first, first + 1].includes(second), `port ${second}`);
});

test("worktrees set up at the same time get different ports", async (t) => {
  const { main } = project(t);
  const dirs = [1, 2, 3, 4].map((n) => join(main, `../parallel-${n}`));
  for (const dir of dirs) git(main, "worktree", "add", "-q", dir);
  await Promise.all(dirs.map((cwd) => promisify(execFile)("node", ["bin/setup"], { cwd })));
  const ports = dirs.map((dir) => readEnv(dir).PORT);
  assert.equal(new Set(ports).size, dirs.length, `ports ${ports}`);
});
