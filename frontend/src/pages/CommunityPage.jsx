import { useState } from "react";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  Flag,
  Hash,
  Heart,
  Lock,
  Megaphone,
  MessageSquare,
  Plus,
  Search,
  Send,
  ShieldAlert,
  UserCheck,
  Users,
} from "lucide-react";
import Section from "../components/Section.jsx";
import { api, errorMessage } from "../lib/workspace.js";

function Posts({ group, channel, parent = null }) {
  const [text, setText] = useState("");
  const [thread, setThread] = useState(null);
  const [announcement, setAnnouncement] = useState(false);
  const [reportingId, setReportingId] = useState(null);
  const [reportReason, setReportReason] = useState("");
  const [confirmHideId, setConfirmHideId] = useState(null);
  const path = "/communities/" + group._id + "/posts";
  const client = useQueryClient();

  const query = useInfiniteQuery({
    queryKey: ["posts", group._id, channel, parent],
    initialPageParam: null,
    queryFn: ({ pageParam }) =>
      api("get", path, undefined, {
        params: { channel, parent, before: pageParam },
      }),
    getNextPageParam: (p) => p.next || undefined,
  });

  const change = useMutation({
    mutationFn: ({ method, url, body }) => api(method, url, body),
    onError: (e) => toast.error(errorMessage(e)),
    onSuccess: () => {
      setReportingId(null);
      setReportReason("");
      setConfirmHideId(null);
      client.invalidateQueries({ queryKey: ["posts", group._id] });
    },
  });

  return (
    <div className={parent ? "mt-3 space-y-3 border-l-2 border-primary/25 pl-4" : "space-y-4"}>
      <form
        className="panel grid gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          change.mutate(
            {
              method: "post",
              url: path,
              body: { text, channel, parent, announcement },
            },
            {
              onSuccess: () => {
                setText("");
                setAnnouncement(false);
              },
            },
          );
        }}
      >
        <textarea
          aria-label={parent ? "Comment" : "Discussion post"}
          placeholder={
            parent ? "Write a reply in this thread..." : `Post in #${channel}...`
          }
          className="textarea textarea-bordered rounded-xl"
          rows={parent ? 2 : 3}
          maxLength={3000}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          {group.owner && !parent ? (
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                className="checkbox checkbox-primary checkbox-xs"
                checked={announcement}
                onChange={(e) => setAnnouncement(e.target.checked)}
              />
              <Megaphone size={14} className="text-primary" />
              Mark as announcement
            </label>
          ) : (
            <span />
          )}
          <button
            disabled={!text.trim() || change.isPending}
            className="btn btn-primary btn-sm rounded-xl"
          >
            <Send size={14} />
            {parent ? "Comment" : "Post"}
          </button>
        </div>
      </form>

      {query.isPending ? (
        <div className="space-y-2" role="status">
          {[1, 2].map((n) => (
            <div key={n} className="skeleton h-24 rounded-2xl" />
          ))}
        </div>
      ) : query.isError ? (
        <p role="alert" className="panel text-error">
          {errorMessage(query.error)}
        </p>
      ) : (
        query.data.pages.every((p) => !p.items.length) && (
          <div className="rounded-2xl border border-dashed border-base-300 bg-base-200/40 p-6 text-center text-sm text-base-content/65">
            No {parent ? "comments" : "discussions"} yet. Start the conversation!
          </div>
        )
      )}

      {query.data?.pages
        .flatMap((p) => p.items)
        .map((post) => (
          <article className="panel space-y-3" key={post._id}>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                {post.announcement && (
                  <span className="badge badge-primary badge-sm gap-1">
                    <Megaphone size={11} />
                    Announcement
                  </span>
                )}
                <span className="font-semibold text-base-content">
                  {post.author || "Member"}
                </span>
              </div>
              <time className="text-base-content/60">
                {new Date(post.createdAt).toLocaleString()}
              </time>
            </div>
            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed sm:text-base">
              {post.text}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                className={`btn btn-xs rounded-lg ${
                  post.liked ? "btn-primary" : "btn-ghost border border-base-300"
                }`}
                aria-pressed={post.liked}
                disabled={change.isPending}
                onClick={() =>
                  change.mutate({
                    method: "patch",
                    url: path + "/" + post._id,
                    body: { action: post.liked ? "unlike" : "like" },
                  })
                }
              >
                <Heart
                  size={12}
                  fill={post.liked ? "currentColor" : "none"}
                />
                Like · {post.reactions}
              </button>
              {!parent && (
                <button
                  className="btn btn-ghost btn-xs rounded-lg border border-base-300"
                  onClick={() =>
                    setThread(thread === post._id ? null : post._id)
                  }
                >
                  <MessageSquare size={12} />
                  {thread === post._id ? "Hide comments" : "Comments"}
                </button>
              )}
              <button
                className="btn btn-ghost btn-xs rounded-lg text-base-content/65"
                onClick={() => {
                  setReportingId(reportingId === post._id ? null : post._id);
                  setReportReason("");
                }}
              >
                <Flag size={12} />
                Report
              </button>
              {group.owner &&
                (confirmHideId === post._id ? (
                  <div className="ml-auto flex items-center gap-1.5">
                    <button
                      className="btn btn-error btn-xs rounded-lg"
                      onClick={() =>
                        change.mutate({
                          method: "patch",
                          url: path + "/" + post._id,
                          body: { action: "hide" },
                        })
                      }
                    >
                      Confirm hide
                    </button>
                    <button
                      className="btn btn-ghost btn-xs rounded-lg"
                      onClick={() => setConfirmHideId(null)}
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    className="btn btn-ghost btn-xs ml-auto rounded-lg text-base-content/65 hover:text-error"
                    onClick={() => setConfirmHideId(post._id)}
                  >
                    Hide post
                  </button>
                ))}
            </div>

            {reportingId === post._id && (
              <form
                className="flex flex-wrap gap-2 rounded-xl bg-base-200/70 p-2.5"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!reportReason.trim()) return;
                  change.mutate({
                    method: "patch",
                    url: path + "/" + post._id,
                    body: { action: "report", reason: reportReason.trim() },
                  });
                }}
              >
                <input
                  className="input input-bordered input-xs min-w-0 flex-1 rounded-lg"
                  placeholder="Reason for reporting this post"
                  maxLength={300}
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                />
                <button
                  className="btn btn-warning btn-xs rounded-lg"
                  disabled={!reportReason.trim() || change.isPending}
                >
                  Submit report
                </button>
              </form>
            )}

            {!!post.reports?.length && (
              <p className="flex items-center gap-1.5 rounded-lg bg-warning/10 px-2.5 py-1.5 text-xs text-warning-content dark:text-warning">
                <ShieldAlert size={14} />
                Reports: {post.reports.join(" · ")}
              </p>
            )}

            {thread === post._id && (
              <Posts group={group} channel={channel} parent={post._id} />
            )}
          </article>
        ))}

      {query.hasNextPage && (
        <button
          className="btn btn-outline btn-sm rounded-xl"
          onClick={() => query.fetchNextPage()}
        >
          Load more
        </button>
      )}
    </div>
  );
}

