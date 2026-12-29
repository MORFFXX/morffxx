import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

test("static hosting estimate and every AI pack reconcile in cents", () => {
  const page = readFileSync("apps/site/index.html", "utf8");
  const amounts = [...page.matchAll(/<dd>\$(\d+)<\/dd>/g)].map((m) =>
    Number(m[1]),
  );
  const monthly = amounts.pop();
  assert.equal(
    amounts.reduce((a, b) => a + b, 0),
    monthly,
  );
  assert.equal(monthly * 6, 3000);
  assert.match(page, /Contributions are closed/);
  const controls = {
    pack: {
      value: "1000",
      addEventListener(type, handler) {
        assert.equal(type, "change");
        this.change = handler;
      },
    },
    usage: {},
    fee: {},
    total: {},
  };
  runInNewContext(page.match(/<script>([\s\S]*?)<\/script>/)[1], {
    document: { getElementById: (id) => controls[id] },
  });
  assert.equal(controls.total.textContent, "$10.50");
  const packs = [...page.matchAll(/<option value="(\d+)"/g)].map((m) =>
    Number(m[1]),
  );
  assert.deepEqual(packs, [500, 1000, 2500, 5000]);
  for (const credits of packs) {
    controls.pack.value = String(credits);
    controls.pack.change();
    const cents = (id) =>
      Math.round(Number(controls[id].textContent.slice(1)) * 100);
    assert.equal(cents("usage"), credits);
    assert.equal(cents("fee"), credits / 20);
    assert.equal(cents("total"), credits + credits / 20);
  }
});
