import { chromium } from "playwright-core";
import { promises as fs } from "node:fs";
import path from "node:path";

const BASE = process.env.SMOKE_BASE_URL ?? "http://localhost:3000";
const OUT = path.resolve(".shots");
const executablePath =
  process.env.CHROME_PATH ??
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

async function run() {
  await fs.mkdir(OUT, { recursive: true });
  const browser = await chromium.launch({ executablePath, headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 960 },
    deviceScaleFactor: 2,
  });
  const page = await context.newPage();
  const errors = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(`PAGEERROR: ${error.message}`));

  async function shot(name, url, options = {}) {
    const response = await page.goto(`${BASE}${url}`, { waitUntil: "networkidle" });
    if (response && !response.ok()) throw new Error(`${url} → HTTP ${response.status()}`);
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: options.fullPage ?? true });
    return page.url();
  }

  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT, "landing.png"), fullPage: true });

  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(OUT, "login.png"), fullPage: true });

  await page.getByRole("button", { name: /Open the demo workspace/i }).click();
  await page.waitForURL(/\/overview/, { timeout: 45000 });
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(OUT, "overview.png"), fullPage: true });

  const routes = [
    ["content-types", "/w/northwind/content-types"],
    ["content-type-builder", null],
    ["entries", "/w/northwind/entries"],
    ["assets", "/w/northwind/assets"],
    ["users", "/w/northwind/users"],
    ["api-keys", "/w/northwind/api-keys"],
    ["environments", "/w/northwind/environments"],
    ["activity", "/w/northwind/activity"],
    ["settings", "/w/northwind/settings"],
  ];

  for (const [name, route] of routes) {
    if (!route) continue;
    await shot(name, route);
  }

  // Find and open a blog entry
  await page.goto(`${BASE}/w/northwind/entries`, { waitUntil: "networkidle" });
  const firstEntry = page.locator('a[href*="/entries/blog-post/"]').first();
  if (await firstEntry.count()) {
    const href = await firstEntry.getAttribute("href");
    await page.goto(`${BASE}${href}`, { waitUntil: "networkidle" });
    await page.waitForSelector("h1");
    await page.waitForTimeout(1200);
    await page.screenshot({ path: path.join(OUT, "entry-editor.png"), fullPage: true });
    await page.getByRole("button", { name: "Preview", exact: true }).first().click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT, "entry-preview.png"), fullPage: false });
    await page.keyboard.press("Escape");
  }

  // Content type editor
  await page.goto(`${BASE}/w/northwind/content-types`, { waitUntil: "networkidle" });
  const model = page.locator('a[href*="/content-types/ct_"]').first();
  if (await model.count()) {
    const href = await model.getAttribute("href");
    await page.goto(`${BASE}${href}`, { waitUntil: "networkidle" });
    await page.waitForSelector("text=Identity");
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(OUT, "content-type-builder.png"), fullPage: true });
  }

  // Mobile overview
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${BASE}/w/northwind/overview`, { waitUntil: "networkidle" });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT, "overview-mobile.png"), fullPage: true });

  await browser.close();
  console.log(JSON.stringify({ errors: [...new Set(errors)], out: OUT }, null, 2));
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
