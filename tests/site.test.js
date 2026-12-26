import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
const root = new URL("../", import.meta.url), html = readFileSync(new URL("index.html", root), "utf8");
test("every file the page needs exists", () => { for (const [, f] of html.matchAll(/(?:src|href)="((?!https?:|#)[^"]+)"/g)) assert.ok(existsSync(new URL(f, root)), f); });
test("every control the code looks for is on the page", () => { const js = readFileSync(new URL("js/main.js", root), "utf8"); for (const [, id] of js.matchAll(/\$\("#([\w-]+)"\)/g)) assert.ok(html.includes(`id="${id}"`), id); });
