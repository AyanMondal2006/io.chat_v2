import "stream-chat-react/dist/css/index.css";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import useAuthUser from "../hooks/useAuthUser.js";

import ConversationActions, {
  ContactButton,
} from "../components/ConversationActions.jsx";
import { useThemeStore } from "../store/useThemeStore.js";
import { retryChatRequest } from "../hooks/useChatSession.js";
import WritingTools from "../components/WritingTools.jsx";
import TranslatableMessage, {
  ChatMessageActions,
} from "../components/TranslatableMessage.jsx";
import GrammarCorrectionComposer from "../components/GrammarCorrectionComposer.jsx";

import {
  Channel,
  Chat,
  MessageComposer,
  VirtualizedMessageList,
  MessageReactions,
  Thread,
  TypingIndicatorHeader,
  Window,
  WithComponents,
  useChannelActionContext,
  useMessageComposerContext,
  useMessageComposerController,
} from "stream-chat-react";

import {
  ArrowLeft,
  Search,
  X,
  LoaderCircle,
  Smile,
  Sparkles,
} from "lucide-react";
import toast from "react-hot-toast";

import ChatLoader from "../components/ChatLoader.jsx";
import ChatSurface from "../components/ChatSurface.jsx";
import CallButton from "../components/CallButton.jsx";

// Individual clickable search result
const SearchResultItem = ({ result, onSelect }) => {
  const message = result.message || result;

  return (
    <button
      type="button"
      onClick={() => onSelect(message.id)}
      className="w-full rounded-xl border border-base-300 bg-base-100 p-3 text-left text-base-content transition-colors hover:border-primary/50 hover:bg-base-200 focus:outline-none focus:ring-2 focus:ring-primary"
    >
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="truncate text-sm font-semibold text-base-content">
          {message.user?.name || "Unknown user"}
        </span>

        {message.created_at && (
          <span className="shrink-0 text-xs text-base-content/60">
            {new Date(message.created_at).toLocaleDateString()}
          </span>
        )}
      </div>

      <p className="break-words text-sm text-base-content/80">
        {message.text || "No text content"}
      </p>

      <p className="mt-2 text-xs font-medium text-primary">
        Click to jump to message
      </p>
    </button>
  );
};

// Must be rendered inside the Stream Chat Channel context
const SearchResultNavigator = ({ result, onFinish }) => {
  const { jumpToMessage } = useChannelActionContext();

  const handleSelect = async (messageId) => {
    if (!messageId) {
      toast.error("This message cannot be opened.");
      return;
    }

    try {
      await jumpToMessage(messageId);
      onFinish();
    } catch (error) {
      console.error("Could not navigate to message:", error);
      toast.error("Could not open that message. Please try again.");
    }
  };

  return <SearchResultItem result={result} onSelect={handleSelect} />;
};

const ChatConnectionError = ({ message, onRetry }) => (
  <div className="flex h-full items-center justify-center px-4">
    <div className="w-full max-w-md rounded-2xl border border-base-300 bg-base-100 p-6 text-center shadow-lg">
      <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-error/10 text-error">
        <X size={24} />
      </div>

      <Link to="/chat" className="link mb-3 inline-block min-[840px]:hidden">
        Back to chats
      </Link>
      <h2 className="text-lg font-bold text-base-content">
        Unable to connect to chat
      </h2>

      <p className="mt-2 text-sm text-base-content/70">{message}</p>

      <button type="button" className="btn btn-primary mt-5" onClick={onRetry}>
        Try again
      </button>
    </div>
  </div>
);

const quickEmoji =
  "😀 😅 😂 🥹 😊 😍 😎 🤔 😢 🙏 👍 👋 👏 🤝 💪 ❤️ 💜 🔥 🎉 ✨ ✅ 💯 🚀 🌎".split(
    " ",
  );

