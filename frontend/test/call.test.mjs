import test from "node:test";
import assert from "node:assert/strict";
import { callPeer, joinCallSession } from "../src/lib/callSession.js";

function sdk(join = async () => {}) {
  const events = [];
  const call = {
    state: { callingState: "idle" },
    async join() {
      events.push("join");
      await join();
      this.state.callingState = "joined";
    },
    async leave() {
      events.push("leave");
      this.state.callingState = "left";
    },
    setPreferredIncomingVideoResolution(size) {
      events.push(size);
    },
  };
  const client = {
    call(type, id) {
      events.push([type, id]);
      return call;
    },
    async disconnectUser() {
      events.push("disconnect");
    },
  };
  return { events, client };
}
test("both participants resolve the same call and unrelated or malformed links are rejected", () => {
  assert.equal(callPeer("alpha-beta", "alpha"), "beta");
  assert.equal(callPeer("alpha-beta", "beta"), "alpha");
  for (const id of ["alpha-alpha", "other-stranger", "beta-alpha", "alpha-"])
    assert.throws(() => callPeer(id, "alpha"));
});
test("a low-bandwidth call joins once and duplicate cleanup releases the client once", async () => {
  const { client, events } = sdk();
  const session = await joinCallSession(
    client,
    "alpha-beta",
    true,
    new AbortController().signal,
  );
  await Promise.all([session.close(), session.close()]);
  assert.deepEqual(events, [
    ["default", "alpha-beta"],
    "join",
    { width: 320, height: 180 },
    "leave",
    "disconnect",
  ]);
});
test("a rejected join or navigation during join releases the session without rendering a successful call", async () => {
  for (const cancel of [false, true]) {
    const controller = new AbortController();
    const { events, client } = sdk(async () => {
      if (cancel) controller.abort();
      else throw new Error("offline");
    });
    await assert.rejects(
      joinCallSession(client, "alpha-beta", true, controller.signal),
    );
    assert.deepEqual(events, [
      ["default", "alpha-beta"],
      "join",
      "leave",
      "disconnect",
    ]);
  }
});
