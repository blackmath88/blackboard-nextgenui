// Start Pi in a clean child process. Only live mode inherits the three app identifiers.
import { access, mkdir, mkdtemp, realpath, rm } from "node:fs/promises";
import { dirname, join, delimiter } from "node:path";
import { tmpdir } from "node:os";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const mode = process.argv[2];
if (!["fixture", "live", "stream"].includes(mode)) throw Error("Expected fixture, live or stream");
const here = dirname(fileURLToPath(import.meta.url));
let pi;
for (const folder of process.env.PATH.split(delimiter)) {
  try { const path = join(folder, "pi"); await access(path, 1); pi = await realpath(path); break; } catch {}
}
if (!pi) throw Error("Install Pi 1.8.0 before running");
const temp = await mkdtemp(join(tmpdir(), "m365-pi-"));
try {
  await mkdir(join(temp, "work"));
  const env = {
    PATH: dirname(process.execPath) + ":/usr/bin:/bin", HOME: temp, TMPDIR: temp, PI_OFFLINE: "1",
    PI_CODING_AGENT_DIR: join(temp, "agent"), TRIAL_DIR: temp, TRIAL_PI_ROOT: dirname(dirname(dirname(pi))),
  };
  if (mode !== "fixture") {
    const keys = ["BUSINESS_TENANT_ID", "COPILOT_CLIENT_ID", "BUSINESS_ACCOUNT_OBJECT_ID"];
    const invalid = keys.filter(key => !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(process.env[key] ?? ""));
    if (invalid.length) throw Error("Missing or invalid business app settings: " + invalid.join(", ") + ". See STATUS.md");
    for (const key of keys) env[key] = process.env[key];
  }
  const args = mode === "fixture" ? ["--test", ...["coding-trial.test.mjs", "runtime.test.mjs"].map(f => join(here,f))]
    : [join(here, "live.mjs"), mode];
  const child = spawn(process.execPath, args, { env, cwd: join(temp, "work"), stdio: "inherit" });
  const stop = () => child.kill("SIGTERM");
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  try { process.exitCode = await new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("exit", code => resolve(code ?? 1));
  }); } finally { process.off("SIGINT", stop); process.off("SIGTERM", stop); }
} catch (error) {
  console.error(error.message.startsWith("Missing or invalid") ? error.message : "Trial launch failed");
  process.exitCode = 1;
} finally { await rm(temp, { recursive: true, force: true }); }
