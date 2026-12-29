import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const origin = "git@github.com:MORFFXX/morffxx.git";
function run(command, args, capture = false) {
  return execFileSync(command, args, {
    encoding: "utf8",
    stdio: capture ? ["ignore", "pipe", "inherit"] : "inherit",
  })?.trim();
}

export function solo([action, name, ...extra], execute = run) {
  const read = (...args) => execute("git", args, true);
  const git = (...args) => execute("git", args);
  const clean = () => {
    if (read("status", "--porcelain"))
      throw Error(
        "Commit or set aside your changes first. Nothing is staged automatically.",
      );
  };
  if (
    extra.length ||
    (action === "feature"
      ? !/^[a-z0-9][a-z0-9-]*$/.test(name ?? "")
      : action !== "review" || name !== undefined)
  )
    throw Error("Use npm run feature -- short-name or npm run review.");
  if (
    read("remote", "get-url", "origin") !== origin ||
    read("remote", "get-url", "--push", "--all", "origin") !== origin
  )
    throw Error("Expected a single MORFFXX/morffxx SSH origin.");
  clean();
  if (action === "feature") {
    git(
      "fetch",
      "--no-tags",
      "origin",
      "refs/heads/main:refs/remotes/origin/main",
    );
    git("switch", "--no-track", "-c", "feature/" + name, "origin/main");
    return;
  }
  const branch = read("symbolic-ref", "--short", "HEAD");
  if (!/^(feature|review|fix|chore)\/[a-zA-Z0-9._-]+$/.test(branch))
    throw Error("Use a feature/, review/, fix/ or chore/ branch.");
  const sha = read("rev-parse", "HEAD");
  const update = () => {
    git(
      "fetch",
      "--no-tags",
      "origin",
      "refs/heads/main:refs/remotes/origin/main",
    );
    git("merge-base", "--is-ancestor", "origin/main", sha);
    if (!read("diff", "--name-only", "origin/main", sha))
      throw Error("No changes relative to main.");
  };
  update();
  git("diff", "--check", "origin/main", sha);
  git("diff", "--stat", "origin/main", sha);
  execute(process.execPath, ["scripts/check.mjs"]);
  update();
  clean();
  if (
    read("rev-parse", "HEAD") !== sha ||
    read("symbolic-ref", "--short", "HEAD") !== branch
  )
    throw Error("Checkout changed during verification. Run review again.");
  git(
    "-c",
    "push.followTags=false",
    "push",
    "--no-follow-tags",
    "origin",
    sha + ":refs/heads/" + branch,
  );
  const url =
    "https://github.com/MORFFXX/morffxx/compare/main..." + branch + "?expand=1";
  console.log("Review changes or open the existing pull request:", url);
  if (process.platform === "darwin") {
    try {
      execute("open", [url]);
    } catch {
      console.warn("Open the link above manually.");
    }
  }
}
if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  try {
    solo(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
