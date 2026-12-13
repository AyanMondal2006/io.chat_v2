import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { createServer } from "vite";

export async function verifyStoredProfile({ apiUrl, email, password, photo }) {
  const previousDirectory = process.cwd();
  const root = fileURLToPath(new URL("../", import.meta.url));
  let frontend;
  let browser;
  try {
    // Tailwind resolves the app's content globs from the frontend package.
    process.chdir(root);
    frontend = await createServer({
      root,
      envDir: false,
      define: { "import.meta.env.VITE_API_URL": JSON.stringify(apiUrl) },
      server: { watch: null, hmr: false, host: "127.0.0.1", port: 0 },
      logLevel: "error",
    });
    await frontend.listen();
    const origin = "http://127.0.0.1:" + frontend.httpServer.address().port;
    browser = await chromium.launch({ channel: "chrome", headless: true });
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
    });
    page.setDefaultTimeout(12000);
    await page.route(
      (url) =>
        url.protocol.startsWith("http") &&
        ![origin, new URL(apiUrl).origin].includes(url.origin),
      (route) => route.abort(),
    );
    await page.goto(origin + "/login");
    await page.getByLabel("Email address").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.getByRole("button", { name: "Open navigation" }).click();
    await page.getByRole("link", { name: "Edit profile" }).click();
    await page.getByLabel("Display name").fill("Morgan Lee");
    await page.getByLabel("Username", { exact: true }).fill("Morgan_Local");
    await page.getByLabel("Bio", { exact: true }).fill("Practising French.");
    await page.getByLabel("Profile picture file").setInputFiles({
      name: "portrait.png",
      mimeType: "image/png",
      buffer: photo,
    });
    const saved = page.waitForResponse(
      (response) =>
        response.request().method() === "PATCH" &&
        response.url() === apiUrl + "/account/profile",
    );
    await page.getByRole("button", { name: "Save changes" }).click();
    const response = await saved;
    assert.equal(response.status(), 200);
    const { user } = await response.json();
    assert.equal(user.username, "morgan_local");
    await page.getByText("Profile saved.").waitFor();
    await page.reload();
    await page.getByLabel("Display name").waitFor();
    assert.equal(
      await page.getByLabel("Display name").inputValue(),
      "Morgan Lee",
    );
    assert.equal(
      await page.getByLabel("Bio", { exact: true }).inputValue(),
      "Practising French.",
    );
    await page.setViewportSize({ width: 1280, height: 800 });
    const link = page.getByRole("link", { name: "Edit profile" });
    await link.getByText("@morgan_local").waitFor();
    const image = link.locator("img");
    assert.equal(await image.getAttribute("src"), user.profilePic);
    assert.equal(
      await image.evaluate(async (img) => {
        await img.decode();
        return img.naturalWidth;
      }),
      256,
    );
  } finally {
    await browser?.close();
    await frontend?.close();
    process.chdir(previousDirectory);
  }
}
