import { createContext, useContext, useState } from "react";
import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Bookmark,
  CheckSquare,
  Trash2,
  Forward,
  Languages,
  ListPlus,
  X,
} from "lucide-react";
import {
  ContextMenuButton,
  defaultMessageActionSet,
  MessageActions,
  MessageEditedIndicator,
  MessageStatus,
  MessageTimestamp,
  MessageUI,
  renderText,
  useContextMenuContext,
  useMessageContext,
} from "stream-chat-react";
import useAuthUser from "../hooks/useAuthUser.js";
import { getUserFriends, translateMessage } from "../lib/api.js";
import { useSaveEntry } from "../lib/workspace.js";
import { privacyHint } from "../lib/privacyHints.js";
import VoiceTools from "./VoiceTools.jsx";
import { MessageSelection, selectable } from "../lib/messageSelection.js";

const TextTools = createContext(null);

function renderBubbleText(...args) {
  return (
    <>
      {renderText(...args)}
      <span className="chat-time">
        <MessageEditedIndicator />
        <MessageTimestamp />
        <MessageStatus />
      </span>
    </>
  );
}

function TextActions() {
  const tools = useContext(TextTools);
  const { closeMenu } = useContextMenuContext();
  const { message } = useMessageContext();
  const save = useSaveEntry();
  if (!tools || !message.text?.trim()) return null;
  const saveAs = (kind) =>
    save.mutate({ kind, text: message.text, reference: message.id });
  return [
    [
      Languages,
      (tools.show ? "Hide translation" : "Translate message") +
        " · " +
        tools.target,
      () => tools.setShow(!tools.show),
    ],
    [Forward, "Forward", () => tools.setForward(true)],
    [Bookmark, "Save message", () => saveAs("message")],
    [ListPlus, "Add to tasks", () => saveAs("task")],
  ].map(([Icon, label, action]) => (
    <ContextMenuButton
      key={label}
      Icon={Icon}
      onClick={() => {
        closeMenu();
        action();
      }}
    >
      {label}
    </ContextMenuButton>
  ));
}

function SelectionAction({ deleting = false }) {
  const { message } = useMessageContext();
  const { closeMenu } = useContextMenuContext();
  const selection = useContext(MessageSelection);
  if (!selection || !selectable(message)) return null;
  return (
    <ContextMenuButton
      Icon={deleting ? Trash2 : CheckSquare}
      variant={deleting ? "destructive" : undefined}
      onClick={() => {
        closeMenu();
        if (deleting) selection.askDelete(message);
        else selection.start(message);
      }}
    >
      {deleting ? "Delete message" : "Select messages"}
    </ContextMenuButton>
  );
}

const actions = [
  { type: "textTools", placement: "dropdown", Component: TextActions },
  { type: "selectMessages", placement: "dropdown", Component: SelectionAction },
  ...defaultMessageActionSet.map((action) =>
    action.type === "delete"
      ? {
          ...action,
          type: "deleteChoice",
          Component: () => <SelectionAction deleting />,
        }
      : action,
  ),
];

export function ChatMessageActions() {
  const { message } = useMessageContext();
  return (
    <MessageActions
      messageActionSet={selectable(message) ? actions : defaultMessageActionSet}
    />
  );
}

function ForwardTo({ text, close }) {
  const friends = useQuery({ queryKey: ["friends"], queryFn: getUserFriends });
  return (
    <div className="chat-extra">
      <div className="mb-1 flex items-center justify-between gap-4 font-semibold">
        Forward to
        <button aria-label="Cancel forwarding" onClick={close}>
          <X size={16} />
        </button>
      </div>
      <div className="flex max-h-32 flex-wrap gap-2 overflow-auto">
        {friends.isPending
          ? "Loading friends…"
          : friends.isError
            ? "Friends unavailable."
            : friends.data.map((friend) => (
                <Link
                  key={friend._id}
                  className="btn btn-sm"
                  to={"/chat/" + friend._id}
                  state={{ draft: text }}
                  onClick={close}
                >
                  {friend.fullName}
                </Link>
              ))}
      </div>
    </div>
  );
}

