// One command for reviewers: installs, sets up a private copy on Stellar testnet, builds and starts everything.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const API = join(ROOT, "backend", "api");
const WEB = join(ROOT, "frontend");
const ENV = join(API, ".env");
const windows = process.platform === "win32";

function stop(message) {
  console.error(`\n${message}`);
  process.exit(1);
}

function run(title, folder, args) {
  console.log(`\n> ${title}`);
  const done = spawnSync("npm", args, { cwd: folder, stdio: "inherit", shell: windows });
  if (done.status !== 0) stop(`"${title}" failed. The reason is above.`);
}

const portIsFree = (port) =>
  new Promise((resolve) => {
    const probe = createServer().once("error", () => resolve(false));
    probe.listen(port, () => probe.close(() => resolve(true)));
  });

const [major, minor] = process.versions.node.split(".").map(Number);
if (major < 22 || (major === 22 && minor < 12)) stop(`Node 22.12 or newer is needed. This is ${process.versions.node}.`);
for (const port of [3000, 4000]) if (!(await portIsFree(port))) stop(`Port ${port} is in use. Close that program and try again.`);

for (const folder of [API, WEB]) if (!existsSync(join(folder, "node_modules"))) run(`Install ${folder.slice(ROOT.length)}`, folder, ["ci"]);

if (!existsSync(ENV)) run("Create test money and an escrow on Stellar testnet", API, ["run", "-s", "setup:demo"]);
else if (!/^PROVABYTE_ESCROW_CONTRACT_ID=\S/m.test(readFileSync(ENV, "utf8"))) stop("backend/api/.env has no escrow. Move that file away and run this again.");

run("Build the website", WEB, ["run", "build"]);

const children = [];
let closing = false;

function close(code) {
  if (closing) return;
  closing = true;
  for (const child of children) {
    try {
      if (windows) child.kill();
      else process.kill(-child.pid, "SIGTERM");
    } catch {}
  }
  process.exitCode = code;
}
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => close(0));

// Starts a program and waits until it answers. The API logs are left out to keep this window readable.
async function start(name, cwd, url) {
  const child = spawn("npm", ["run", "-s", "start"], { cwd, stdio: ["ignore", "ignore", "inherit"], shell: windows, detached: !windows });
  child.on("exit", () => {
    if (!closing) console.error(`\nThe ${name} stopped.`);
    close(1);
  });
  children.push(child);
  for (let i = 0; i < 120 && !closing; i++) {
    if (await fetch(url).then((r) => r.ok, () => false)) return;
    await new Promise((r) => setTimeout(r, 500));
  }
  if (!closing) console.error(`\nThe ${name} did not start within a minute.`);
  close(1);
}

console.log("\n> Start the API and the website");
await start("API", API, "http://localhost:4000/api/network");
if (!closing) await start("website", WEB, "http://localhost:3000/api/network");
if (!closing) console.log("\nProvabyte is ready: http://localhost:3000\nPress Ctrl+C to stop.");
