import { useContext, useEffect, useRef, useState } from "react";
import { CheckSquare, Copy, Eraser, Expand, Trash2, X } from "lucide-react";
import {
  useChannelActionContext,
  useChannelStateContext,
} from "stream-chat-react";
import toast from "react-hot-toast";
import { MessageSelection } from "../lib/messageSelection.js";
import ProfileAvatar from "./ProfileAvatar.jsx";

export function ContactButton({ image, name }) {
  const { openContact } = useContext(MessageSelection);
  return (
    <button
      className="inline-flex shrink-0 items-center justify-center rounded-full hover:ring-2 hover:ring-primary focus-visible:ring-2"
      aria-label={"Contact info for " + name}
      onClick={openContact}
    >
      <ProfileAvatar
        src={image}
        name={name}
        className="size-8 min-[840px]:size-10"
      />
    </button>
  );
}

function ActionDialog({ children, close, busy, full }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="conversation-action-title"
      className={
        full
          ? "m-auto h-dvh max-h-none w-screen max-w-none bg-black text-white"
          : "m-auto w-[min(24rem,92vw)] rounded-3xl bg-base-100 p-6 text-base-content shadow-xl backdrop:bg-black/60"
      }
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) close();
      }}
      onClick={(event) => {
        if (!busy && event.target === event.currentTarget) close();
      }}
    >
      <div className="flex flex-col gap-3">
        <button
          className="btn btn-circle btn-ghost btn-sm absolute right-3 top-3 z-10"
          aria-label="Close"
          disabled={busy}
          onClick={close}
        >
          <X size={19} />
        </button>
        {children}
      </div>
    </dialog>
  );
}

