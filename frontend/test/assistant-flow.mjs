import assert from "node:assert/strict";

export async function verifyAssistant(page, url) {
  const chats = new Map();
  const requests = [];
  const pattern = "**/api/ai/chats**";
  await page.route(pattern, (route) => {
    const req = route.request();
    const { pathname, searchParams } = new URL(req.url());
    const id = pathname.split("/").at(-1);
    const current = chats.get(id);
    if (req.method() === "DELETE") {
      chats.delete(id);
      return route.fulfill({ status: 204 });
    }
    if (req.method() === "PATCH") {
      current.title = req.postDataJSON().title;
      return route.fulfill({ json: { title: current.title } });
    }
    if (req.method() === "POST") {
      const body = req.postDataJSON();
      requests.push(body);
      const chat = chats.get(body.chatId) || {
        _id: String(chats.size + 1),
        title: body.text,
        turns: [],
      };
      chat.turns.push({
        _id: String(requests.length),
        action: body.action,
        question: body.text,
        answer: "Answer " + requests.length,
      });
      chats.set(chat._id, chat);
      return route.fulfill({ json: chat });
    }
    if (id !== "chats")
      return route.fulfill({
        json: current || {},
        status: current ? 200 : 404,
      });
    const q = searchParams.get("q") || "";
    return route.fulfill({
      json: {
        items: Array.from(chats.values(), ({ _id, title }) => ({
          _id,
          title,
        })).filter((chat) => chat.title.includes(q)),
        next: null,
      },
    });
  });

  const button = (name) => page.getByRole("button", { name, exact: true });
  const input = page.getByRole("textbox", { name: "Your question or text" });
  const approval = page.getByRole("checkbox", {
    name: "Send to AI and save to my history",
  });
  try {
    await page.goto(url + "/assistant");
    await input.fill("Practice English");
    assert.equal(await button("Send message").isDisabled(), true);
    await approval.check();
    await button("Send message").click();
    await page.getByText("Answer 1", { exact: true }).waitFor();
    assert.equal(requests[0].includeHistory, false);
    await page.reload();
    await page.getByText("Answer 1", { exact: true }).waitFor();
    await button("Rename chat").click();
    await page.getByLabel("Chat title", { exact: true }).fill("Lesson one");
    await button("Save").click();
    const link = page.getByRole("link", { name: "Lesson one" });
    await link.waitFor();
    await button("New chat").click();
    await page
      .getByRole("heading", { name: "What can I help with?" })
      .waitFor();
    const search = page.getByRole("searchbox", { name: "Search chat titles" });
    await search.fill("other");
    await page.getByText("No matching chats.").waitFor();
    await search.fill("Lesson");
    await link.click();
    await page.setViewportSize({ width: 360, height: 720 });
    await button("Show chat history").click();
    await link.click();
    await input.fill("Tell me more");
    await approval.check();
    await page.getByLabel("Include the last exchange").check();
    await button("Send message").click();
    await page.getByText("Answer 2", { exact: true }).waitFor();
    assert.equal(requests[1].chatId, "1");
    assert.equal(requests[1].turnCount, 1);
    assert.equal(requests[1].includeHistory, true);
    assert.equal(
      await page.getByText("Answer 1", { exact: true }).isVisible(),
      true,
    );
    await button("Delete chat").click();
    await button("Delete").click();
    await page.waitForURL("**/assistant");
    assert.equal(chats.size, 0);
    await page.reload();
    await button("Show chat history").click();
    await page.getByText("Your saved chats will appear here.").waitFor();
  } finally {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.unroute(pattern);
  }
}

export async function verifyWallpaper(page, room) {
  const open = room.getByRole("button", {
    name: "Chat wallpaper",
    exact: true,
  });
  const dialog = page.getByRole("dialog", { name: "Chat wallpaper" });
  const apply = dialog.getByRole("button", { name: "Apply wallpaper" });
  const background = () =>
    room.evaluate((el) => getComputedStyle(el).backgroundImage);
  await open.click();
  await dialog.getByRole("button", { name: "Ocean" }).click();
  await dialog.getByLabel("Show doodles").uncheck();
  await apply.click();
  await dialog.waitFor({ state: "hidden" });
  const ocean = await background();
  assert.match(ocean, /linear-gradient\(135deg/);
  await page.reload();
  await open.waitFor();
  assert.equal(await background(), ocean);
  await open.click();
  assert.equal(await dialog.getByLabel("Show doodles").isChecked(), false);
  const photo = await page.screenshot({
    type: "png",
    clip: { x: 0, y: 0, width: 320, height: 160 },
  });
  await dialog
    .getByLabel("Wallpaper image")
    .setInputFiles({ name: "image.png", mimeType: "image/png", buffer: photo });
  const preview = dialog.locator(".wallpaper-photo");
  const surface = room.locator(".chat-surface");
  await preview.waitFor();
  await preview.locator("img").evaluate((img) => img.decode());
  const position = (locator) =>
    locator.evaluate((el) => getComputedStyle(el).backgroundPosition);
  const initial = await position(preview);
  const { x, y, width, height } = await preview.boundingBox();
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down();
  await page.mouse.move(x + width / 4, y + height / 2);
  await page.mouse.up();
  const adjusted = await position(preview);
  assert.notEqual(adjusted, initial);
  await apply.click();
  await dialog.waitFor({ state: "hidden" });
  assert.equal(await position(surface), adjusted);
  assert.ok(
    await surface.evaluate((el) =>
      getComputedStyle(el).backgroundImage.includes("data:image/jpeg"),
    ),
  );
  await open.click();
  await dialog.getByRole("button", { name: "Fit", exact: true }).click();
  await apply.click();
  await dialog.waitFor({ state: "hidden" });
  await page.reload();
  await open.waitFor();
  assert.match(
    await surface.evaluate((el) => getComputedStyle(el).backgroundSize),
    /contain/,
  );
  await open.click();
  await dialog.getByRole("button", { name: "Fill", exact: true }).click();
  assert.equal(await position(preview), adjusted);
  await dialog.getByRole("button", { name: "Reset" }).click();
  await apply.click();
  await dialog.waitFor({ state: "hidden" });
  assert.equal(
    await page.evaluate(() => localStorage.getItem("iochat-wallpaper:test-a")),
    null,
  );
}