function Translation({ text, target, id, userId, close }) {
  const query = useQuery({
    queryKey: ["translation", userId, id, text, target],
    queryFn: ({ signal }) => translateMessage(text, target, signal),
    retry: false,
    staleTime: Infinity,
    gcTime: 120000,
  });
  return (
    <div className="chat-extra flex items-start gap-3" role="status">
      <Languages size={16} className="mt-0.5 shrink-0 text-primary" />
      {query.isLoading ? (
        "Translating…"
      ) : query.isError ? (
        <div>
          {query.error.response?.data?.message || "Translation unavailable."}{" "}
          <button className="link" onClick={() => query.refetch()}>
            Retry
          </button>
        </div>
      ) : (
        <p className="whitespace-pre-wrap">{query.data?.translatedText}</p>
      )}
      <button aria-label="Hide translation" onClick={close}>
        <X size={16} />
      </button>
    </div>
  );
}

function ChatMessage({ message, user, target, auto, ...props }) {
  const [show, setShow] = useState(auto);
  const [forward, setForward] = useState(false);
  const mine = message.user?.id === user._id;
  const hint =
    user.preferences?.privacyHints &&
    !message.deleted_at &&
    privacyHint(message.text);
  return (
    <div className="w-full" data-mine={mine}>
      <TextTools.Provider value={{ target, show, setShow, setForward }}>
        <MessageUI
          {...props}
          message={message}
          showAvatar={false}
          renderText={renderBubbleText}
        />
      </TextTools.Provider>
      {hint && <p className="chat-extra">{hint}</p>}
      {import.meta.env.VITE_ENABLE_VOICE_AI === "true" &&
        mine &&
        !message.deleted_at &&
        message.attachments?.some((a) => a.type === "voiceRecording") && (
          <VoiceTools message={message} target={target} />
        )}
      {!message.deleted_at && message.text?.trim() && (
        <>
          {forward && (
            <ForwardTo text={message.text} close={() => setForward(false)} />
          )}
          {show && (
            <Translation
              text={message.text}
              target={target}
              id={message.id}
              userId={user._id}
              close={() => setShow(false)}
            />
          )}
        </>
      )}
    </div>
  );
}

export default function TranslatableMessage(props) {
  const { message } = useMessageContext();
  const { authUser } = useAuthUser();
  const selection = useContext(MessageSelection);
  if (message.deleted_for_me) return null;
  const selecting = selection?.selected && selectable(message);
  const checked =
    selecting && selection.selected.some((item) => item.id === message.id);
  const target = authUser.preferences?.language || "hi";
  const auto =
    !!authUser.preferences?.autoTranslate && message.user?.id !== authUser._id;
  const bubble = (
    <ChatMessage
      {...props}
      key={JSON.stringify([message.id, message.text, target, auto])}
      message={message}
      user={authUser}
      target={target}
      auto={auto}
    />
  );
  if (!selecting) return bubble;
  return (
    <div
      className={`relative w-full rounded-xl py-1 pl-9 ${checked ? "bg-primary/20" : "hover:bg-primary/10"}`}
    >
      <div inert>{bubble}</div>
      <button
        className="absolute inset-0 z-10 flex w-full items-center pl-1"
        role="checkbox"
        aria-checked={checked}
        aria-label={
          "Select " +
          (message.text || message.attachments?.[0]?.title || "attachment")
        }
        onClick={() => selection.toggle(message)}
      >
        <span
            className={`grid size-5 place-items-center rounded border-2 ${checked ? "border-primary bg-primary text-primary-content" : "border-base-content/50 bg-base-100/90"}`}
        >
          {checked && <CheckSquare size={16} />}
        </span>
      </button>
    </div>
  );
}
