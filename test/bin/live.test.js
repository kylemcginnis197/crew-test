import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";
import { git, root, tempDir } from "./helpers.js";

async function check(t, served) {
  const server = createServer((request, response) => response.end(served));
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const repo = tempDir(t);
  const homepage = `http://127.0.0.1:${server.address().port}`;
  writeFileSync(join(repo, "package.json"), JSON.stringify({ homepage }));
  mkdirSync(join(repo, "production"));
  writeFileSync(join(repo, "production/version.txt"), "v2\n");
  git(repo, "init", "-qb", "gh-pages");
  git(repo, "remote", "add", "origin", repo);
  git(repo, "add", "-A");
  git(repo, "commit", "-qm", "Deploy production v2");
  return promisify(execFile)("node", [join(root, "bin/live.js"), "production", "1"], { cwd: repo, timeout: 20_000 });
}

test("the live check passes when the address serves the deployed version", async (t) => {
  assert.match((await check(t, "v2\n")).stdout, /is live on v2/);
});

test("the live check fails when the address still serves another version", async (t) => {
  await assert.rejects(check(t, "v1\n"), { code: 1, stderr: /shows v1, expected v2/ });
});
