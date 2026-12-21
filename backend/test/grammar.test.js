import test from "node:test";
import assert from "node:assert/strict";
import { checkEnglish, review } from "../src/services/grammar.js";

const change = (offset, length, value) => ({
  offset,
  length,
  replacements: [{ value }],
});

test("opposing LanguageTool suggestions form one agreement correction", () => {
  const result = review(
    "This are a test.",
    [change(0, 4, "These"), change(5, 3, "is")],
    "LanguageTool",
  );
  assert.equal(result.correctedText, "This is a test.");
  assert.equal(result.issues.length, 1);
  assert.equal(
    review("i has a book. i am agree.", [], "basic").correctedText,
    "I have a book. I agree.",
  );
  assert.equal(
    review("These is a test.", [], "basic").correctedText,
    "This is a test.",
  );
});

test("ambiguous agreement stays out of bulk changes", () => {
  const result = review(
    "This are examples. He go to school. I has a book. She are happy. I am agree with you.",
    [],
    "basic",
  );
  assert.deepEqual(result.issues[0].suggestions, ["This is", "These are"]);
  assert.equal(result.issues[0].canApply, false);
  assert.equal(
    result.correctedText,
    "This are examples. He goes to school. I have a book. She is happy. I agree with you.",
  );
  const related = review(
    "The students runs.",
    [change(4, 8, "student"), change(13, 4, "run")],
    "test",
  );
  assert.equal(related.hasCorrections, false);
});

test("leave names, URLs, handles, email, code and emoji intact", () => {
  const text =
    "Ayan uses io.chat and myAPI 🙂 https://example.com/teh @teh teh@example.com `teh`. Where did he go? If she were here, she would know.";
  const result = review(
    text,
    [
      { ...change(0, 4, "Alan"), rule: { issueType: "misspelling" } },
      change(text.indexOf("🙂"), 1, "x"),
      change(text.indexOf("myAPI"), 5, "my app"),
    ],
    "test",
  );
  assert.equal(result.correctedText, text);
  assert.equal(result.issues.length, 0);
});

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
