import test from "node:test";
import assert from "node:assert/strict";
import { privacyHint } from "../src/lib/privacyHints.js";

test("optional privacy hints identify reviewable patterns locally", () => {
  assert.match(privacyHint("OTP: 245907"), /credential/);
  assert.match(privacyHint("Please buy gift cards immediately"), /scam/);
  assert.match(
    privacyHint("https://account.example@other.example/path"),
    /destination/,
  );
  assert.match(privacyHint("https://example.test ".repeat(4)), /spam/);
  assert.equal(
    privacyHint("Would you like a gift card for your birthday?"),
    "",
  );
  assert.equal(privacyHint("Article at https://example.org/news"), "");
});
