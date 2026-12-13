// Existing call IDs consist of the two sorted account IDs.
export function callPeer(roomId, userId) {
  const prefix = userId + "-",
    suffix = "-" + userId;
  const peer = roomId.startsWith(prefix)
    ? roomId.slice(prefix.length)
    : roomId.endsWith(suffix)
      ? roomId.slice(0, -suffix.length)
      : "";
  if (!peer || peer === userId || [peer, userId].sort().join("-") !== roomId)
    throw new Error("Invalid call ID");
  return peer;
}

export async function joinCallSession(client, id, lowBandwidth, signal) {
  let call;
  let closing;
  function close() {
    closing ??= (async () => {
      try {
        if (call && call.state.callingState !== "left") await call.leave();
      } finally {
        await client.disconnectUser();
      }
    })();
    return closing;
  }
  try {
    signal.throwIfAborted();
    call = client.call("default", id);
    await call.join();
    signal.throwIfAborted();
    if (lowBandwidth)
      await call.setPreferredIncomingVideoResolution({
        width: 320,
        height: 180,
      });
    return { client, call, close };
  } catch (error) {
    await close();
    throw error;
  }
}
