import { useState } from "react";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import toast from "react-hot-toast";
import Section from "../components/Section.jsx";
import { api, errorMessage } from "../lib/workspace.js";

function Posts({ group, channel, parent = null }) {
  const [text, setText] = useState(""),
    [thread, setThread] = useState(null),
    [announcement, setAnnouncement] = useState(false);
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
      client.invalidateQueries({ queryKey: ["posts", group._id] });
    },
  });
  return (
    <div className="space-y-3">
      <form
        className="grid gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          change.mutate(
            {
              method: "post",
              url: path,
              body: { text, channel, parent, announcement },
            },
            { onSuccess: () => setText("") },
          );
        }}
      >
        <textarea
          aria-label={parent ? "Comment" : "Discussion post"}
          placeholder={parent ? "Write a comment" : "Start a discussion"}
          className="textarea textarea-bordered"
          maxLength={3000}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        {group.owner && !parent && (
          <label className="text-sm">
            <input
              type="checkbox"
              checked={announcement}
              onChange={(e) => setAnnouncement(e.target.checked)}
            />{" "}
            Announcement
          </label>
        )}
        <button
          disabled={!text.trim() || change.isPending}
          className="btn btn-primary btn-sm justify-self-start"
        >
          {parent ? "Comment" : "Post"}
        </button>
      </form>
      {query.isPending ? (
        "Loading discussions…"
      ) : query.isError ? (
        <p role="alert">{errorMessage(query.error)}</p>
      ) : (
        query.data.pages.every((p) => !p.items.length) && (
          <p className="text-sm">
            No {parent ? "comments" : "discussions"} yet.
          </p>
        )
      )}
      {query.data?.pages
        .flatMap((p) => p.items)
        .map((post) => (
          <article className="panel space-y-2" key={post._id}>
            <div className="text-xs opacity-75">
              {post.announcement && "Announcement · "}
              {post.author} · {new Date(post.createdAt).toLocaleString()}
            </div>
            <p className="whitespace-pre-wrap break-words">{post.text}</p>
            <div className="flex flex-wrap gap-2">
              <button
                className="btn btn-xs"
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
                Like · {post.reactions}
              </button>
              {!parent && (
                <button
                  className="btn btn-xs"
                  onClick={() =>
                    setThread(thread === post._id ? null : post._id)
                  }
                >
                  Comments
                </button>
              )}
              <button
                className="btn btn-ghost btn-xs"
                onClick={() => {
                  const reason = window.prompt(
                    "Reason for reporting this post",
                  );
                  if (reason?.trim())
                    change.mutate({
                      method: "patch",
                      url: path + "/" + post._id,
                      body: { action: "report", reason },
                    });
                }}
              >
                Report
              </button>
              {group.owner && (
                <button
                  className="btn btn-ghost btn-xs"
                  onClick={() => {
                    if (window.confirm("Hide this post from the community?"))
                      change.mutate({
                        method: "patch",
                        url: path + "/" + post._id,
                        body: { action: "hide" },
                      });
                  }}
                >
                  Hide post
                </button>
              )}
            </div>
            {!!post.reports?.length && (
              <p className="text-sm">Reports · {post.reports.join(" · ")}</p>
            )}
            {thread === post._id && (
              <Posts group={group} channel={channel} parent={post._id} />
            )}
          </article>
        ))}
      {query.hasNextPage && (
        <button className="btn btn-sm" onClick={() => query.fetchNextPage()}>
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
  const edit = useMutation({
    mutationFn: ({ action, body }) =>
      api("post", "/communities/" + id + "/" + action, body),
    onSuccess: () => query.refetch(),
    onError: (e) => toast.error(errorMessage(e)),
  });
  const group = query.data;
  return (
    <Section
      title={group?.name || "Community"}
      actions={
        <button className="btn btn-sm" onClick={back}>
          All communities
        </button>
      }
    >
      {query.isError ? (
        <p>{errorMessage(query.error)}</p>
      ) : !group ? (
        <p>Loading community…</p>
      ) : (
        <>
          <p>{group.description}</p>
          {group.visibility === "private" && (
            <p className="text-sm">Invitation ID · {group._id}</p>
          )}
          {group.requests?.map((uid) => (
            <button
              className="btn btn-sm"
              key={uid}
              onClick={() =>
                edit.mutate({ action: "approve", body: { userId: uid } })
              }
            >
              Approve member {uid}
            </button>
          ))}
          <div className="flex flex-wrap gap-2">
            {group.channels.map((c) => (
              <button
                key={c}
                className={`btn btn-sm ${channel === c ? "btn-primary" : ""}`}
                onClick={() => setChannel(c)}
              >
                # {c}
              </button>
            ))}
            {group.owner && (
              <button
                className="btn btn-sm"
                onClick={() => {
                  const name = window.prompt("Channel name");
                  if (name?.trim())
                    edit.mutate({ action: "channels", body: { name } });
                }}
              >
                Add channel
              </button>
            )}
          </div>
          <Posts key={channel} group={group} channel={channel} />
        </>
      )}
    </Section>
  );
}
export default function CommunityPage() {
  const [id, setId] = useState(null),
    [q, setQ] = useState(""),
    [name, setName] = useState(""),
    [visibility, setVisibility] = useState("public");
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
      if (result.joined) setId(key);
      else toast.success("Membership requested.");
      list.refetch();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const create = useMutation({
    mutationFn: () => api("post", "/communities", { name, visibility }),
    onSuccess: (g) => {
      setId(g._id);
      setName("");
      list.refetch();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  if (id) return <Group id={id} back={() => setId(null)} />;
  return (
    <Section title="Community">
      <form
        className="panel flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate();
        }}
      >
        <input
          className="input input-bordered"
          placeholder="Community name"
          aria-label="Community name"
          required
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <select
          className="select select-bordered"
          aria-label="Visibility"
          value={visibility}
          onChange={(e) => setVisibility(e.target.value)}
        >
          <option>public</option>
          <option>private</option>
        </select>
        <button
          className="btn btn-primary"
          disabled={!name.trim() || create.isPending}
        >
          Create community
        </button>
      </form>
      <div className="flex flex-wrap gap-3">
        <input
          className="input input-bordered"
          aria-label="Find communities"
          placeholder="Find communities"
          maxLength={80}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <button
          className="btn"
          onClick={() => {
            const key = window.prompt("Private community invitation ID");
            if (key?.trim()) join.mutate(key.trim());
          }}
        >
          Join by invitation
        </button>
      </div>
      {list.isPending
        ? "Loading communities…"
        : list.isError
          ? errorMessage(list.error)
          : !list.data.pages[0].items.length && (
              <p className="panel">No communities found.</p>
            )}
      {list.data?.pages
        .flatMap((p) => p.items)
        .map((g) => (
          <article
            key={g._id}
            className="panel flex items-center justify-between gap-3"
          >
            <div>
              <h2 className="font-semibold">{g.name}</h2>
              <p className="text-sm">
                {g.visibility} · {g.memberCount} members
              </p>
            </div>
            <button
              className="btn btn-sm"
              onClick={() => (g.joined ? setId(g._id) : join.mutate(g._id))}
            >
              {g.joined ? "Open" : "Join"}
            </button>
          </article>
        ))}
      {list.hasNextPage && (
        <button className="btn" onClick={() => list.fetchNextPage()}>
          Load more
        </button>
      )}
    </Section>
  );
}
