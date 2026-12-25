import assert from "node:assert/strict";
import { test } from "node:test";
import { changedRanges } from "../../bin/mutate.js";

test("only added or changed lines are mutated", () => {
  const diff = [
    "diff --git a/src/app.js b/src/app.js",
    "--- a/src/app.js",
    "+++ b/src/app.js",
    "@@ -1 +1,3 @@",
    "@@ -9,2 +11,0 @@ function gone() {",
    "@@ -20 +21 @@",
    "diff --git a/src/new.js b/src/new.js",
    "--- /dev/null",
    "+++ b/src/new.js",
    "@@ -0,0 +1,8 @@",
  ].join("\n");
  assert.deepEqual(changedRanges(diff), ["src/app.js:1-3", "src/app.js:21-21", "src/new.js:1-8"]);
});

test("a change with no app code has nothing to mutate", () => {
  assert.deepEqual(changedRanges(""), []);
});
