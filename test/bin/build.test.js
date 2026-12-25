import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { git, root, runScript, tempDir } from "./helpers.js";

test("a build stamps the commit on the page and in version.txt", (t) => {
  const repo = tempDir(t);
  mkdirSync(join(repo, "src"));
  writeFileSync(join(repo, "src/index.html"), "Version __VERSION__");
  git(repo, "init", "-q");
  git(repo, "add", "-A");
  git(repo, "commit", "-qm", "fixture");
  const commit = git(repo, "rev-parse", "HEAD");
  assert.equal(runScript(repo, join(root, "bin/build.js")).status, 0);
  assert.equal(readFileSync(join(repo, "dist/version.txt"), "utf8"), `${commit}\n`);
  assert.equal(readFileSync(join(repo, "dist/index.html"), "utf8"), `Version ${commit.slice(0, 7)}`);
});
