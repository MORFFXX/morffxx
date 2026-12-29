import { copyFileSync, mkdirSync, mkdtempSync } from "node:fs";
mkdirSync("out", { recursive: true });
const dir = mkdtempSync("out/site-");
copyFileSync("apps/site/index.html", dir + "/index.html");
copyFileSync("docs/gravity-well.mp4", dir + "/gravity-well.mp4");
console.log(dir);
