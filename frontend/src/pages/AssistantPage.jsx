import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  ArrowUp,
  BookOpen,
  History,
  MessageCircle,
  Pencil,
  Search,
  Sparkles,
  SquarePen,
  Trash2,
  WandSparkles,
  X,
} from "lucide-react";
import ThemeSelector from "../components/ThemeSelector.jsx";
import useAuthUser from "../hooks/useAuthUser.js";
import { api, errorMessage } from "../lib/workspace.js";
import "./assistant.css";

const tasks = {
  assistant: "Ask a question",
  practice: "Practice English",
  clarity: "Improve writing",
  summary: "Summarize text",
};

const starters = [
  [
    MessageCircle,
    "Start a conversation",
    "practice",
    "Let's practice a conversation about my day. Ask me one question at a time.",
  ],
  [
    BookOpen,
    "Learn new words",
    "assistant",
    "Teach me five useful English words with examples.",
  ],
  [WandSparkles, "Polish a draft", "clarity", ""],
];

const recentKey = (userId) => ["assistant-recents", userId];
const chatKey = (userId, id) => ["assistant-chat", userId, id];

function Recents({ userId, id, close, newChat }) {
  const [term, setTerm] = useState("");
  const [query, setQuery] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setQuery(term.trim()), 200);
    return () => clearTimeout(timer);
  }, [term]);
  const history = useInfiniteQuery({
    queryKey: [...recentKey(userId), query],
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) =>
      api("get", "/ai/chats", undefined, {
        params: { q: query, offset: pageParam },
        signal,
      }),
    getNextPageParam: (page) => page.next,
    retry: false,
  });
  const items = history.data?.pages.flatMap((page) => page.items) || [];
  return (
    <aside aria-label="Assistant history" className="assistant-history">
      <div className="flex items-center gap-2">
        <button
          className="btn btn-primary flex-1 justify-start gap-3 rounded-xl"
          onClick={() => {
            setTerm("");
            newChat();
          }}
        >
          <SquarePen size={18} /> New chat
        </button>
        <button
          className="btn btn-circle btn-ghost md:hidden"
          aria-label="Close history"
          onClick={close}
        >
          <X size={20} />
        </button>
      </div>
      <label className="flex items-center gap-2 rounded-xl bg-base-100 px-3 py-2.5 text-sm focus-within:ring-1 focus-within:ring-primary">
        <Search size={17} className="shrink-0 opacity-70" />
        <input
          type="search"
          placeholder="Search chats"
          aria-label="Search chat titles"
          maxLength={100}
          className="min-w-0 flex-1 bg-transparent outline-none"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
        />
      </label>
      <h2 className="mt-3 px-2 text-sm font-semibold opacity-70">Recents</h2>
      <div className="min-h-0 flex-1 space-y-1 overflow-y-auto">
        {history.isLoading && (
          <p className="p-2 text-sm" role="status">
            Loading chats…
          </p>
        )}
        {items.map((item) => (
          <Link
            key={item._id}
            className="assistant-recent"
            to={"/assistant/" + item._id}
            aria-current={item._id === id ? "page" : undefined}
            title={item.title}
            onClick={close}
          >
            <MessageCircle size={16} className="shrink-0 opacity-60" />
            <span className="truncate">{item.title}</span>
          </Link>
        ))}
        {history.isError ? (
          <p role="alert" className="p-2 text-sm">
            Couldn't load chats.{" "}
            <button className="link" onClick={() => history.refetch()}>
              Retry
            </button>
          </p>
        ) : history.isSuccess && !items.length ? (
          <p className="px-2 text-sm opacity-70">
            {query
              ? "No matching chats."
              : "Your saved chats will appear here."}
          </p>
        ) : (
          history.hasNextPage && (
            <button
              className="btn btn-ghost btn-sm"
              disabled={history.isFetching}
              onClick={() => history.fetchNextPage()}
            >
              Show more
            </button>
          )
        )}
      </div>
    </aside>
  );
}

