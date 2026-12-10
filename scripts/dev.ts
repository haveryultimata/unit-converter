// Local development server.
//
//   npm run dev       Rebuilds on every save and refreshes the browser. The service worker is switched off.
//   npm run preview   Serves the finished dist/ exactly as a host would, with the real service worker.
//
// Options:  --port=8080   (default 5173)     --host   (also reachable from your phone on the same Wi-Fi)

import { spawn, type ChildProcess } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, watch } from "node:fs";
import { createServer, type ServerResponse } from "node:http";
import { createRequire } from "node:module";
import { networkInterfaces } from "node:os";
import { extname, join, normalize, resolve, sep } from "node:path";

const DIST = resolve("dist");
const PUBLIC = resolve("public");

const args = process.argv.slice(2);
const isPreview = args.includes("--preview");
const exposeToNetwork = args.includes("--host");
const portArgument = args.find((argument) => argument.startsWith("--port="));
const PORT = Number(portArgument?.slice("--port=".length) ?? process.env["PORT"] ?? 5173);

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};

// In development the real service worker would keep serving old saved files, so this replacement removes itself instead.
const DEV_SERVICE_WORKER = `self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.registration.unregister()));
`;

// Added to index.html in development: reloads the page when the server says files changed.
const RELOAD_SNIPPET = `<script>
  (() => {
    let wasDisconnected = false;
    const events = new EventSource("/__reload");
    events.onmessage = () => location.reload();
    events.onerror = () => { wasDisconnected = true; };
    events.onopen = () => { if (wasDisconnected) location.reload(); };
  })();
</script>`;

// ---- Build (development mode only) ----

const compilers: ChildProcess[] = [];
let shuttingDown = false;

function copyPublicFiles(): void {
  mkdirSync(DIST, { recursive: true });
  cpSync(PUBLIC, DIST, { recursive: true });
}

// Run TypeScript's own executable directly (not through npx), so stopping the dev server really stops the compiler.
const require = createRequire(import.meta.url);
const typescriptPackage = require("typescript/package.json") as { bin: { tsc: string } };
const TSC_PATH = join(resolve(require.resolve("typescript/package.json"), ".."), typescriptPackage.bin.tsc);

function startCompiler(configFile: string, label: string): ChildProcess {
  const child = spawn(process.execPath, [TSC_PATH, "-p", configFile, "--watch", "--preserveWatchOutput"]);
  const printLines = (chunk: Buffer): void => {
    for (const line of chunk.toString().split(/\r?\n/)) {
      if (line.trim()) console.log(`[${label}] ${line}`);
    }
  };
  child.stdout?.on("data", printLines);
  child.stderr?.on("data", printLines);
  child.on("exit", (code) => {
    if (!shuttingDown) console.error(`[${label}] compiler stopped (exit code ${code})`);
  });
  return child;
}

// ---- Live reload ----

const reloadListeners = new Set<ServerResponse>();

function sendReloadToBrowsers(): void {
  for (const listener of reloadListeners) listener.write("data: reload\n\n");
}

function debounce(action: () => void, delayMs: number): () => void {
  let timer: NodeJS.Timeout | undefined;
  return () => {
    clearTimeout(timer);
    timer = setTimeout(action, delayMs);
  };
}

// ---- Server ----

function send(response: ServerResponse, status: number, contentType: string, body: string | Buffer): void {
  response.writeHead(status, { "Content-Type": contentType, "Cache-Control": "no-store" });
  response.end(body);
}

const server = createServer((request, response) => {
  let pathname: string;
  try {
    pathname = decodeURIComponent(new URL(request.url ?? "/", "http://localhost").pathname);
  } catch {
    send(response, 400, "text/plain", "Bad request");
    return;
  }

  if (!isPreview && pathname === "/__reload") {
    response.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });
    response.write(": connected\n\n");
    reloadListeners.add(response);
    request.on("close", () => reloadListeners.delete(response));
    return;
  }

  if (!isPreview && pathname === "/sw.js") {
    send(response, 200, MIME_TYPES[".js"] ?? "text/javascript", DEV_SERVICE_WORKER);
    return;
  }

  let filePath = resolve(join(DIST, normalize(pathname)));
  if (filePath !== DIST && !filePath.startsWith(DIST + sep)) {
    send(response, 403, "text/plain", "Forbidden");
    return;
  }
  if (existsSync(filePath) && statSync(filePath).isDirectory()) filePath = join(filePath, "index.html");
  if (!existsSync(filePath)) {
    send(response, 404, "text/plain", `Not found: ${pathname}`);
    return;
  }

  const contentType = MIME_TYPES[extname(filePath)] ?? "application/octet-stream";
  if (!isPreview && filePath.endsWith("index.html")) {
    const page = readFileSync(filePath, "utf8").replace("</body>", `${RELOAD_SNIPPET}\n</body>`);
    send(response, 200, contentType, page);
  } else {
    send(response, 200, contentType, readFileSync(filePath));
  }
});

server.on("error", (error: NodeJS.ErrnoException) => {
  if (error.code === "EADDRINUSE") {
    console.error(`Port ${PORT} is already in use. Try another one:  npm run ${isPreview ? "preview" : "dev"} -- --port=${PORT + 1}`);
  } else {
    console.error(error);
  }
  shutdown(1);
});

function shutdown(exitCode = 0): void {
  shuttingDown = true;
  for (const compiler of compilers) compiler.kill();
  server.close();
  process.exit(exitCode);
}
process.on("SIGINT", () => shutdown());
process.on("SIGTERM", () => shutdown());

// ---- Start ----

if (isPreview) {
  if (!existsSync(join(DIST, "index.html"))) {
    console.error("dist/ is empty. Run  npm run build  first (or use  npm run preview, which does it for you).");
    process.exit(1);
  }
} else {
  rmSync(DIST, { recursive: true, force: true });
  copyPublicFiles();
  compilers.push(startCompiler("src/tsconfig.json", "app"), startCompiler("src/sw/tsconfig.json", "sw"));

  // Edits to public/ are copied into dist/, and any change in dist/ (copied or compiled) refreshes the browser.
  const copyAfterEdit = debounce(() => {
    try {
      copyPublicFiles();
      console.log("[public] copied changes to dist/");
    } catch (error) {
      console.error("[public] copy failed:", error);
    }
  }, 50);
  watch(PUBLIC, { recursive: true }, copyAfterEdit);
  watch(DIST, { recursive: true }, debounce(sendReloadToBrowsers, 150));
}

server.listen(PORT, exposeToNetwork ? "0.0.0.0" : "127.0.0.1", () => {
  console.log(`\n  ${isPreview ? "Preview of the built app" : "Development server"} running`);
  console.log(`  Local:   http://localhost:${PORT}/`);
  if (exposeToNetwork) {
    for (const addresses of Object.values(networkInterfaces())) {
      for (const address of addresses ?? []) {
        if (address.family === "IPv4" && !address.internal) console.log(`  Network: http://${address.address}:${PORT}/`);
      }
    }
  }
  console.log(isPreview ? "\n  Press Ctrl+C to stop.\n" : "\n  Edit files in src/ or public/ and the page refreshes. Press Ctrl+C to stop.\n");
});
