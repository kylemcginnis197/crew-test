import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { delimiter, join } from "node:path";
import { test } from "node:test";
import { git, root, runScript, tempDir } from "./helpers.js";

function rollback(t, onRequest) {
  const dir = tempDir(t);
  const origin = join(dir, "origin.git");
  const repo = join(dir, "repo");
  git(dir, "init", "-q", "--bare", origin);
  git(dir, "init", "-qb", "gh-pages", repo);
  git(repo, "remote", "add", "origin", origin);
  git(repo, "commit", "-q", "--allow-empty", "-m", "Roll back production from v2 to v1");
  git(repo, "push", "-q", "origin", "gh-pages");
  mkdirSync(join(dir, "fake"));
  const commit = 'git -c user.name=test -c user.email=test@example.com commit -q --allow-empty -m';
  writeFileSync(join(dir, "fake/gh"), `#!/bin/sh\ncase "$*" in *dispatches*event_type=rollback*) ${onRequest(commit)};; *) exit 1;; esac\n`, { mode: 0o755 });
  const path = process.env.PATH;
  process.env.PATH = `${join(dir, "fake")}${delimiter}${path}`;
  t.after(() => (process.env.PATH = path));
  return runScript(repo, join(root, "bin/rollback.js"), "1");
}

test("rollback asks GitHub to roll back and waits until it has", (t) => {
  const { status, output } = rollback(t, (commit) => `${commit} "Roll back production from v3 to v1" && git push -q origin gh-pages`);
  assert.equal(status, 0, output);
  assert.match(output, /Roll back production from v3 to v1/);
});

test("rollback says it is unconfirmed when only another deploy lands", (t) => {
  const { status, output } = rollback(t, (commit) => `${commit} "Deploy staging v4" && git push -q origin gh-pages`);
  assert.equal(status, 1);
  assert.match(output, /may still happen/);
});