function ChatOptions({ chat, userId, newChat, disabled }) {
  const dialog = useRef(null);
  const [deleting, setDeleting] = useState(false);
  const [title, setTitle] = useState("");
  const cache = useQueryClient();
  const change = useMutation({
    mutationFn: () =>
      api(
        deleting ? "delete" : "patch",
        "/ai/chats/" + chat._id,
        deleting ? undefined : { title },
      ),
    onSuccess: (updated) => {
      const key = chatKey(userId, chat._id);
      dialog.current?.close();
      if (deleting) {
        newChat();
        cache.removeQueries({ queryKey: key });
      } else {
        cache.setQueryData(key, (current) => ({ ...current, ...updated }));
      }
      cache.invalidateQueries({ queryKey: recentKey(userId) });
    },
  });

  function open(remove) {
    change.reset();
    setTitle(chat.title);
    setDeleting(remove);
    dialog.current.showModal();
  }

  return (
    <>
      <button
        className="btn btn-circle btn-ghost btn-sm size-9"
        aria-label="Rename chat"
        title="Rename chat"
        disabled={disabled}
        onClick={() => open(false)}
      >
        <Pencil size={17} />
      </button>
      <button
        className="btn btn-circle btn-ghost btn-sm size-9"
        aria-label="Delete chat"
        title="Delete chat"
        disabled={disabled}
        onClick={() => open(true)}
      >
        <Trash2 size={17} />
      </button>
      <dialog
        ref={dialog}
        className="modal"
        aria-labelledby="chat-action-title"
        onCancel={(e) => {
          if (change.isPending) e.preventDefault();
        }}
      >
        <form
          className="modal-box space-y-4 text-base font-normal"
          onSubmit={(e) => {
            e.preventDefault();
            change.mutate();
          }}
        >
          <h2 id="chat-action-title" className="text-lg font-semibold">
            {deleting ? "Delete this chat?" : "Rename chat"}
          </h2>
          {deleting ? (
            <p className="break-words">
              “{chat.title}” and all its messages will be permanently removed.
            </p>
          ) : (
            <input
              className="input input-bordered w-full"
              aria-label="Chat title"
              maxLength={100}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          )}
          {change.isError && (
            <p role="alert" className="text-error">
              {errorMessage(change.error)}
            </p>
          )}
          <div className="modal-action">
            <button
              type="button"
              className="btn"
              disabled={change.isPending}
              onClick={() => dialog.current.close()}
            >
              Cancel
            </button>
            <button
              className={deleting ? "btn btn-error" : "btn btn-primary"}
              disabled={change.isPending || (!deleting && !title.trim())}
            >
              {deleting ? "Delete" : "Save"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}

function Conversation({ userId, id, navigation, showHistory, newChat }) {
  const cache = useQueryClient();
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const [action, setAction] = useState("");
  const [includeHistory, setIncludeHistory] = useState(false);
  const [consent, setConsent] = useState(false);
  const input = useRef(null);
  const transcript = useRef(null);
  const current = useQuery({
    queryKey: chatKey(userId, id),
    queryFn: ({ signal }) =>
      api("get", "/ai/chats/" + id, undefined, { signal }),
    enabled: !!id,
    retry: false,
  });
  const chat = current.data;
  const turns = chat?.turns || [];
  const task = action || turns.at(-1)?.action || "assistant";
  const send = useMutation({
    mutationFn: (body) => api("post", "/ai/chats", body),
    onSuccess: (saved) => {
      if (cache.getQueryData(["authUser"])?.user?._id !== userId) return;
      cache.setQueryData(chatKey(userId, saved._id), saved);
      cache.invalidateQueries({ queryKey: recentKey(userId) });
    },
  });
  const pending = send.isPending;
  const canSend = !pending && !!text.trim() && consent && (!id || !!chat);
  const started = turns.length > 0 || pending;

  useEffect(() => {
    const list = transcript.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [turns.length, pending]);

  function submit(event) {
    event.preventDefault();
    if (!canSend) return;
    send.mutate(
      {
        chatId: id,
        turnCount: turns.length,
        text,
        action: task,
        consent,
        includeHistory,
      },
      {
        onSuccess: (saved) => {
          setText("");
          setConsent(false);
          if (!id) navigate("/assistant/" + saved._id, { replace: true });
        },
      },
    );
  }

  return (
    <section className="assistant-main" aria-label="AI Assistant">
      <header className="assistant-header">
        {navigation}
        <button
          className="btn btn-circle btn-ghost btn-sm size-9 md:hidden"
          aria-label="Show chat history"
          onClick={showHistory}
        >
          <History size={20} />
        </button>
        <h1 className="min-w-0 flex-1 truncate px-1 font-semibold">
          {chat?.title || "AI Assistant"}
        </h1>
        {chat && (
          <ChatOptions
            chat={chat}
            userId={userId}
            newChat={newChat}
            disabled={pending}
          />
        )}
        <button
          className="btn btn-circle btn-ghost btn-sm size-9 md:hidden"
          aria-label="New chat"
          onClick={newChat}
        >
          <SquarePen size={19} />
        </button>
        <div className="hidden md:block">
          <ThemeSelector />
        </div>
      </header>
      {id && !chat ? (
        <div className="m-auto p-6 text-center">
          {current.isError ? (
            <div role="alert" className="space-y-3">
              <p>{errorMessage(current.error)}</p>
              <button className="btn btn-sm" onClick={() => current.refetch()}>
                Retry
              </button>
            </div>
          ) : (
            <span
              className="loading loading-spinner text-primary"
              aria-label="Loading chat"
            />
          )}
        </div>
      ) : (
        <div
          className={
            started ? "assistant-body" : "assistant-body assistant-empty"
          }
        >
          {started ? (
            <div
              className="min-h-0 flex-1 overflow-y-auto"
              ref={transcript}
              role="log"
              aria-label="Conversation"
            >
              <div className="assistant-width space-y-8 py-6">
                {turns.map((turn) => (
                  <article key={turn._id} className="space-y-5">
                    <p className="assistant-question">{turn.question}</p>
                    <div className="assistant-answer">
                      <Sparkles
                        aria-label="AI Assistant"
                        size={20}
                        className="mt-1 shrink-0 text-primary"
                      />
                      <p>{turn.answer}</p>
                    </div>
                  </article>
                ))}
                {pending && (
                  <div className="space-y-5">
                    <p className="assistant-question">{send.variables.text}</p>
                    <span
                      role="status"
                      className="flex items-center gap-3 text-sm"
                    >
                      <Sparkles size={19} className="text-primary" /> Thinking…
                    </span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="mb-7 text-center">
              <Sparkles size={35} className="mx-auto mb-4 text-primary" />
              <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                What can I help with?
              </h2>
            </div>
          )}
          <form className="assistant-width shrink-0 pb-4" onSubmit={submit}>
            <div className="assistant-composer">
              <textarea
                ref={input}
                rows={1}
                className="assistant-input"
                value={pending ? "" : text}
                disabled={pending}
                maxLength={12000}
                onChange={(e) => {
                  setText(e.target.value);
                  if (send.isError) send.reset();
                }}
                onKeyDown={(e) => {
                  if (
                    e.key === "Enter" &&
                    !e.shiftKey &&
                    !e.nativeEvent.isComposing &&
                    canSend
                  )
                    submit(e);
                }}
                aria-label="Your question or text"
                placeholder={
                  task === "assistant"
                    ? "Ask anything…"
                    : task === "practice"
                      ? "Write in English…"
                      : "Paste your text…"
                }
              />
              <div className="flex items-center justify-between gap-2">
                <select
                  className="select select-sm rounded-full bg-base-100"
                  aria-label="Task"
                  value={task}
                  disabled={pending}
                  onChange={(e) => setAction(e.target.value)}
                >
                  {Object.entries(tasks).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="btn btn-circle btn-primary size-10 min-h-10"
                  title="Send message"
                  aria-label="Send message"
                  disabled={!canSend}
                >
                  {pending ? (
                    <span className="loading loading-spinner loading-sm" />
                  ) : (
                    <ArrowUp size={21} />
                  )}
                </button>
              </div>
            </div>
            <div className="assistant-consent">
              <label>
                <input
                  className="checkbox checkbox-primary checkbox-xs"
                  type="checkbox"
                  checked={consent}
                  disabled={pending}
                  onChange={(e) => setConsent(e.target.checked)}
                />
                Send to AI and save to my history
              </label>
              {turns.length > 0 && (
                <label>
                  <input
                    className="checkbox checkbox-primary checkbox-xs"
                    type="checkbox"
                    checked={includeHistory}
                    disabled={pending}
                    onChange={(e) => setIncludeHistory(e.target.checked)}
                  />
                  Include{" "}
                  {turns.length === 1
                    ? "the last exchange"
                    : "last " + Math.min(4, turns.length) + " exchanges"}
                </label>
              )}
            </div>
            {send.isError && (
              <p role="alert" className="mt-2 text-center text-sm text-error">
                {errorMessage(send.error)}{" "}
                {send.error.response?.status === 409 && (
                  <button
                    type="button"
                    className="link"
                    onClick={() => {
                      current.refetch();
                      send.reset();
                    }}
                  >
                    Reload chat
                  </button>
                )}
              </p>
            )}
          </form>
          {!started && (
            <div className="assistant-width flex flex-wrap justify-center gap-2 pt-2">
              {starters.map(([Icon, label, value, prompt]) => (
                <button
                  key={value}
                  className="assistant-starter"
                  onClick={() => {
                    setAction(value);
                    if (!text.trim()) setText(prompt);
                    input.current.focus();
                  }}
                >
                  <Icon size={16} className="text-primary" />
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export default function AssistantPage({ navigation }) {
  const { id } = useParams();
  const { authUser } = useAuthUser();
  const navigate = useNavigate();
  const [historyOpen, setHistoryOpen] = useState(false);
  const [draft, setDraft] = useState(0);
  function newChat() {
    setHistoryOpen(false);
    if (id) navigate("/assistant");
    else setDraft((n) => n + 1);
  }

  return (
    <div
      className="assistant-layout"
      data-history={historyOpen}
      onKeyDown={(e) => {
        if (e.key === "Escape") setHistoryOpen(false);
      }}
    >
      <Recents
        userId={authUser._id}
        id={id}
        close={() => setHistoryOpen(false)}
        newChat={newChat}
      />
      <Conversation
        key={id || draft}
        id={id}
        userId={authUser._id}
        navigation={navigation}
        showHistory={() => setHistoryOpen(true)}
        newChat={newChat}
      />
    </div>
  );
}
