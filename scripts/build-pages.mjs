import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const root = process.cwd();
const apiDir = path.join(root, "src", "app", "api");
const stashDir = path.join(root, ".api-stash-for-export");
const outDir = path.join(root, "out");

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "/amar-dokan";

// Clean stale .next type cache so removed/restored API routes never conflict
const nextDir = path.join(root, ".next");
if (fs.existsSync(nextDir)) {
  fs.rmSync(nextDir, { recursive: true, force: true });
}

let stashed = false;
try {
  if (fs.existsSync(apiDir)) {
    fs.renameSync(apiDir, stashDir);
    stashed = true;
  }

  execSync("npx next build", {
    stdio: "inherit",
    env: {
      ...process.env,
      NEXT_PUBLIC_STATIC_EXPORT: "true",
      NEXT_PUBLIC_BASE_PATH: basePath,
    },
  });

  // Prevent GitHub Pages Jekyll from ignoring /_next/ static assets
  if (fs.existsSync(outDir)) {
    fs.writeFileSync(path.join(outDir, ".nojekyll"), "");
  }
} finally {
  if (stashed && fs.existsSync(stashDir)) {
    fs.renameSync(stashDir, apiDir);
  }
}