function Group({ id, back }) {
  const query = useQuery({
    queryKey: ["community", id],
    queryFn: () => api("get", "/communities/" + id),
  });
  const [channel, setChannel] = useState("general");
  const [addingChannel, setAddingChannel] = useState(false);
  const [channelName, setChannelName] = useState("");
  const edit = useMutation({
    mutationFn: ({ action, body }) =>
      api("post", "/communities/" + id + "/" + action, body),
    onSuccess: () => {
      setAddingChannel(false);
      setChannelName("");
      query.refetch();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const group = query.data;

  return (
    <Section
      eyebrow="Community group"
      title={group?.name || "Community"}
      subtitle={group?.description || undefined}
      actions={
        <button className="btn btn-outline btn-sm rounded-xl" onClick={back}>
          <ArrowLeft size={15} />
          All communities
        </button>
      }
    >
      {query.isError ? (
        <p className="panel text-error">{errorMessage(query.error)}</p>
      ) : !group ? (
        <div className="skeleton h-32 rounded-2xl" />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-base-content/70">
            <div className="flex flex-wrap items-center gap-2">
              <span className="badge badge-outline gap-1">
                <Users size={12} />
                {group.memberCount} members
              </span>
              <span className="badge badge-ghost capitalize">
                {group.visibility}
              </span>
            </div>
            {group.visibility === "private" && (
              <span className="rounded-lg border border-base-300 bg-base-200/70 px-2.5 py-1 font-mono text-[11px]">
                Invite ID: {group._id}
              </span>
            )}
          </div>

          {!!group.requests?.length && (
            <div className="panel space-y-2 border-primary/30 bg-primary/5">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-primary">
                <UserCheck size={14} />
                Pending membership requests
              </p>
              <div className="flex flex-wrap gap-2">
                {group.requests.map((uid) => (
                  <button
                    className="btn btn-primary btn-xs rounded-lg"
                    key={uid}
                    onClick={() =>
                      edit.mutate({ action: "approve", body: { userId: uid } })
                    }
                  >
                    Approve {uid.slice(-6)}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {group.channels.map((c) => (
              <button
                key={c}
                className={`btn btn-sm rounded-full ${
                  channel === c
                    ? "btn-primary shadow-sm"
                    : "btn-ghost border border-base-300"
                }`}
                onClick={() => setChannel(c)}
              >
                <Hash size={14} />
                {c}
              </button>
            ))}
            {group.owner && !addingChannel && (
              <button
                className="btn btn-outline btn-sm rounded-full"
                onClick={() => setAddingChannel(true)}
              >
                <Plus size={14} />
                Add channel
              </button>
            )}
            {group.owner && addingChannel && (
              <form
                className="flex items-center gap-1.5"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!channelName.trim()) return;
                  edit.mutate({
                    action: "channels",
                    body: { name: channelName.trim() },
                  });
                }}
              >
                <input
                  className="input input-bordered input-sm w-36 rounded-full"
                  placeholder="Channel name"
                  maxLength={40}
                  value={channelName}
                  onChange={(e) => setChannelName(e.target.value)}
                />
                <button
                  className="btn btn-primary btn-sm rounded-full"
                  disabled={!channelName.trim() || edit.isPending}
                >
                  Add
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm rounded-full"
                  onClick={() => setAddingChannel(false)}
                >
                  Cancel
                </button>
              </form>
            )}
          </div>
          <Posts key={channel} group={group} channel={channel} />
        </>
      )}
    </Section>
  );
}

export default function CommunityPage() {
  const [id, setId] = useState(null);
  const [q, setQ] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState("public");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteId, setInviteId] = useState("");

  const list = useInfiniteQuery({
    queryKey: ["communities", q],
    initialPageParam: null,
    queryFn: ({ pageParam }) =>
      api("get", "/communities", undefined, {
        params: { q, before: pageParam },
      }),
    getNextPageParam: (p) => p.next || undefined,
  });

  const join = useMutation({
    mutationFn: (key) => api("post", "/communities/" + key + "/join"),
    onSuccess: (result, key) => {
      setInviteOpen(false);
      setInviteId("");
      if (result.joined) setId(key);
      else toast.success("Membership requested.");
      list.refetch();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const create = useMutation({
    mutationFn: () =>
      api("post", "/communities", { name, description, visibility }),
    onSuccess: (g) => {
      setId(g._id);
      setName("");
      setDescription("");
      list.refetch();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (id) return <Group id={id} back={() => setId(null)} />;

  return (
    <Section
      eyebrow="Shared language groups"
      title="Community"
      subtitle="Join topic-based language communities, post in #channels, and discuss together."
    >
      <form
        className="panel grid gap-3 sm:grid-cols-[1fr_1fr_auto_auto]"
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate();
        }}
      >
        <input
          className="input input-bordered rounded-xl"
          placeholder="Community name"
          aria-label="Community name"
          required
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <input
          className="input input-bordered rounded-xl"
          placeholder="Short description (optional)"
          aria-label="Community description"
          maxLength={500}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <select
          className="select select-bordered rounded-xl"
          aria-label="Visibility"
          value={visibility}
          onChange={(e) => setVisibility(e.target.value)}
        >
          <option value="public">Public</option>
          <option value="private">Private</option>
        </select>
        <button
          className="btn btn-primary rounded-xl"
          disabled={!name.trim() || create.isPending}
        >
          <Plus size={16} />
          Create community
        </button>
      </form>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-base-300 bg-base-200/50 p-3">
        <label className="input input-bordered flex min-w-0 flex-1 items-center gap-2 rounded-xl bg-base-100">
          <Search size={16} className="shrink-0 text-base-content/50" />
          <input
            className="min-w-0 grow bg-transparent outline-none"
            aria-label="Find communities"
            placeholder="Find communities"
            maxLength={80}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <button
          type="button"
          className="btn btn-outline rounded-xl"
          onClick={() => setInviteOpen((v) => !v)}
        >
          <Lock size={15} />
          Join by invitation
        </button>
      </div>

      {inviteOpen && (
        <form
          className="panel flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (inviteId.trim()) join.mutate(inviteId.trim());
          }}
        >
          <input
            className="input input-bordered input-sm min-w-0 flex-1 rounded-xl"
            placeholder="Paste private community invitation ID"
            value={inviteId}
            onChange={(e) => setInviteId(e.target.value)}
          />
          <button
            className="btn btn-primary btn-sm rounded-xl"
            disabled={!inviteId.trim() || join.isPending}
          >
            Request join
          </button>
        </form>
      )}

      {list.isPending ? (
        <div className="grid gap-3 sm:grid-cols-2" role="status">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="skeleton h-28 rounded-2xl" />
          ))}
        </div>
      ) : list.isError ? (
        <p role="alert" className="panel text-error">
          {errorMessage(list.error)}
        </p>
      ) : !list.data.pages[0].items.length ? (
        <div className="rounded-2xl border border-dashed border-base-300 bg-base-200/40 px-5 py-10 text-center text-sm text-base-content/70">
          No communities found. Create the first one above!
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {list.data.pages
            .flatMap((p) => p.items)
            .map((g) => (
              <article
                key={g._id}
                className="panel flex flex-col justify-between gap-4 transition hover:border-primary/40"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-lg font-bold tracking-tight">
                      {g.name}
                    </h2>
                    <span className="badge badge-outline badge-sm capitalize">
                      {g.visibility}
                    </span>
                  </div>
                  {g.description && (
                    <p className="mt-1.5 line-clamp-2 text-sm text-base-content/70">
                      {g.description}
                    </p>
                  )}
                </div>
                <div className="flex items-center justify-between gap-2 border-t border-base-300/70 pt-3">
                  <span className="flex items-center gap-1.5 text-xs text-base-content/65">
                    <Users size={14} />
                    {g.memberCount} members
                  </span>
                  <button
                    className={`btn btn-sm rounded-xl ${
                      g.joined ? "btn-primary" : "btn-outline"
                    }`}
                    onClick={() => (g.joined ? setId(g._id) : join.mutate(g._id))}
                  >
                    {g.joined ? "Open" : "Join"}
                  </button>
                </div>
              </article>
            ))}
        </div>
      )}

      {list.hasNextPage && (
        <button
          className="btn btn-outline btn-sm justify-self-start rounded-xl"
          onClick={() => list.fetchNextPage()}
        >
          Load more
        </button>
      )}
    </Section>
  );
}
