// Small cross-platform helper for the build: "clean" empties dist/, "copy" adds the static files from public/.
import { cpSync, mkdirSync, rmSync } from "node:fs";

const command = process.argv[2];

if (command === "clean") {
  rmSync("dist", { recursive: true, force: true });
} else if (command === "copy") {
  mkdirSync("dist", { recursive: true });
  cpSync("public", "dist", { recursive: true });
} else {
  console.error("Usage: node scripts/site.ts clean|copy");
  process.exit(1);
}
