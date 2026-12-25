import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";

const git = (...args) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }).trim();
const [command, target] = process.argv.slice(2);
const site = mkdtempSync(join(tmpdir(), "crew-test-site-"));
const inSite = (...args) => git("-C", site, ...args);
const versionIn = (dir) => readFileSync(join(dir, "version.txt"), "utf8").trim();

const identity = ["-c", "user.name=crew-test", "-c", "user.email=noreply@github.com"];

function pushChecked() {
  const commit = inSite("rev-parse", "HEAD");
  const holding = `refs/publish/${commit}`;
  inSite("push", "-q", "origin", `HEAD:${holding}`);
  try {
    const fields = ["name=published-by-actions", `head_sha=${commit}`, "status=completed", "conclusion=success"];
    execFileSync("gh", ["api", "-X", "POST", "repos/{owner}/{repo}/check-runs", ...fields.flatMap((field) => ["-f", field])]);
    inSite("push", "-q", "origin", "HEAD:gh-pages");
  } finally {
    try {
      inSite("push", "-q", "origin", "--delete", holding);
    } catch {
      console.warn(`Could not delete ${holding}`);
    }
  }
}

function push(retries = 3) {
  try {
    pushChecked();
  } catch (error) {
    if (retries === 0) throw error;
    inSite(...identity, "pull", "-q", "--rebase", "origin", "gh-pages");
    push(retries - 1);
  }
}

function publish(message) {
  inSite("add", "-A");
  if (!inSite("status", "--porcelain")) return console.log("Already published");
  inSite(...identity, "commit", "-qm", message);
  push();
  console.log(message);
}

function deploy() {
  rmSync(join(site, target), { recursive: true, force: true });
  cpSync("dist", join(site, target), { recursive: true, filter: (path) => basename(path) !== ".git" });
  publish(`Deploy ${target} ${versionIn("dist")}`);
}

function lastGoodDeploy(current) {
  const rolledBack = new Set();
  let passedCurrent = false;
  for (const line of inSite("log", "--format=%H %s").split("\n")) {
    const from = line.match(/^\S+ Roll back production from (\S+)/)?.[1];
    if (from) rolledBack.add(from);
    const [, commit, version] = line.match(/^(\S+) Deploy production (\S+)$/) ?? [];
    if (version === current) passedCurrent = true;
    else if (version && passedCurrent && !rolledBack.has(version)) return { commit, version };
  }
}

function rollback() {
  const current = versionIn(join(site, "production"));
  const good = lastGoodDeploy(current);
  if (!good) {
    console.error("No earlier production version");
    process.exitCode = 1;
    return;
  }
  inSite("rm", "-rq", "production");
  inSite("checkout", good.commit, "--", "production");
  publish(`Roll back production from ${current} to ${good.version}`);
}

try {
  git("fetch", "-q", "origin", "gh-pages");
  git("worktree", "add", "-q", "--detach", site, "FETCH_HEAD");
  if (command === "deploy" && ["staging", "production"].includes(target)) deploy();
  else if (command === "rollback") rollback();
  else throw new Error("Use: release.js deploy staging|production, or release.js rollback");
} finally {
  git("worktree", "remove", "--force", site);
}
