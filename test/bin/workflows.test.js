import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { git, root } from "./helpers.js";

const jobs = (name) => {
  const [head, body] = readFileSync(join(root, ".github/workflows", name), "utf8").split("\njobs:\n");
  return { head, jobs: body.split(/^  (?=\w)/m).slice(1) };
};

for (const name of ["deploy.yml", "rollback.yml"]) {
  test(`${name} publishes only with reviewed code pinned in the workflow`, () => {
    const { head, jobs: all } = jobs(name);
    assert.doesNotMatch(head, /write/);
    const writers = all.filter((job) => /: write/.test(job));
    assert.equal(writers.length, 1);
    const checkouts = [...writers[0].matchAll(/actions\/checkout@.*\n(?:        with:\n          ref: ([0-9a-f]{40})\n)?/g)];
    assert.equal(checkouts.length, 1);
    const pin = checkouts[0][1];
    assert.ok(pin, "the writing job must check out a pinned commit");
    assert.doesNotMatch(writers[0], /npm/);
    for (const file of ["bin/release.js", "bin/live.js"]) {
      assert.equal(git(root, "show", `${pin}:${file}`), readFileSync(join(root, file), "utf8").trim(), `${file} changed: pin its new commit`);
    }
  });

  test(`${name} keeps every waiting run`, () => {
    assert.match(jobs(name).head, /queue: max/);
  });
}
