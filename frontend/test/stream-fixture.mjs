import { review } from "../../backend/src/services/grammar.js";
import { StreamChat } from "stream-chat";

export async function simulateConversation(page) {
  const actor = {
    id: "test-a",
    name: "Local Tester",
    role: "user",
    online: true,
    mutes: [],
    channel_mutes: [],
    blocked_user_ids: [],
  };
  const peer = {
    id: "test-b",
    name: "Language Partner",
    image: "/favicon.svg",
    role: "user",
    online: true,
  };
  const id = "test-a-test-b",
    cid = "messaging:" + id,
    now = new Date().toISOString();
  const members = [actor, peer].map((user) => ({
    user,
    user_id: user.id,
    role: "member",
  }));
  const caps = [
    "read-events",
    "send-message",
    "send-reaction",
    "send-reply",
    "quote-message",
    "edit-own-message",
    "delete-own-message",
    "pin-message",
    "send-typing-events",
    "upload-file",
  ];
  const channel = {
    id,
    cid,
    type: "messaging",
    created_at: now,
    updated_at: now,
    created_by: actor,
    own_capabilities: caps,
    member_count: 2,
    config: {
      name: "messaging",
      typing_events: true,
      read_events: true,
      reactions: true,
      replies: true,
      uploads: true,
      commands: [],
    },
  };
  const received = {
    id: "local-message",
    cid,
    type: "regular",
    text: "Local conversation history",
    user: peer,
    created_at: now,
    updated_at: now,
    attachments: [],
    mentioned_users: [],
    latest_reactions: [],
    own_reactions: [],
    reaction_counts: {},
    reply_count: 0,
  };
  const failDeleteOnce = new Set();
  const deletions = [];
  const history = [];
  const sent = [];
  const reactions = [];
  const sockets = new Set();
  const token = new StreamChat("local").devToken(actor.id);
  await page.route("**/api/chat/token", (r) =>
    r.fulfill({ json: { token, apiKey: "fixture-public-key" } }),
  );
  await page.route("**/api/chat/conversations/*", (r) =>
    r.fulfill({ json: { id } }),
  );
  await page.route("**/api/chat/correct", async (r) => {
    const { text } = r.request().postDataJSON();
    await r.fulfill({ json: review(text, [], "Local test service") });
  });
  await page.routeWebSocket(/stream-io-api\.com/, (ws) => {
    sockets.add(ws);
    ws.onClose(() => sockets.delete(ws));
    setTimeout(() => {
      try {
        ws.send(
          JSON.stringify({
            type: "health.check",
            connection_id: "local-connection",
            me: actor,
            created_at: now,
          }),
        );
      } catch {
        /* StrictMode cleanup */
      }
    }, 10);
  });
  await page.route(/https:\/\/[^/]*stream-io-api\.com\//, async (r) => {
    const url = new URL(r.request().url()),
      path = url.pathname;
    let data = {};
    if (path.startsWith("/messages/") && r.request().method() === "DELETE") {
      const message = [received, ...sent].find(
        (row) => row.id === path.split("/").pop(),
      );
      const forMe = url.searchParams.get("delete_for_me") === "true";
      deletions.push({ id: message.id, forMe });
      if (failDeleteOnce.delete(message.id)) {
        return r.fulfill({
          status: 403,
          json: { code: 17, message: "Fixture failure" },
        });
      }
      data = { message: { ...message, type: "deleted", deleted_at: now } };
    } else if (path.endsWith("/hide") || path.endsWith("/show")) {
      history.push({
        action: path.split("/").pop(),
        ...r.request().postDataJSON(),
      });
    } else if (path === "/channels")
      data = { channels: [{ channel, messages: [sent.at(-1) || received] }] };
    else if (path.endsWith("/query"))
      data = {
        channel,
        messages: [received, ...sent],
        members,
        watchers: [],
        watcher_count: 2,
        pinned_messages: [],
        read: members.map((m) => ({
          user: m.user,
          last_read: now,
          unread_messages: 0,
        })),
        membership: members[0],
      };
    else if (path.endsWith("/message")) {
      const body = r.request().postDataJSON().message;
      const message = {
        ...received,
        ...body,
        user: actor,
        id: body.id || "sent-" + sent.length,
      };
      sent.push(message);
      data = { message };
      for (const ws of sockets)
        ws.send(
          JSON.stringify({
            type: "message.new",
            cid,
            channel_type: "messaging",
            channel_id: id,
            message,
            user: actor,
            created_at: now,
          }),
        );
    } else if (path.endsWith("/reaction") && r.request().method() === "POST") {
      const reaction = {
        ...r.request().postDataJSON().reaction,
        user: actor,
        user_id: actor.id,
        message_id: received.id,
        created_at: now,
      };
      reactions.push(reaction);
      received.own_reactions = [reaction];
      received.latest_reactions = [reaction];
      received.reaction_counts = { [reaction.type]: 1 };
      data = { reaction, message: received };
      for (const ws of sockets)
        ws.send(
          JSON.stringify({
            type: "reaction.new",
            cid,
            reaction,
            message: received,
            user: actor,
            created_at: now,
          }),
        );
    } else if (path.includes("/drafts/query")) data = { drafts: [] };
    await r.fulfill({ json: data });
  });
  return {
    sent,
    history,
    failDeleteOnce,
    deletions,
    reactions,
    broadcast(event) {
      for (const ws of sockets)
        ws.send(
          JSON.stringify({
            created_at: now,
            cid,
            channel_id: id,
            channel_type: "messaging",
            ...event,
          }),
        );
    },
    received,
    peer,
  };
}
