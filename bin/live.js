import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";

const target = process.argv[2];
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
git("fetch", "-q", "origin", "gh-pages");
const expected = git("show", `FETCH_HEAD:${target}/version.txt`);
const url = `${JSON.parse(readFileSync("package.json", "utf8")).homepage}/${target}`;

const deadline = Date.now() + 5 * 60_000;
let live;
while (Date.now() < deadline) {
  try {
    const response = await fetch(`${url}/version.txt?${Date.now()}`, { signal: AbortSignal.timeout(10_000) });
    live = response.ok ? (await response.text()).trim() : `HTTP ${response.status}`;
  } catch (error) {
    live = error.message;
  }
  if (live === expected) break;
  await wait(5_000);
}
if (live !== expected) {
  console.error(`${url}/ shows ${live}, expected ${expected}`);
  process.exit(1);
}
console.log(`${url}/ is live on ${expected}`);
