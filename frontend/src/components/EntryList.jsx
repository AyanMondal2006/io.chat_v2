import { useState } from "react";
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Link } from "react-router";
import { api, errorMessage } from "../lib/workspace.js";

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
  if (query.isPending) return <p role="status">Loading saved items…</p>;
  if (query.isError)
    return (
      <p role="alert">
        {errorMessage(query.error)}{" "}
        <button className="link" onClick={() => query.refetch()}>
          Retry
        </button>
      </p>
    );
  return (
    <div className="space-y-2">
      {!rows.length && <div className="panel text-sm">{empty}</div>}
      {rows.map((row) => (
        <article key={row._id} className="panel">
          <div className="flex justify-between gap-3 text-xs opacity-70">
            <span className="capitalize">{row.kind}</span>
            <time>{new Date(row.createdAt).toLocaleString()}</time>
          </div>
          <p
            className={`my-2 whitespace-pre-wrap break-words ${row.done ? "line-through" : ""}`}
          >
            {row.text}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {row.url && (
              <a
                className="link"
                rel="noreferrer"
                target="_blank"
                href={row.url}
              >
                Open link
              </a>
            )}
            {row.kind === "call" &&
              /^[a-f\d]{24}-[a-f\d]{24}$/i.test(
                row.reference?.split(":")[0],
              ) && (
                <Link
                  className="link"
                  to={"/call/" + row.reference.split(":")[0]}
                >
                  Rejoin
                </Link>
              )}
            {row.dueAt && (
              <time className="text-sm">
                Due {new Date(row.dueAt).toLocaleString()}
              </time>
            )}
            {row.kind === "task" && (
              <button
                className="btn btn-xs"
                disabled={mutation.isPending}
                onClick={() => mutation.mutate({ row })}
              >
                {row.done ? "Reopen" : "Mark done"}
              </button>
            )}
            {confirm === row._id ? (
              <>
                <button
                  className="btn btn-error btn-xs"
                  disabled={mutation.isPending}
                  onClick={() => mutation.mutate({ row, remove: true })}
                >
                  Confirm removal
                </button>
                <button
                  className="btn btn-ghost btn-xs"
                  onClick={() => setConfirm(null)}
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                className="btn btn-ghost btn-xs"
                onClick={() => setConfirm(row._id)}
              >
                Remove
              </button>
            )}
          </div>
        </article>
      ))}
      {query.hasNextPage && (
        <button
          className="btn"
          disabled={query.isFetchingNextPage}
          onClick={() => query.fetchNextPage()}
        >
          Load more
        </button>
      )}
    </div>
  );
}
