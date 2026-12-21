import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { StreamChat } from "stream-chat";
import { getStreamToken } from "../lib/api.js";
import { api } from "../lib/workspace.js";

export const channelId = (userId, peerId) => [userId, peerId].sort().join("-");

export function retryChatRequest(failures, error) {
  const status = error.response?.status ?? error.status;
  return (
    failures === 0 &&
    (status === 408 ||
      status >= 500 ||
      ["ERR_NETWORK", "ECONNABORTED", "ETIMEDOUT", "ECONNRESET"].includes(
        error.code,
      ))
  );
}

// Start the access check while the SDK connects and the chat UI downloads.
export function useChatRoom(userId, peerId) {
  return useQuery({
    queryKey: ["chatRoom", userId, peerId],
    enabled: !!peerId,
    queryFn: async () => {
      const { id } = await api(
        "post",
        "/chat/conversations/" + peerId,
        { kind: "chat" },
        { timeout: 20_000 },
      );
      if (id !== channelId(userId, peerId)) throw new Error("Invalid room");
      return id;
    },
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: retryChatRequest,
    retryDelay: 400,
  });
}

function preview(message) {
  if (!message || message.deleted_for_me) return null;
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
export function useChatPreviews(client, userId, friends, lowBandwidth) {
  const storageKey = "iochat-hidden:" + userId;
  const [previews, setPreviews] = useState(() => {
    try {
      const ids = JSON.parse(localStorage.getItem(storageKey) || "[]");
      return Object.fromEntries(ids.map((id) => [id, { hidden: true }]));
    } catch {
      return {};
    }
  });
  useEffect(() => {
    const hidden = Object.keys(previews).filter((id) => previews[id]?.hidden);
    try {
      localStorage.setItem(storageKey, JSON.stringify(hidden));
    } catch {
      // Stream still stores the hidden status for this member.
    }
  }, [previews, storageKey]);

  function onHistoryChange(id, hidden) {
    setPreviews((previous) => ({
      ...previous,
      [id]: hidden ? { hidden } : null,
    }));
  }

  function onDeleted(id, messageId, forMe) {
    setPreviews((previous) => {
      const last = previous[id];
      if (last?.id !== messageId) return previous;
      return {
        ...previous,
        [id]: forMe ? null : { ...last, text: "Message deleted" },
      };
    });
  }
  const cache = useQueryClient();
  useEffect(() => {
    if (!client || !friends?.length) return;
    let cancelled = false;
    let timer;
    const ids = friends.map((friend) => channelId(userId, friend._id));
    const update = (id, message, isEdit = false) => {
      if (message?.deleted_for_me) {
        onDeleted(id, message.id, true);
        return;
      }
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
      if (lowBandwidth) return;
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
        for (const { channel, messages, hidden } of channels) {
          if (hidden || channel.hidden) onHistoryChange(channel.id, true);
          else update(channel.id, messages?.at(-1));
        }
      }
    };
    // Friend names and languages remain usable while previews are unavailable.
    const load = () => refresh().catch(() => {});
    load();
    const listener = client.on(
      ({ type, message, channel_id, channel, user, deleted_for_me }) => {
        const id = channel_id || channel?.id;
        if (id && type === "channel.hidden") onHistoryChange(id, true);
        if (id && type === "channel.visible") onHistoryChange(id, false);
        if (deleted_for_me && message) {
          onDeleted(id, message.id, true);
          return;
        }
        if (type === "connection.recovered") load();
        const isNew =
          type === "message.new" || type === "notification.message_new";
        if (
          (isNew || type === "message.updated" || type === "message.deleted") &&
          (!message?.parent_id || message.show_in_channel)
        ) {
          if (!lowBandwidth) update(id, message, !isNew);
          else if (isNew) onHistoryChange(id, false);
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
  }, [client, userId, friends, cache, lowBandwidth]);
  return { previews, onHistoryChange, onDeleted };
}

export function useChatSession({ _id, fullName, profilePic }, enabled) {
  const cache = useQueryClient();
  const [session, setSession] = useState({});
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let client;
    const requestToken = () =>
      cache.fetchQuery({
        queryKey: ["chatToken", _id],
        queryFn: getStreamToken,
        gcTime: 0,
        retry: retryChatRequest,
        retryDelay: 400,
      });
    async function connect() {
      const credentials = await requestToken();
      if (cancelled) return;
      const key = credentials.apiKey || import.meta.env.VITE_STREAM_API_KEY;
      if (!key) {
        setSession({ failed: true, message: "Chat is missing its API key." });
        return;
      }
      let firstToken = credentials.token;
      if (!firstToken) throw new Error("Missing chat token");
      client = new StreamChat(key, { timeout: 10_000, enableWSFallback: true });
      await client.connectUser(
        { id: _id, name: fullName, image: profilePic },
        async () => {
          const token = firstToken || (await requestToken()).token;
          firstToken = null;
          return token;
        },
      );
      if (!cancelled) setSession({ client });
    }
    const connecting = connect().catch((error) => {
      if (cancelled) return;
      const message = client
        ? "Couldn’t connect to the messaging service. Check your connection and try again."
        : error.response?.data?.message ||
          "Couldn’t sign in to chat. Please try again.";
      setSession({ failed: true, message });
    });
    return () => {
      cancelled = true;
      setSession({});
      void connecting.then(() => client?.disconnectUser()).catch(() => {});
    };
  }, [enabled, _id, fullName, profilePic, attempt, cache]);
  return {
    ...session,
    retry() {
      setSession({});
      setAttempt((n) => n + 1);
    },
  };
}
