import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

test(
  "local push policy allows review branches and rejects any direct main update",
  { skip: process.platform === "win32" },
  () => {
    const run = (refs) =>
      spawnSync("sh", [".github/hooks/pre-push"], {
        input: refs
          .map((ref) => "refs/heads/topic abc refs/heads/" + ref + " def\n")
          .join(""),
        encoding: "utf8",
      });
    assert.equal(run(["review/studio-0.1.0"]).status, 0);
    for (const refs of [["main"], ["topic", "main"]]) {
      const result = run(refs);
      assert.equal(result.status, 1);
      assert.match(result.stderr, /Direct main pushes/);
    }
  },
);
