import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const root = join(import.meta.dirname, "../..");

export function tempDir(t) {
  const dir = mkdtempSync(join(tmpdir(), "crew-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

export function git(cwd, ...args) {
  const identity = ["-c", "user.name=test", "-c", "user.email=test@example.com"];
  return execFileSync("git", [...identity, ...args], { cwd, encoding: "utf8", stdio: "pipe" }).trim();
}

export function runScript(cwd, script, ...args) {
  const run = spawnSync("node", [script, ...args], { cwd, encoding: "utf8" });
  return { status: run.status, output: run.stdout + run.stderr };
}
