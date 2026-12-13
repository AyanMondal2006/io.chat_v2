import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { StreamChat } from "stream-chat";
import { getStreamToken } from "../lib/api.js";

const key = import.meta.env.VITE_STREAM_API_KEY;

export const channelId = (userId, peerId) => [userId, peerId].sort().join("-");

function preview(message) {
  if (!message) return null;
  const attachment = message.attachments?.[0];
  const label = {
    image: "Photo",
    video: "Video",
    voiceRecording: "Voice message",
    audio: "Audio",
  }[attachment?.type];
  return {
    id: message.id,
    from: message.user?.id,
    time: new Date(message.created_at).getTime() || 0,
    text:
      message.deleted_at || message.type === "deleted"
        ? "Message deleted"
        : message.text?.trim() || label || attachment?.title || "Attachment",
  };
}

// Fetch just the latest message without watching or marking other chats as read.
export function useChatPreviews(client, userId, friends) {
  const [previews, setPreviews] = useState({});
  const cache = useQueryClient();
  useEffect(() => {
    if (!client || !friends?.length) return;
    let cancelled = false;
    let timer;
    const ids = friends.map((friend) => channelId(userId, friend._id));
    const update = (id, message, isEdit = false) => {
      const next = preview(message);
      if (!next || !ids.includes(id)) return;
      setPreviews((previous) => {
        const last = previous[id];
        if (isEdit ? last?.id !== next.id : last?.time > next.time)
          return previous;
        return { ...previous, [id]: next };
      });
    };
    const refresh = async () => {
      for (let i = 0; i < ids.length && !cancelled; i += 30) {
        const channels = await client.queryChannelsRequest(
          {
            members: { $in: [userId] },
            cid: { $in: ids.slice(i, i + 30).map((id) => "messaging:" + id) },
          },
          { last_message_at: -1 },
          { limit: 30, message_limit: 1, watch: false },
        );
        if (cancelled) return;
        for (const { channel, messages } of channels) {
          update(channel.id, messages?.at(-1));
        }
      }
    };
    // Friend names and languages remain usable while previews are unavailable.
    const load = () => refresh().catch(() => {});
    load();
    const listener = client.on(
      ({ type, message, channel_id, channel, user }) => {
        if (type === "connection.recovered") load();
        const isNew =
          type === "message.new" || type === "notification.message_new";
        if (
          (isNew || type === "message.updated" || type === "message.deleted") &&
          (!message?.parent_id || message.show_in_channel)
        ) {
          update(channel_id || channel?.id, message, !isNew);
        }
        if (
          (isNew && message?.user?.id !== userId) ||
          (type === "message.read" && user?.id === userId) ||
          type === "notification.mark_read" ||
          type === "notification.mark_unread"
        ) {
          clearTimeout(timer);
          timer = setTimeout(() => {
            cache.invalidateQueries({ queryKey: ["unread", userId] });
          }, 500);
        }
      },
    );
    return () => {
      cancelled = true;
      listener.unsubscribe();
      clearTimeout(timer);
    };
  }, [client, userId, friends, cache]);
  return previews;
}

export function useChatSession({ _id, fullName, profilePic }, enabled) {
  const [session, setSession] = useState({});
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let client;
    async function connect() {
      if (!key) throw new Error("Missing chat configuration");
      let firstToken = (await getStreamToken()).token;
      if (!firstToken) throw new Error("Missing chat token");
      if (cancelled) return;
      client = new StreamChat(key);
      await client.connectUser(
        { id: _id, name: fullName, image: profilePic },
        async () => {
          const token = firstToken || (await getStreamToken()).token;
          firstToken = null;
          return token;
        },
      );
      if (!cancelled) setSession({ client });
    }
    const connecting = connect().catch(() => {
      if (!cancelled) setSession({ failed: true });
    });
    return () => {
      cancelled = true;
      setSession({});
      void connecting.then(() => client?.disconnectUser()).catch(() => {});
    };
  }, [enabled, _id, fullName, profilePic, attempt]);
  return {
    ...session,
    retry() {
      setSession({});
      setAttempt((n) => n + 1);
    },
  };
}
