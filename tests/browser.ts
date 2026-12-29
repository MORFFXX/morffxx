import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const browser = await chromium.launch({ channel: "chrome" });
try {
  await mkdir("out", { recursive: true });
  const page = await browser.newPage({
    viewport: { width: 1360, height: 850 },
  });
  const errors: string[] = [];
  page.on("pageerror", (e: Error) => errors.push(e.message));
  await page.goto("http://127.0.0.1:3000");
  await page
    .locator("input[multiple]")
    .setInputFiles(["apps/studio/public/1.png", "apps/studio/public/0.png"]);
  await page.getByText("Gravity well", { exact: false }).first().click();
  await page.getByRole("button", { name: "Export ↑" }).waitFor();
  await page.waitForFunction(
    () => !document.querySelector<HTMLButtonElement>(".export")?.disabled,
  );
  await page.getByRole("button", { name: "Group", exact: true }).click();
  await page.locator(".graph button").nth(1).waitFor();
  await page.getByRole("button", { name: "Preset JSON" }).click();
  const editor = page.getByRole("textbox", { name: "Preset JSON" });
  const master = JSON.parse(await editor.inputValue());
  assert.equal(master.format, "morffxx");
  assert.equal(master.images, undefined);
  assert.equal(master.graph.nodes[0].parent, master.graph.nodes[1].id);
  await editor.fill(
    JSON.stringify({ ...master, outputFormat: "PNG", fps: 30 }),
  );
  await page.getByRole("button", { name: "Apply settings" }).click();
  assert.equal(
    await page.getByLabel("Format", { exact: true }).inputValue(),
    "PNG",
  );
  await page.screenshot({ path: "out/studio.png" });
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save Project" }).click();
  const path = await (await download).path();
  await page.locator('header input[accept*="morffxx"]').setInputFiles(path);
  await page.waitForFunction(() =>
    document.querySelector("footer code")?.textContent?.startsWith("1 /"),
  );
  await page.goto("http://127.0.0.1:3000/cli");
  await page.getByLabel("Command", { exact: true }).selectOption("inspect");
  await page
    .getByLabel("Command input")
    .setInputFiles("examples/basic/gravity-well.morffxx");
  await page.getByRole("button", { name: /Run inspect/ }).click();
  const result = page.getByRole("dialog", { name: "Command result" });
  assert.equal(JSON.parse(await result.locator("pre").innerText()).width, 480);
  await result.getByRole("button", { name: "Close" }).click();
  await page.getByLabel("Command", { exact: true }).selectOption("preview");
  await page.getByLabel("Use workspace images").check();
  await page.getByRole("button", { name: /Run preview/ }).click();
  await result
    .locator("img")
    .evaluate(async (image: HTMLImageElement) => image.decode());
  assert.equal(
    await result
      .locator("img")
      .evaluate((image: HTMLImageElement) => image.naturalWidth),
    480,
  );
  await result.getByRole("button", { name: "Close" }).click();
  await page.screenshot({ path: "out/cli.png" });
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
