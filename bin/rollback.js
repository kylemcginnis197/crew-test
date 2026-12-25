import { execFileSync } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";

const [seconds = 300] = process.argv.slice(2);
const run = (command, ...args) => execFileSync(command, args, { encoding: "utf8" }).trim();
const liveCommit = () => {
  run("git", "fetch", "-q", "origin", "gh-pages");
  return run("git", "rev-parse", "FETCH_HEAD");
};

const before = liveCommit();
run("gh", "api", "-X", "POST", "repos/{owner}/{repo}/dispatches", "-f", "event_type=rollback");
console.log("Rollback requested");

const deadline = Date.now() + seconds * 1000;
let done;
while (!done && Date.now() < deadline) {
  await wait(Math.min(3_000, seconds * 200));
  done = run("git", "log", "--format=%s", `${before}..${liveCommit()}`).match(/^Roll back production .*$/m)?.[0];
}
if (!done) {
  console.error("Rollback not confirmed. It may still happen: check the rollback workflow's latest run on GitHub before you try again.");
  process.exit(1);
}
console.log(done);