function EmojiPicker() {
  const [open, setOpen] = useState(false);
  const { textareaRef } = useMessageComposerContext();
  const { textComposer } = useMessageComposerController();
  return (
    <div
      className="relative"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") textareaRef.current?.focus();
      }}
    >
      <button
        type="button"
        className="btn btn-circle btn-ghost btn-sm"
        aria-label="Insert emoji"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Smile size={20} />
      </button>
      {open && (
        <div className="absolute bottom-full right-0 z-10 mb-4 grid w-max grid-cols-6 rounded-2xl border border-base-300 bg-base-100 p-2 shadow-xl">
          {quickEmoji.map((emoji) => (
            <button
              key={emoji}
              type="button"
              className="btn btn-ghost btn-sm size-9 p-0 text-xl"
              onClick={() => {
                textComposer.insertText({ text: emoji });
                textareaRef.current?.focus();
                setOpen(false);
              }}
            >
              {emoji}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const chatComponents = {
  EmojiPicker,
  MessageUI: TranslatableMessage,
  VirtualMessage: TranslatableMessage,
  MessageActions: ChatMessageActions,
  MessageReactions: (props) => (
    <MessageReactions {...props} visualStyle="segmented" />
  ),
};

function ConversationChannel({ channel, children, ...actions }) {
  return (
    <Channel channel={channel}>
      <ConversationActions {...actions}>{children}</ConversationActions>
    </Channel>
  );
}

export default function ChatPage({
  targetUserId,
  room,
  photo,
  session,
  wallpaperControl,
  onHistoryChange,
  onDeleted,
}) {
  const navigate = useNavigate();
  const searchVersion = useRef(0);

  const { client: chatClient } = session;
  const theme = useThemeStore((state) => state.theme);
  const [historyVersion, setHistoryVersion] = useState(0);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [peerOnline, setPeerOnline] = useState(null);
  const [unreadAtOpen, setUnreadAtOpen] = useState(null);
  const [watched, setWatched] = useState(null);

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [hasSearched, setHasSearched] = useState(false);

  const { authUser } = useAuthUser();

  const userId = authUser._id;
  const roomId = room.isSuccess && !room.isFetching ? room.data : null;
  const current =
    watched?.client === chatClient && watched?.id === roomId ? watched : null;
  const channel = current?.channel;
  useEffect(() => {
    if (!chatClient || !roomId) return;
    let cancelled = false;
    let presence;
    let timer;
    async function openChannel(failures = 0) {
      if (cancelled) return;
      try {
        const currChannel = chatClient.channel("messaging", roomId);
        await currChannel.watch({ presence: true });
        if (cancelled) return;
        const initialRead = currChannel.state.read[userId];
        setUnreadAtOpen(
          initialRead?.unread_messages > 0
            ? {
                since: initialRead.last_read,
                until: new Date(),
                count: initialRead.unread_messages,
              }
            : null,
        );
        setPeerOnline(
          currChannel.state.members[targetUserId]?.user?.online ?? null,
        );
        presence = chatClient.on("user.presence.changed", (event) => {
          if (!cancelled && event.user?.id === targetUserId)
            setPeerOnline(event.user.online ?? null);
        });
        setWatched({ client: chatClient, id: roomId, channel: currChannel });
      } catch (error) {
        if (cancelled) return;
        if (retryChatRequest(failures, error)) {
          timer = setTimeout(() => openChannel(failures + 1), 400);
          return;
        }
        setWatched({
          client: chatClient,
          id: roomId,
          error:
            error.status === 403
              ? "The messaging service denied access to this conversation."
              : "Couldn’t load messages. Check your connection and try again.",
        });
      }
    }
    queueMicrotask(() => openChannel());
    return () => {
      cancelled = true;
      clearTimeout(timer);
      presence?.unsubscribe();
    };
  }, [chatClient, userId, targetUserId, roomId]);

  const [sendingCallLink, setSendingCallLink] = useState(false);

  const handleVideoCall = async () => {
    if (!channel || sendingCallLink) return;

    setSendingCallLink(true);

    try {
      const callUrl = `${window.location.origin}/call/${channel.id}`;

      await channel.sendMessage({
        text: `I've started a video call. Join me here: ${callUrl}`,
      });

      navigate("/call/" + channel.id);
    } catch (error) {
      console.error("Failed to send video call link:", error);
      toast.error("Couldn't send the video call link. Please try again.");
    } finally {
      setSendingCallLink(false);
    }
  };

  const handleSearch = async (event) => {
    event?.preventDefault();

    const version = ++searchVersion.current;
    const query = searchTerm.trim();

    if (!query || !chatClient || !channel) {
      setSearchResults([]);
      setSearchError("");
      setHasSearched(false);
      return;
    }

    setSearching(true);
    setSearchError("");
    setSearchResults([]);
    setHasSearched(false);

    try {
      const response = await chatClient.search({ cid: channel.cid }, query, {
        limit: 10,
      });

      if (version !== searchVersion.current) return;
      setSearchResults(
        (response.results || []).filter((row) => {
          const message = row.message || row;
          return (
            !message.deleted_for_me &&
            !message.deleted_at &&
            message.type !== "deleted"
          );
        }),
      );
      setHasSearched(true);
    } catch (error) {
      if (version !== searchVersion.current) return;
      console.error("Message search failed:", error);

      setSearchError(
        "We couldn't search your messages. Please check your connection and try again.",
      );
    } finally {
      if (version === searchVersion.current) setSearching(false);
    }
  };

  const clearSearch = () => {
    searchVersion.current++;
    setSearchTerm("");
    setSearchResults([]);
    setSearchError("");
    setSearching(false);
    setHasSearched(false);
    setSearchOpen(false);
  };

  if (session.failed || room.isError || current?.error)
    return (
      <ChatConnectionError
        message={
          session.message ||
          room.error?.response?.data?.message ||
          current?.error ||
          "Couldn’t prepare this conversation. Please try again."
        }
        onRetry={() => {
          setWatched(null);
          if (session.failed || current?.error) session.retry();
          void room.refetch();
        }}
      />
    );
  if (!channel) return <ChatLoader />;

  const otherMember = channel.state.members[targetUserId]?.user;
  const otherUserName = otherMember?.name || "Chat Partner";
  const dark = [
    "night",
    "dark",
    "synthwave",
    "halloween",
    "forest",
    "black",
    "luxury",
    "dracula",
    "business",
    "coffee",
    "dim",
    "sunset",
  ].includes(theme);

  return (
    <Chat
      client={chatClient}
      theme={dark ? "str-chat__theme-dark" : "str-chat__theme-light"}
    >
      <WithComponents overrides={chatComponents}>
        <ConversationChannel
          channel={channel}
          key={historyVersion}
          name={otherUserName}
          image={otherMember?.image}
          userId={userId}
          onStart={clearSearch}
          onDeleted={onDeleted}
          onClear={(id, hidden) => {
            onHistoryChange(id, hidden);
            if (hidden) navigate("/chat", { replace: true });
            else {
              setUnreadAtOpen(null);
              setHistoryVersion((version) => version + 1);
            }
          }}
        >
          <Window>
            <div className="chat-header">
              <Link
                to="/chat"
                className="btn btn-circle btn-ghost btn-sm min-[840px]:hidden"
                aria-label="Back to chats"
              >
                <ArrowLeft size={20} />
              </Link>
              <ContactButton image={otherMember?.image} name={otherUserName} />
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-base font-semibold">
                  {otherUserName}
                </h2>
                <div className="mt-0.5 truncate text-xs opacity-75">
                  <TypingIndicatorHeader />
                  <span className="chat-presence">
                    <span
                      className={`size-2 rounded-full ${peerOnline ? "bg-success" : "bg-base-content/40"}`}
                    />
                    {peerOnline === null
                      ? "Status unavailable"
                      : peerOnline
                        ? "Online"
                        : "Offline"}
                  </span>
                </div>
              </div>
              <CallButton
                handleVideoCall={handleVideoCall}
                isLoading={sendingCallLink}
              />
              <button
                className="btn btn-ghost btn-circle btn-sm size-10"
                aria-label="Search messages"
                title="Search messages"
                aria-expanded={searchOpen}
                onClick={() =>
                  searchOpen ? clearSearch() : setSearchOpen(true)
                }
              >
                <Search size={20} />
              </button>
              {wallpaperControl}
              {/* Message search panel */}
              {searchOpen && (
                <div className="absolute z-30 left-2 right-2 top-full mt-2 rounded-xl border border-base-300 bg-base-100 p-3 text-base-content shadow-xl sm:left-auto sm:right-4 sm:w-96 sm:max-w-[95%]">
                  <form
                    onSubmit={handleSearch}
                    className="flex items-center gap-2"
                  >
                    <Search
                      size={18}
                      className="shrink-0 text-base-content/60"
                    />

                    <input
                      type="search"
                      autoFocus
                      onKeyDown={(event) => {
                        if (event.key === "Escape") clearSearch();
                      }}
                      value={searchTerm}
                      onChange={(event) => setSearchTerm(event.target.value)}
                      placeholder="Search messages..."
                      aria-label="Search messages"
                      className="input input-bordered input-sm min-w-0 flex-1 border-base-300 bg-base-200 text-base-content placeholder:text-base-content/50 focus:border-primary focus:outline-none"
                    />

                    <button
                      type="submit"
                      className="btn btn-primary btn-sm"
                      disabled={searching || !searchTerm.trim()}
                    >
                      Search
                    </button>

                    <button
                      type="button"
                      className="btn btn-ghost btn-circle btn-sm text-base-content"
                      aria-label="Close search"
                      onClick={clearSearch}
                    >
                      <X size={17} />
                    </button>
                  </form>

                  <div className="mt-3 max-h-[min(18rem,46dvh)] space-y-2 overflow-y-auto">
                    {searching && (
                      <div
                        role="status"
                        className="flex flex-col items-center justify-center gap-2 py-6 text-sm text-base-content/70"
                      >
                        <LoaderCircle
                          size={24}
                          className="animate-spin text-primary"
                        />
                        Searching your messages...
                      </div>
                    )}

                    {!searching && searchError && (
                      <div
                        role="alert"
                        className="flex flex-col items-center gap-2 rounded-xl bg-error/10 px-3 py-5 text-center"
                      >
                        <X size={24} className="text-error" />
                        <p className="text-sm font-semibold text-base-content">
                          Search failed
                        </p>
                        <p className="text-sm text-base-content/70">
                          {searchError}
                        </p>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm mt-1"
                          onClick={handleSearch}
                        >
                          Try again
                        </button>
                      </div>
                    )}

                    {!searching &&
                      !searchError &&
                      !hasSearched &&
                      !searchTerm.trim() && (
                        <div className="flex flex-col items-center justify-center gap-2 py-6 text-center">
                          <Search size={28} className="text-base-content/40" />
                          <p className="text-sm font-semibold text-base-content">
                            Search your conversation
                          </p>
                          <p className="text-xs text-base-content/60">
                            Enter a keyword to find a message.
                          </p>
                        </div>
                      )}

                    {!searching &&
                      !searchError &&
                      !hasSearched &&
                      searchTerm.trim() && (
                        <p className="py-4 text-center text-sm text-base-content/70">
                          Press Search or Enter to find matching messages.
                        </p>
                      )}

                    {!searching &&
                      !searchError &&
                      hasSearched &&
                      searchResults.length === 0 && (
                        <div className="flex flex-col items-center justify-center gap-2 py-6 text-center">
                          <Search size={28} className="text-base-content/40" />
                          <p className="text-sm font-semibold text-base-content">
                            No messages found
                          </p>
                          <p className="text-xs text-base-content/60">
                            Try a different keyword or check your spelling.
                          </p>
                        </div>
                      )}

                    {!searching &&
                      !searchError &&
                      searchResults.map((result, index) => {
                        const message = result.message || result;

                        return (
                          <SearchResultNavigator
                            key={message.id || index}
                            result={result}
                            onFinish={clearSearch}
                          />
                        );
                      })}

                    {!searching && !searchError && searchResults.length > 0 && (
                      <p className="pt-1 text-xs text-base-content/60">
                        Showing up to 10 matching messages.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            <ChatSurface photo={photo}>
              <VirtualizedMessageList
                disableDateSeparator={false}
                reviewProcessedMessage={({ changes, messages, index }) =>
                  messages[index].deleted_for_me ? [] : changes
                }
                returnAllReadData
                additionalVirtuosoProps={{ alignToBottom: true }}
              />
            </ChatSurface>
            <div className="chat-assist" id="chat-assist">
              {toolsOpen && <GrammarCorrectionComposer />}
              <WritingTools open={toolsOpen} unreadAtOpen={unreadAtOpen} />
            </div>
            <div className="chat-input">
              <button
                className="btn btn-ghost btn-circle size-10 min-h-10"
                title="Grammar and writing tools"
                aria-label="Grammar and writing tools"
                aria-expanded={toolsOpen}
                aria-controls="chat-assist"
                onClick={() => setToolsOpen(!toolsOpen)}
              >
                {toolsOpen ? <X size={20} /> : <Sparkles size={20} />}
              </button>
              <MessageComposer
                preventClearingOnUnmount
                audioRecordingEnabled={
                  typeof window.MediaRecorder === "function" &&
                  !!navigator.mediaDevices?.getUserMedia
                }
                asyncMessagesMultiSendEnabled
              />
            </div>
          </Window>
          <Thread />
        </ConversationChannel>
      </WithComponents>
    </Chat>
  );
}
