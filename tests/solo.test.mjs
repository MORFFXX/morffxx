import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { solo } from "../scripts/solo.mjs";

function harness({
  branch = "feature/waves",
  dirty = false,
  changed = false,
  failTests = false,
  behind = false,
  wrong = false,
} = {}) {
  const calls = [];
  let checked = false;
  const execute = (command, args) => {
    calls.push([command, ...args]);
    if (command === process.execPath) {
      if (failTests) throw Error("failed tests");
      checked = true;
    }
    switch (args[0]) {
      case "remote":
        return wrong ? "unknown" : "git@github.com:MORFFXX/morffxx.git";
      case "status":
        return dirty ? " M README.md" : "";
      case "symbolic-ref":
        return branch;
      case "rev-parse":
        return checked && changed ? "different" : "verified";
      case "merge-base":
        if (behind && checked) throw Error("main advanced");
        break;
      case "diff":
        return "README.md";
    }
  };
  return { calls, execute };
}
test("solo review sends only the verified branch commit, never tags or main", () => {
  const { calls, execute } = harness();
  solo(["review"], execute);
  const push = calls.filter((c) => c.includes("push"));
  assert.equal(push.length, 1);
  assert.equal(push[0].at(-1), "verified:refs/heads/feature/waves");
  assert.ok(push[0].includes("--no-follow-tags"));
  assert.ok(
    calls.findIndex((c) => c.includes("scripts/check.mjs")) <
      calls.indexOf(push[0]),
  );
});
test("solo review fails closed on wrong target, changes, stale main or failed tests", () => {
  for (const options of [
    { wrong: true },
    { branch: "main" },
    { dirty: true },
    { changed: true },
    { behind: true },
    { failTests: true },
  ]) {
    const { calls, execute } = harness(options);
    assert.throws(() => solo(["review"], execute));
    assert.ok(!calls.some((c) => c.includes("push")));
  }
});
test("feature starts at fetched main without modifying local main", () => {
  const { calls, execute } = harness();
  assert.throws(() => solo(["feature", "--force"], execute));
  solo(["feature", "liquid"], execute);
  assert.deepEqual(calls.at(-1), [
    "git",
    "switch",
    "--no-track",
    "-c",
    "feature/liquid",
    "origin/main",
  ]);
});
test("solo ruleset requires both checks, no second developer and no bypass", () => {
  const config = JSON.parse(
    readFileSync(".github/rulesets/solo-main.json", "utf8"),
  );
  assert.equal(config.enforcement, "active");
  assert.deepEqual(config.bypass_actors, []);
  assert.deepEqual(config.conditions.ref_name.include, ["refs/heads/main"]);
  const rules = Object.fromEntries(
    config.rules.map((r) => [r.type, r.parameters]),
  );
  assert.equal(rules.pull_request.required_approving_review_count, 0);
  assert.equal(
    rules.required_status_checks.strict_required_status_checks_policy,
    true,
  );
  assert.deepEqual(
    rules.required_status_checks.required_status_checks.map((c) => c.context),
    ["checks", "headless"],
  );
});
