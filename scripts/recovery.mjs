// Dependency-free so recovery also works when node_modules or the build is broken.
import { createHash, randomUUID } from "node:crypto";
import {
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
  renameSync,
  copyFileSync,
  lstatSync,
  chmodSync,
  mkdtempSync,
  existsSync,
} from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
const roots = new Set([
  ".github",
  "apps",
  "crates",
  "packages",
  "tests",
  "docs",
  "scripts",
  "examples",
  "plugins",
  "presets",
  "skills",
  "database",
  "benchmarks",
]);
const skip = new Set([
  "node_modules",
  ".next",
  "target",
  "out",
  "dist",
  ".git",
  ".recovery",
  ".env",
  ".DS_Store",
  "coverage",
]);
function scan(dir, base = dir) {
  const files = [];
  for (const item of readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0,
  )) {
    const name = item.name,
      path = join(dir, name);
    if (
      skip.has(name) ||
      (name.startsWith(".env") && name !== ".env.example") ||
      /\.(key|pem|p12|tsbuildinfo|log)$/.test(name)
    )
      continue;
    if (
      dir === base &&
      !roots.has(name) &&
      !name.endsWith(".md") &&
      ![
        ".gitignore",
        ".env.example",
        "LICENSE",
        "Cargo.toml",
        "Cargo.lock",
        "NOTICE",
        "package.json",
        "package-lock.json",
        "pnpm-workspace.yaml",
        "pnpm-lock.yaml",
        "tsconfig.json",
      ].includes(name)
    )
      continue;
    if (item.isDirectory()) files.push(...scan(path, base));
    else if (item.isFile())
      files.push({
        path: relative(base, path).split(sep).join("/"),
        mode: lstatSync(path).mode & 0o777,
        hash: createHash("sha256").update(readFileSync(path)).digest("hex"),
      });
    else throw Error("Unexpected special file " + path);
  }
  return files;
}
function copy(source, destination, files) {
  for (const file of files) {
    const path = join(destination, file.path);
    mkdirSync(dirname(path), { recursive: true });
    copyFileSync(join(source, file.path), path);
    chmodSync(path, file.mode);
  }
  if (!isDeepStrictEqual(scan(destination), files))
    throw Error("Copy verification failed");
}
export function recovery(base = process.cwd()) {
  const root = join(base, ".recovery");
  mkdirSync(root, { recursive: true, mode: 0o700 });
  function atomic(name, value) {
    const temp = join(root, "." + randomUUID());
    writeFileSync(temp, value + "\n", { flag: "wx" });
    renameSync(temp, join(root, name));
  }
  function locate(key = "latest") {
    const id = ["latest", "passing"].includes(key)
      ? readFileSync(join(root, key), "utf8").trim()
      : key;
    if (!/^[0-9TZ-]+_[a-f0-9]{8}$/.test(id)) throw Error("Invalid checkpoint");
    const path = join(root, id);
    const files = scan(join(path, "source"));
    if (
      !isDeepStrictEqual(
        files,
        JSON.parse(readFileSync(join(path, "manifest.json"), "utf8")),
      )
    )
      throw Error("Checkpoint damaged: " + id);
    return { id, files, path };
  }
  // Exclude generated routes from new snapshots. Keep old manifests verifiable.
  const workspaceFiles = () =>
    scan(base).filter((f) => f.path !== "apps/studio/next-env.d.ts");
  function save(onlyChanges = false) {
    const files = workspaceFiles();
    if (
      onlyChanges &&
      existsSync(join(root, "latest")) &&
      isDeepStrictEqual(files, locate().files)
    )
      return null;
    if (!files.some((f) => f.path === "package.json"))
      throw Error("Run from the workspace root");
    const id =
      new Date().toISOString().replace(/[:.]/g, "-") +
      "_" +
      randomUUID().slice(0, 8);
    const temp = mkdtempSync(join(root, ".writing-"));
    copy(base, join(temp, "source"), files);
    writeFileSync(join(temp, "manifest.json"), JSON.stringify(files, null, 2));
    renameSync(temp, join(root, id));
    atomic("latest", id);
    return id;
  }
  function restore(key = "latest") {
    const { files, path, id } = locate(key);
    mkdirSync(join(base, "out"), { recursive: true });
    const dest = mkdtempSync(join(base, "out", "restore-" + id + "-"));
    copy(join(path, "source"), dest, files);
    return dest;
  }
  function promote(id) {
    const snapshot = locate(id);
    if (!isDeepStrictEqual(workspaceFiles(), snapshot.files))
      throw Error(
        "Sources changed during checks. Keep the previous passing checkpoint.",
      );
    atomic("passing", snapshot.id);
  }
  function status() {
    for (const key of ["latest", "passing"]) {
      if (!existsSync(join(root, key))) {
        console.log(key, "none");
        continue;
      }
      const { id, files } = locate(key);
      console.log(
        key,
        id,
        files.length,
        "files",
        isDeepStrictEqual(workspaceFiles(), files)
          ? "current"
          : "workspace differs",
      );
    }
  }
  return { save, restore, promote, status, locate };
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const [action, key] = process.argv.slice(2),
    store = recovery();
  if (action === "save") console.log(store.save());
  else if (action === "restore") console.log(store.restore(key));
  else if (action === "status") store.status();
  else throw Error("Use save, restore [latest|passing|id], or status");
}
