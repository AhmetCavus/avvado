// Keeps the two sites apart (admin-site spec): neither imports the other, and the main site's built code holds no
// operator page. Builds both sites unless --no-build is given.
import { execSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const SITES = { app: "@avvado/app", admin: "@avvado/admin" };
const problems = [];

/** One text from each operator page; each must be in the admin site and not in the main site. */
const MARKERS = {
  settings: "Allowed SMB hosts",
  setup: "Enable ingestion after setup",
  sources: "Document Sources",
  processing: "Review OCR extraction jobs and results",
  "processing details": "Inspect OCR extraction details",
  accounts: "/grants/"
};

function report() {
  if (problems.length > 0) {
    console.error(`check:sites failed:\n- ${problems.join("\n- ")}`);
    process.exit(1);
  }
}

function files(dir, extensions) {
  return readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() && extensions.some((extension) => entry.name.endsWith(extension)))
    .map((entry) => join(entry.parentPath ?? entry.path, entry.name));
}

// 1. No file of one site imports from the other.
for (const [site, own] of Object.entries(SITES)) {
  const [other, otherPackage] = Object.entries(SITES).find(([name]) => name !== site);
  const otherDir = join(root, other);
  for (const file of files(join(root, site, "src"), [".ts", ".tsx"])) {
    const imports = readFileSync(file, "utf8").matchAll(/from\s+["']([^"']+)["']|import\(\s*["']([^"']+)["']/g);
    for (const [, from, dynamic] of imports) {
      const target = from ?? dynamic;
      const crosses = target.startsWith(".") && resolve(dirname(file), target).startsWith(otherDir + "/");
      if (crosses || target === otherPackage || target.startsWith(`${otherPackage}/`)) {
        problems.push(`${relative(root, file)} (${own}) imports ${target} from ${other}/`);
      }
    }
  }
}

report();

// 2. The main site's built code has none of the operator pages; the admin site's has all of them.
if (!process.argv.includes("--no-build")) {
  execSync("npm run build -w app && npm run build -w admin", { cwd: root, stdio: "inherit" });
}
const bundle = (site) =>
  files(join(root, site, "dist", "assets"), [".js"])
    .map((file) => readFileSync(file, "utf8"))
    .join("\n");
const web = bundle("app");
const admin = bundle("admin");
for (const [page, marker] of Object.entries(MARKERS)) {
  if (web.includes(marker)) {
    problems.push(`app/dist contains the ${page} page ("${marker}")`);
  }
  if (!admin.includes(marker)) {
    problems.push(`admin/dist lacks "${marker}"; update the ${page} marker in this script`);
  }
}

report();
console.log("check:sites: the sites are apart, and the main site holds no operator page.");
