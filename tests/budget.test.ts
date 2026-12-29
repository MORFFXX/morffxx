import test from "node:test";
import assert from "node:assert/strict";
import { record, budget, balance } from "../apps/studio/app/budget.ts";
test("manual token credits, warning threshold, exhaustion and refill", () => {
  const initial = { credited: 0, used: 0 };
  const active = record(initial, "credited", 100);
  assert.equal(balance(record(active, "used", 79)).status, "Available");
  const low = record(active, "used", 80);
  assert.deepEqual(balance(low), {
    remaining: 20,
    status: "Low balance (20% or less)",
  });
  const empty = record(low, "used", 20);
  assert.equal(balance(empty).status, "Exhausted");
  assert.equal(balance(record(empty, "credited", 100)).remaining, 100);
  assert.deepEqual(budget.parse(JSON.parse(JSON.stringify(low))), low);
});
test("prevent overdraft, corrupt totals and unsafe amounts", () => {
  const full = {
    credited: Number.MAX_SAFE_INTEGER,
    used: Number.MAX_SAFE_INTEGER,
  };
  for (const n of [0, -1, 1.1, NaN, Infinity, 1])
    assert.throws(() => record(full, "credited", n));
  assert.throws(() => record(full, "used", 1), /exceeds/);
  assert.throws(() => budget.parse({ credited: 0, used: 1 }));
});
