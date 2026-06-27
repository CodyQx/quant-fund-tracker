const { spawn } = require("child_process");
const http = require("http");
const path = require("path");

const ROOT = __dirname;
const isWin = process.platform === "win32";

const pythonExe = isWin
  ? path.join(ROOT, "backend", "venv", "Scripts", "python.exe")
  : path.join(ROOT, "backend", "venv", "bin", "python");

const npmCmd = isWin ? "npm.cmd" : "npm";

const BACKEND_PORT = 8000;
const FRONTEND_PORT = 5173;

let closing = false;
let backend, frontend;

// ── port check & auto-cleanup ────────────────────────────────────
function checkPort(port) {
  return new Promise((resolve) => {
    const proc = spawn("netstat", ["-ano"], { stdio: ["ignore", "pipe", "ignore"], shell: true });
    let out = "";
    proc.stdout.on("data", (d) => (out += d.toString()));
    proc.on("close", () => {
      const matches = [...out.matchAll(new RegExp(`:(\\d+).*LISTENING\\s+(\\d+)`, "g"))];
      const entry = matches.find((m) => m[1] === String(port));
      resolve(entry ? parseInt(entry[2]) : null);
    });
  });
}

async function freePort(port) {
  const pid = await checkPort(port);
  if (!pid) return;
  console.log(`${tag(c.yellow, "PORT")} ${port} 被 PID ${pid} 占用，正在释放...`);
  await new Promise((resolve) => {
    const killer = spawn("taskkill", ["/F", "/PID", String(pid)], { stdio: "ignore", shell: true });
    killer.on("close", resolve);
  });
  // brief wait for OS to release the port
  await new Promise((r) => setTimeout(r, 500));
}

// ── pretty console ──────────────────────────────────────────────
const c = { reset: "\x1b[0m", green: "\x1b[32m", cyan: "\x1b[36m", yellow: "\x1b[33m", dim: "\x1b[2m" };
const tag = (color, label) => `${color}[${label}]${c.reset}`;

function cleanup() {
  if (closing) return;
  closing = true;
  console.log(`\n${tag(c.yellow, "STOP")} 正在关闭服务...`);
  if (isWin) {
    spawn("taskkill", ["/F", "/T", "/PID", String(backend.pid)], { stdio: "ignore" });
    spawn("taskkill", ["/F", "/T", "/PID", String(frontend.pid)], { stdio: "ignore" });
  } else {
    backend.kill("SIGTERM");
    frontend.kill("SIGTERM");
  }
  process.exit(0);
}

// ── health check poller ─────────────────────────────────────────
function waitForBackend(retries = 30, delay = 800) {
  return new Promise((resolve) => {
    let attempts = 0;
    function check() {
      attempts++;
      const req = http.get(`http://127.0.0.1:${BACKEND_PORT}/api/health`, (res) => {
        let body = "";
        res.on("data", (d) => (body += d));
        res.on("end", () => {
          try {
            const data = JSON.parse(body);
            resolve(data);
          } catch {
            retry();
          }
        });
      });
      req.on("error", retry);
      req.setTimeout(2000, () => { req.destroy(); retry(); });
    }
    function retry() {
      if (attempts >= retries) return resolve(null);
      setTimeout(check, delay);
    }
    check();
  });
}

// ── launch ──────────────────────────────────────────────────────
console.log("");
console.log(`${c.cyan}  ╔══════════════════════════════════════════════╗${c.reset}`);
console.log(`${c.cyan}  ║${c.reset}       📊 量化基金助手 — 一键启动              ${c.cyan}║${c.reset}`);
console.log(`${c.cyan}  ║${c.reset}       自动更新 · 市值快照 · 趋势预测           ${c.cyan}║${c.reset}`);
console.log(`${c.cyan}  ╚══════════════════════════════════════════════╝${c.reset}`);
console.log("");

(async () => {

// 0. Ensure port is free
await freePort(BACKEND_PORT);

// 1. Start backend
console.log(`${tag(c.cyan, "API")} 启动后端服务...`);
backend = spawn(
  pythonExe,
  ["-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", String(BACKEND_PORT), "--reload"],
  { cwd: path.join(ROOT, "backend"), stdio: ["ignore", "pipe", "pipe"], shell: isWin }
);

backend.stdout.on("data", (d) => process.stdout.write(`  ${c.dim}${d.toString().trim()}${c.reset}\n`));
backend.stderr.on("data", (d) => process.stderr.write(`  ${c.dim}${d.toString().trim()}${c.reset}\n`));

// 2. Start frontend (in parallel)
console.log(`${tag(c.cyan, "WEB")} 启动前端服务...`);
frontend = spawn(npmCmd, ["run", "dev"], {
  cwd: path.join(ROOT, "frontend"),
  stdio: ["ignore", "pipe", "pipe"],
  shell: isWin,
});

frontend.stdout.on("data", (d) => {
  const line = d.toString().trim();
  if (line) process.stdout.write(`  ${c.dim}${line}${c.reset}\n`);
});
frontend.stderr.on("data", (d) => {
  const line = d.toString().trim();
  if (line) process.stderr.write(`  ${c.dim}${line}${c.reset}\n`);
});

// 3. Wait for backend to be healthy, then show summary
waitForBackend().then((health) => {
  if (health) {
    console.log("");
    console.log(`${c.green}  ✅ 所有服务已就绪！${c.reset}`);
    console.log("");
    console.log(`  ${c.cyan}前端页面${c.reset}  http://localhost:${FRONTEND_PORT}`);
    console.log(`  ${c.cyan}后端 API${c.reset}   http://localhost:${BACKEND_PORT}`);
    console.log(`  ${c.cyan}API 文档${c.reset}   http://localhost:${BACKEND_PORT}/docs`);
    console.log(`  ${c.cyan}调度器状态${c.reset} http://localhost:${BACKEND_PORT}/api/scheduler/status`);
    if (health.scheduler_running) {
      console.log(`  ${c.green}⏰ 定时任务${c.reset}   已启动（5个任务，交易日自动执行）`);
    }
    console.log("");
    console.log(`  ${c.yellow}按 Ctrl+C 停止所有服务${c.reset}`);
    console.log("");
  } else {
    console.log(`\n  ${c.yellow}⚠️  后端启动超时，请检查端口 ${BACKEND_PORT} 是否被占用${c.reset}\n`);
  }
});

// ── graceful shutdown ───────────────────────────────────────────
process.on("SIGINT", cleanup);
process.on("SIGTERM", cleanup);

backend.on("exit", (code) => {
  if (!closing) {
    console.log(`\n${tag(c.yellow, "API")} 后端意外退出 (code ${code})，正在停止所有服务...`);
    cleanup();
  }
});

frontend.on("exit", (code) => {
  if (!closing) {
    console.log(`\n${tag(c.yellow, "WEB")} 前端意外退出 (code ${code})，正在停止所有服务...`);
    cleanup();
  }
});

})();
