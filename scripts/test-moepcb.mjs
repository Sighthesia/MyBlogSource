// Run against the locally served Hugo output, using the web project's Playwright.
import { createRequire } from "node:module";
import { resolve } from "node:path";
const web = process.argv[2] || "../Hardware-Misc/MoePCB_DAPLink/web";
const { chromium, expect } = createRequire(resolve(web, "package.json"))("@playwright/test");
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 920 }, colorScheme: "light" });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("http://127.0.0.1:1313/moepcb/");
  const root = page.locator("#root");
  await expect(root.locator(".chooser")).toBeVisible();
  await expect(root.locator(".board")).toHaveCount(0);
  await page.locator("#appearance-switcher").click();
  await expect(root).toHaveAttribute("data-dark", "");
  await root.locator(".chooser .Reimu").click();
  await expect(root.locator(".board i").first()).toHaveAttribute("style", /opacity/);
  await root.getByRole("button", {name:"连接设备",exact:true}).click();
  await expect(root.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await root.getByLabel("退出预览").click();
  await expect(root.locator(".chooser")).toBeVisible();
  await page.waitForFunction(async () => !!(await caches.match(document.querySelector('link[rel="stylesheet"]').href)));
  await page.context().setOffline(true);
  await page.reload();
  await expect(root).toHaveAttribute("data-dark", "");
  await root.locator(".chooser .Cirno").click();
  await expect(root.locator(".board i").first()).toHaveAttribute("style", /opacity/);
  for (const width of [320, 390, 768, 840, 1024, 1080, 1440]) {
    await page.setViewportSize({ width, height: 860 });
    const tabs = root.locator("nav button");
    await expect(tabs).toHaveCount(4);
    for (const tab of await tabs.all()) {
      await tab.click();
      await expect(tab).toHaveAttribute("aria-current", "page");
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(860);
      await expect(root.getByLabel("退出预览")).toBeInViewport();
    }
  }
  expect(errors).toEqual([]);
  console.log("Blog theme, offline board previews and responsive tabs passed");
} finally {
  await browser.close();
}
