import { spawnSync } from "node:child_process";
import path from "node:path";
import process from "node:process";

const root = process.cwd();
const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";
const pythonCmd =
  process.platform === "win32"
    ? path.join(root, ".venv", "Scripts", "python.exe")
    : path.join(root, ".venv", "bin", "python");

const steps = [
  {
    name: "collector",
    command: pythonCmd,
    args: ["-m", "pytest", "collector"],
  },
  {
    name: "web",
    command: npmCmd,
    args: ["--prefix", "web", "test"],
  },
];

let failed = false;
for (const step of steps) {
  console.log(`\n> ${step.name}`);
  const useShell = process.platform === "win32";
  const result = useShell
    ? spawnSync([step.command, ...step.args].join(" "), {
        cwd: root,
        stdio: "inherit",
        shell: true,
      })
    : spawnSync(step.command, step.args, {
        cwd: root,
        stdio: "inherit",
        shell: false,
      });
  if (result.status !== 0) {
    failed = true;
  }
}

if (failed) {
  process.exit(1);
}
