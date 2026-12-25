import { execFileSync } from "node:child_process";

export function changedRanges(diff) {
  let file;
  const ranges = [];
  for (const line of diff.split("\n")) {
    if (line.startsWith("+++ b/")) file = line.slice("+++ b/".length);
    const [, start, count = "1"] = line.match(/^@@ -\S+ \+(\d+)(?:,(\d+))? @@/) ?? [];
    if (Number(count) > 0 && start) ranges.push(`${file}:${start}-${Number(start) + Number(count) - 1}`);
  }
  return ranges;
}

if (import.meta.main) {
  const base = `origin/${process.env.GITHUB_BASE_REF || "staging"}`;
  const diff = execFileSync("git", ["diff", "-U0", "--diff-filter=d", `${base}...HEAD`, "--", "src/*.js"], { encoding: "utf8" });
  const ranges = changedRanges(diff);
  if (ranges.length === 0) console.log(`No app code changed since ${base}`);
  else execFileSync("npx", ["stryker", "run", "--mutate", ranges.join(",")], { stdio: "inherit" });
}
