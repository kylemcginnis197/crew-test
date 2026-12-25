import { execFileSync } from "node:child_process";
import { cpSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const version = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
rmSync("dist", { recursive: true, force: true });
cpSync("src", "dist", { recursive: true });
writeFileSync("dist/index.html", readFileSync("src/index.html", "utf8").replace("__VERSION__", version.slice(0, 7)));
writeFileSync("dist/version.txt", `${version}\n`);
