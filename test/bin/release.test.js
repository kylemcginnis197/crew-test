import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { after, test } from "node:test";
import { git, root, runScript, tempDir } from "./helpers.js";

const fakeGh = mkdtempSync(join(tmpdir(), "crew-test-gh-"));
after(() => rmSync(fakeGh, { recursive: true }));
writeFileSync(join(fakeGh, "gh"), '#!/bin/sh\necho "$@" >> ../checks\n', { mode: 0o755 });
process.env.PATH = `${fakeGh}${delimiter}${process.env.PATH}`;

const onlyCheckedCommits = `#!/bin/sh
[ "$1" != refs/heads/gh-pages ] || grep -q "name=published-by-actions.*head_sha=$3" ../checks
`;

function site(t) {
  const dir = tempDir(t);
  const origin = join(dir, "origin.git");
  const repo = join(dir, "repo");
  git(dir, "init", "-q", "--bare", origin);
  git(dir, "init", "-qb", "main", repo);
  git(repo, "remote", "add", "origin", origin);
  git(repo, "commit", "-q", "--allow-empty", "-m", "start");
  git(repo, "push", "-q", "origin", "main:gh-pages");
  writeFileSync(join(origin, "hooks/update"), onlyCheckedCommits, { mode: 0o755 });
  mkdirSync(join(repo, "bin"));
  cpSync(join(root, "bin/release.js"), join(repo, "bin/release.js"));
  writeFileSync(join(repo, "package.json"), '{"type":"module"}');

  return {
    deploy(target, version) {
      rmSync(join(repo, "dist"), { recursive: true, force: true });
      mkdirSync(join(repo, "dist"));
      writeFileSync(join(repo, `dist/only-${version}.js`), "");
      writeFileSync(join(repo, "dist/version.txt"), `${version}\n`);
      const run = runScript(repo, "bin/release.js", "deploy", target);
      assert.equal(run.status, 0, run.output);
    },
    rollback: () => runScript(repo, "bin/release.js", "rollback"),
    anotherDeployLandsFirst(target, version) {
      const other = join(dir, "other");
      git(dir, "clone", "-qb", "gh-pages", origin, other);
      mkdirSync(join(other, target), { recursive: true });
      writeFileSync(join(other, target, "version.txt"), `${version}\n`);
      git(other, "add", "-A");
      git(other, "commit", "-qm", `Deploy ${target} ${version}`);
      const hook = `#!/bin/sh\nrm "$0"\nunset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE\necho "name=published-by-actions head_sha=$(git -C "${other}" rev-parse HEAD)" >> "${join(dir, "checks")}"\ngit -C "${other}" push -q origin gh-pages\n`;
      writeFileSync(join(repo, ".git/hooks/pre-push"), hook, { mode: 0o755 });
    },
    live: (target) => git(origin, "show", `gh-pages:${target}/version.txt`),
    refs: () => git(origin, "for-each-ref", "--format=%(refname)").split("\n"),
    files: (target) => git(origin, "ls-tree", "--name-only", `gh-pages:${target}`).split("\n"),
  };
}

test("a deploy changes only its own address", (t) => {
  const { deploy, live } = site(t);
  deploy("production", "v1");
  deploy("staging", "v2");
  assert.equal(live("production"), "v1");
  assert.equal(live("staging"), "v2");
});

test("staging and production can deploy at the same time", (t) => {
  const { deploy, anotherDeployLandsFirst, live } = site(t);
  anotherDeployLandsFirst("production", "v1");
  deploy("staging", "v2");
  assert.equal(live("production"), "v1");
  assert.equal(live("staging"), "v2");
});

test("rollback puts back the last production version and leaves staging", (t) => {
  const { deploy, rollback, live } = site(t);
  deploy("production", "v1");
  deploy("staging", "v3");
  deploy("production", "v2");
  assert.equal(rollback().status, 0);
  assert.equal(live("production"), "v1");
  assert.equal(live("staging"), "v3");
});

test("a second rollback goes further back, not forward", (t) => {
  const { deploy, rollback, live } = site(t);
  for (const version of ["v1", "v2", "v3"]) deploy("production", version);
  rollback();
  assert.equal(rollback().status, 0);
  assert.equal(live("production"), "v1");
});

test("rollback skips a version that was already rolled back", (t) => {
  const { deploy, rollback, live } = site(t);
  deploy("production", "v1");
  deploy("production", "bad");
  rollback();
  deploy("production", "v3");
  assert.equal(rollback().status, 0);
  assert.equal(live("production"), "v1");
});

test("rollback with nothing earlier fails and changes nothing", (t) => {
  const { deploy, rollback, live } = site(t);
  deploy("production", "v1");
  const { status, output } = rollback();
  assert.equal(status, 1);
  assert.match(output, /No earlier production version/);
  assert.equal(live("production"), "v1");
});

test("a deploy and a rollback leave no files from another version", (t) => {
  const { deploy, rollback, files } = site(t);
  deploy("production", "v1");
  deploy("production", "v2");
  assert.deepEqual(files("production"), ["only-v2.js", "version.txt"]);
  rollback();
  assert.deepEqual(files("production"), ["only-v1.js", "version.txt"]);
});

test("a deploy leaves no extra refs behind", (t) => {
  const { deploy, refs } = site(t);
  deploy("staging", "v1");
  assert.deepEqual(refs(), ["refs/heads/gh-pages"]);
});
