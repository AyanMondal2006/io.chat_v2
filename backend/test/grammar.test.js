import test from "node:test";
import assert from "node:assert/strict";
import { checkEnglish, review } from "../src/services/grammar.js";

test("basic mode handles agreement and infinitives without disturbing whitespace", async () => {
  delete process.env.LANGUAGETOOL_URL;
  const draft = "  He don't know how to speaks English.  ";
  const result = await checkEnglish(draft, false);
  assert.equal(result.originalText, draft);
  assert.equal(
    result.correctedText,
    "  He doesn't know how to speak English.  ",
  );
  assert.equal(result.issues.length, 2);
});
test("overlapping and invalid provider offsets cannot corrupt the remaining text", () => {
  const item = (offset, length, value) => ({
    offset,
    length,
    replacements: [{ value }],
  });
  const result = review(
    "🙂teh !",
    [item(2, 3, "the"), item(3, 1, "z"), item(5, 1, ""), item(-2, 1, "")],
    "test",
  );
  assert.equal(result.correctedText, "🙂the!");
  assert.equal(result.issues.length, 2);
});
test("invalid grammar provider configuration returns reviewable basic corrections", async () => {
  const previous = process.env.LANGUAGETOOL_URL;
  process.env.LANGUAGETOOL_URL = "invalid endpoint";
  try {
    const result = await checkEnglish("He don't speak.", false);
    assert.equal(result.correctedText, "He doesn't speak.");
    assert.match(result.warning, /Basic English/);
  } finally {
    if (previous === undefined) delete process.env.LANGUAGETOOL_URL;
    else process.env.LANGUAGETOOL_URL = previous;
  }
});