export default function ConversationActions({
  children,
  name,
  image,
  userId,
  onStart,
  onClear,
  onDeleted,
}) {
  const { channel, channelCapabilities } = useChannelStateContext();
  const { deleteMessage, updateMessage, removeMessage } =
    useChannelActionContext();
  const [selected, setSelected] = useState(null);
  const [panel, setPanel] = useState(null);
  const [single, setSingle] = useState(null);
  const [busy, setBusy] = useState(false);
  const [retryScope, setRetryScope] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!selected || panel) return;
    const cancel = (event) => {
      if (event.key === "Escape" && !document.querySelector("dialog[open]"))
        setSelected(null);
    };
    document.addEventListener("keydown", cancel);
    return () => document.removeEventListener("keydown", cancel);
  }, [selected, panel]);

  async function copySelected() {
    const text = [...selected]
      .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
      .map((message) => message.text)
      .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Copied to clipboard");
    } catch {
      toast.error("Couldn’t copy messages. Check clipboard permission.");
    }
  }
  const targets = single ? [single] : selected || [];
  const canDeleteAll =
    (channelCapabilities["delete-own-message"] ||
      channelCapabilities["delete-any-message"]) &&
    targets.every((message) => message.user?.id === userId);

  function close() {
    setPanel(null);
    setSingle(null);
    setRetryScope(null);
    setError("");
  }

  function start(message) {
    onStart();
    close();
    setSelected(message ? [message] : []);
  }

  function toggle(message) {
    setSelected((rows) =>
      rows.some((row) => row.id === message.id)
        ? rows.filter((row) => row.id !== message.id)
        : [...rows, message],
    );
  }

  async function deleteSelected(forMe) {
    if (busy || !targets.length || (!forMe && !canDeleteAll)) return;
    setBusy(true);
    setError("");
    const failed = [];
    // Stream deletes one message per request. Keep retries limited to failures.
    for (const message of targets) {
      try {
        const deleted = await deleteMessage(message, { deleteForMe: forMe });
        if (forMe) removeMessage(message);
        else updateMessage(deleted);
        onDeleted(channel.id, message.id, forMe);
      } catch {
        failed.push(message);
      }
    }
    setBusy(false);
    if (failed.length) {
      if (!single) setSelected(failed);
      setRetryScope(forMe ? "me" : "everyone");
      setError(
        `${targets.length - failed.length} of ${targets.length} deleted. Retry the remaining messages or cancel.`,
      );
      return;
    }
    close();
    setSelected(null);
    toast.success(forMe ? "Deleted for you" : "Deleted for everyone");
  }

  async function clearHistory() {
    const deleting = panel === "deleteChat";
    setBusy(true);
    setError("");
    try {
      // Hide with clear_history affects only the signed-in member.
      await channel.hide(null, true);
    } catch {
      setError("Couldn't clear this chat. Please try again.");
      setBusy(false);
      return;
    }
    channel.state.clearMessages();
    if (!deleting) {
      try {
        await channel.show();
      } catch {
        toast.error("History cleared. Reopen the conversation from New chat.");
        onClear(channel.id, true);
        return;
      }
    }
    onClear(channel.id, deleting);
    toast.success(deleting ? "Chat deleted for you" : "Chat cleared for you");
  }

  const deletingChat = panel === "deleteChat";
  return (
    <MessageSelection.Provider
      value={{
        selected,
        toggle,
        start,
        openContact: () => {
          onStart();
          setPanel("contact");
        },
        askDelete: (message) => {
          onStart();
          setSingle(message);
          setPanel("messages");
        },
      }}
    >
      {children}
      {selected && (
        <div
          className="chat-selection-bar"
          role="group"
          aria-label="Selected messages"
        >
          <button
            className="btn btn-circle btn-ghost btn-sm"
            aria-label="Cancel selection"
            onClick={() => setSelected(null)}
          >
            <X size={20} />
          </button>
          <strong className="flex-1" aria-live="polite">
            {selected.length} selected
          </strong>
          <button
            className="btn btn-circle btn-ghost"
            aria-label="Copy text"
            title="Copy text"
            disabled={
              !selected.length || !selected.every((m) => m.text?.trim())
            }
            onClick={copySelected}
          >
            <Copy size={19} />
          </button>
          <button
            className="btn btn-circle btn-ghost hover:text-error"
            aria-label="Delete"
            title="Delete"
            disabled={!selected.length}
            onClick={() => setPanel("messages")}
          >
            <Trash2 size={20} />
          </button>
        </div>
      )}
      {panel && (
        <ActionDialog
          busy={busy}
          full={panel === "photo"}
          close={panel === "photo" ? () => setPanel("contact") : close}
        >
          {panel === "contact" && (
            <>
              <button
                className="relative mx-auto mt-2 rounded-full"
                aria-label="View profile photo full screen"
                disabled={!image}
                onClick={() => setPanel("photo")}
              >
                <ProfileAvatar
                  src={image}
                  name={name}
                  className="size-28 text-3xl"
                />
                {image && (
                  <Expand
                    size={30}
                    className="absolute bottom-0 right-0 rounded-full bg-base-200 p-1.5"
                  />
                )}
              </button>
              <h2
                id="conversation-action-title"
                className="mb-2 break-words text-center text-xl font-semibold"
              >
                {name}
              </h2>
              <button
                className="btn btn-ghost justify-start"
                onClick={() => start()}
              >
                <CheckSquare size={19} /> Select messages
              </button>
              <button
                className="btn btn-ghost justify-start"
                onClick={() => setPanel("clear")}
              >
                <Eraser size={19} /> Clear chat
              </button>
              <button
                className="btn btn-ghost justify-start text-error"
                onClick={() => setPanel("deleteChat")}
              >
                <Trash2 size={19} /> Delete chat
              </button>
            </>
          )}
          {panel === "photo" && (
            <>
              <h2 className="sr-only" id="conversation-action-title">
                {name}
              </h2>
              <img
                src={image}
                alt={name}
                className="h-dvh w-full object-contain"
              />
            </>
          )}
          {panel === "messages" && (
            <>
              <h2
                id="conversation-action-title"
                className="pr-6 text-lg font-semibold"
              >
                {targets.length === 1
                  ? "Delete message?"
                  : `Delete ${targets.length} messages?`}
              </h2>
              <p className="text-sm opacity-80">
                {canDeleteAll && retryScope !== "me"
                  ? "Deleting for everyone replaces the text and attachments with a deleted message notice in both chats."
                  : "You can only delete these messages from your own chat."}
              </p>
              <button
                disabled={busy || retryScope === "everyone"}
                className="btn btn-outline"
                onClick={() => deleteSelected(true)}
              >
                Delete for me
              </button>
              {canDeleteAll && retryScope !== "me" && (
                <button
                  disabled={busy}
                  className="btn btn-error"
                  onClick={() => deleteSelected(false)}
                >
                  Delete for everyone
                </button>
              )}
            </>
          )}
          {(deletingChat || panel === "clear") && (
            <>
              <h2
                id="conversation-action-title"
                className="pr-6 text-lg font-semibold"
              >
                {deletingChat ? "Delete chat?" : "Clear chat?"}
              </h2>
              <p className="text-sm">
                This permanently clears your history with {name}. They keep
                their copy of the chat.
                {deletingChat &&
                  " The chat will leave your list until a new message arrives. You can still find this friend in New chat."}
              </p>
              <button
                disabled={busy}
                className="btn btn-error"
                onClick={clearHistory}
              >
                {deletingChat ? "Delete chat" : "Clear chat"}
              </button>
            </>
          )}
          {error && (
            <p className="text-sm text-error" role="alert">
              {error}
            </p>
          )}
          {panel !== "contact" && panel !== "photo" && (
            <button className="btn btn-ghost" disabled={busy} onClick={close}>
              {busy ? "Working…" : "Cancel"}
            </button>
          )}
        </ActionDialog>
      )}
    </MessageSelection.Provider>
  );
}
