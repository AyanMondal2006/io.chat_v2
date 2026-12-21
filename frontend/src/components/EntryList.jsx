import { useState } from "react";
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Link } from "react-router";
import {
  BookOpen,
  CalendarClock,
  Check,
  CheckSquare,
  ExternalLink,
  Link2,
  MessageCircle,
  Newspaper,
  Phone,
  Sparkles,
  StickyNote,
  Trash2,
} from "lucide-react";
import { api, errorMessage } from "../lib/workspace.js";

const KIND_META = {
  note: { label: "Note", Icon: StickyNote, badge: "badge-ghost" },
  task: { label: "Task", Icon: CheckSquare, badge: "badge-primary badge-outline" },
  link: { label: "Link", Icon: Link2, badge: "badge-secondary badge-outline" },
  message: { label: "Message", Icon: MessageCircle, badge: "badge-info badge-outline" },
  article: { label: "Article", Icon: Newspaper, badge: "badge-accent badge-outline" },
  vocabulary: { label: "Vocabulary", Icon: BookOpen, badge: "badge-primary badge-outline" },
  grammar: { label: "Grammar", Icon: Sparkles, badge: "badge-warning badge-outline" },
  exercise: { label: "Exercise", Icon: Check, badge: "badge-success badge-outline" },
  call: { label: "Call", Icon: Phone, badge: "badge-outline" },
};

export default function EntryList({
  kind = "",
  search = "",
  empty = "Nothing saved yet.",
}) {
  const client = useQueryClient();
  const [confirm, setConfirm] = useState(null);
  const query = useInfiniteQuery({
    queryKey: ["entries", kind, search],
    initialPageParam: null,
    queryFn: ({ pageParam, signal }) =>
      api("get", "/workspace/entries", undefined, {
        signal,
        params: {
          kind: kind || undefined,
          q: search || undefined,
          before: pageParam || undefined,
        },
      }),
    getNextPageParam: (page) => page.next || undefined,
  });
  const mutation = useMutation({
    mutationFn: ({ row, remove }) =>
      api(
        remove ? "delete" : "patch",
        "/workspace/entries/" + row._id,
        remove ? undefined : { done: !row.done },
      ),
    onSuccess: () => {
      setConfirm(null);
      client.invalidateQueries({ queryKey: ["entries"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const rows = query.data?.pages.flatMap((p) => p.items) || [];
  if (query.isPending)
    return (
      <div className="space-y-2.5" role="status">
        {[1, 2, 3].map((n) => (
          <div key={n} className="skeleton h-24 rounded-2xl" />
        ))}
        <span className="sr-only">Loading saved items…</span>
      </div>
    );
  if (query.isError)
    return (
      <p role="alert" className="panel text-error">
        {errorMessage(query.error)}{" "}
        <button className="link" onClick={() => query.refetch()}>
          Retry
        </button>
      </p>
    );
  return (
    <div className="space-y-3">
      {!rows.length && (
        <div className="rounded-2xl border border-dashed border-base-300 bg-base-200/40 px-5 py-10 text-center text-sm text-base-content/70">
          {empty}
        </div>
      )}
      {rows.map((row) => {
        const meta = KIND_META[row.kind] || {
          label: row.kind,
          Icon: StickyNote,
          badge: "badge-ghost",
        };
        const Icon = meta.Icon;
        return (
          <article
            key={row._id}
            className="panel space-y-3 transition-colors hover:border-primary/30"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className={`badge gap-1.5 py-2.5 ${meta.badge}`}>
                <Icon size={12} />
                {meta.label}
              </span>
              <time className="text-base-content/60">
                {new Date(row.createdAt).toLocaleString()}
              </time>
            </div>
            <p
              className={`whitespace-pre-wrap break-words text-sm leading-relaxed sm:text-base ${
                row.done ? "line-through opacity-55" : ""
              }`}
            >
              {row.text}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {row.url && (
                <a
                  className="btn btn-outline btn-xs gap-1 rounded-lg"
                  rel="noreferrer"
                  target="_blank"
                  href={row.url}
                >
                  Open link
                  <ExternalLink size={12} />
                </a>
              )}
              {row.kind === "call" &&
                /^[a-f\d]{24}-[a-f\d]{24}$/i.test(
                  row.reference?.split(":")[0],
                ) && (
                  <Link
                    className="btn btn-primary btn-xs gap-1 rounded-lg"
                    to={"/call/" + row.reference.split(":")[0]}
                  >
                    <Phone size={12} />
                    Rejoin
                  </Link>
                )}
              {row.dueAt && (
                <time className="inline-flex items-center gap-1 rounded-lg bg-warning/15 px-2.5 py-1 text-xs font-medium text-warning-content dark:text-warning">
                  <CalendarClock size={13} />
                  Due {new Date(row.dueAt).toLocaleString()}
                </time>
              )}
              {row.kind === "task" && (
                <button
                  className={`btn btn-xs rounded-lg ${
                    row.done ? "btn-ghost" : "btn-primary btn-outline"
                  }`}
                  disabled={mutation.isPending}
                  onClick={() => mutation.mutate({ row })}
                >
                  <Check size={12} />
                  {row.done ? "Reopen" : "Mark done"}
                </button>
              )}
              {confirm === row._id ? (
                <div className="ml-auto flex items-center gap-1.5">
                  <button
                    className="btn btn-error btn-xs rounded-lg"
                    disabled={mutation.isPending}
                    onClick={() => mutation.mutate({ row, remove: true })}
                  >
                    Confirm removal
                  </button>
                  <button
                    className="btn btn-ghost btn-xs rounded-lg"
                    onClick={() => setConfirm(null)}
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  className="btn btn-ghost btn-xs ml-auto text-base-content/60 hover:text-error"
                  onClick={() => setConfirm(row._id)}
                >
                  <Trash2 size={13} />
                  Remove
                </button>
              )}
            </div>
          </article>
        );
      })}
      {query.hasNextPage && (
        <button
          className="btn btn-outline btn-sm rounded-xl"
          disabled={query.isFetchingNextPage}
          onClick={() => query.fetchNextPage()}
        >
          Load more
        </button>
      )}
    </div>
  );
}
