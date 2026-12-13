import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link } from "react-router";
import NewsBriefing from "../components/NewsBriefing.jsx";
import { translateMessage } from "../lib/api.js";
import Section from "../components/Section.jsx";
import AIReview from "../components/AIReview.jsx";
import useAuthUser from "../hooks/useAuthUser.js";
import { getUserFriends } from "../lib/api.js";
import {
  api,
  topics,
  usePreferences,
  useSaveEntry,
  errorMessage,
} from "../lib/workspace.js";

function Article({ article, lowData, aiAllowed, target }) {
  const save = useSaveEntry();
  const [share, setShare] = useState(false),
    [review, setReview] = useState(false);
  const [related, setRelated] = useState(false);
  const [action, setAction] = useState("takeaways");
  const keywords =
    article.title
      .match(/[\p{L}\p{N}]{4,}/gu)
      ?.slice(0, 3)
      .join(" ") || article.title.slice(0, 60);
  const coverage = useQuery({
    queryKey: ["coverage", keywords],
    queryFn: () =>
      api("get", "/news", undefined, {
        params: { category: "general", q: keywords },
      }),
    enabled: related,
    retry: false,
    staleTime: 300000,
  });
  const translation = useMutation({
    mutationFn: () =>
      translateMessage(article.description || article.title, target),
  });
  const friends = useQuery({
    queryKey: ["friends"],
    queryFn: getUserFriends,
    enabled: share,
  });
  return (
    <article className="panel space-y-2">
      {!lowData && article.image && (
        <img
          loading="lazy"
          referrerPolicy="no-referrer"
          className="max-h-48 w-full rounded-lg object-cover"
          alt=""
          src={article.image}
        />
      )}
      <p className="text-xs opacity-75">
        {article.source} ·{" "}
        <time dateTime={article.publishedAt}>
          {new Date(article.publishedAt).toLocaleString()}
        </time>
      </p>
      <h2 className="text-lg font-semibold">
        <a
          className="hover:underline"
          href={article.url}
          rel="noreferrer"
          target="_blank"
        >
          {article.title}
        </a>
      </h2>
      <p className="text-sm">{article.description}</p>
      <div className="flex flex-wrap gap-2">
        <button
          className="btn btn-sm"
          disabled={save.isPending}
          onClick={() =>
            save.mutate({
              kind: "article",
              text: article.title,
              url: article.url,
              reference: article.url.length <= 180 ? article.url : undefined,
            })
          }
        >
          Bookmark
        </button>
        <button className="btn btn-sm" onClick={() => setShare((v) => !v)}>
          Share to chat
        </button>
        <button className="btn btn-sm" onClick={() => setRelated((v) => !v)}>
          Related coverage
        </button>
        {aiAllowed && (
          <>
            <button
              className="btn btn-sm"
              disabled={translation.isPending}
              onClick={() => translation.mutate()}
            >
              Translate excerpt to {target}
            </button>
            <button className="btn btn-sm" onClick={() => setReview((v) => !v)}>
              Analyze excerpt
            </button>
          </>
        )}
      </div>
      {share && (
        <div>
          {friends.isPending
            ? "Loading friends…"
            : friends.isError
              ? errorMessage(friends.error)
              : !friends.data.length
                ? "Add a friend to share this article."
                : friends.data.map((friend) => (
                    <Link
                      key={friend._id}
                      className="btn btn-ghost btn-sm"
                      to={"/chat/" + friend._id}
                      state={{ draft: article.title + "\n" + article.url }}
                    >
                      {friend.fullName}
                    </Link>
                  ))}
        </div>
      )}
      {related && (
        <div className="text-sm">
          {coverage.isPending ? (
            "Finding related articles…"
          ) : coverage.isError ? (
            errorMessage(coverage.error)
          ) : (
            <>
              {!coverage.data.articles.some(
                (a) => a.url !== article.url && a.source !== article.source,
              ) && "No other sources found for these keywords."}
              {coverage.data.articles
                .filter(
                  (a) => a.url !== article.url && a.source !== article.source,
                )
                .slice(0, 4)
                .map((a) => (
                  <p key={a.url}>
                    <a
                      className="link"
                      href={a.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {a.title}
                    </a>{" "}
                    · {a.source}
                  </p>
                ))}
            </>
          )}
        </div>
      )}
      {translation.isError && (
        <p role="alert">{errorMessage(translation.error)}</p>
      )}
      {translation.data && <p>{translation.data.translatedText}</p>}
      {review && (
        <label className="field">
          AI action
          <select
            className="select select-bordered select-sm"
            value={action}
            onChange={(e) => setAction(e.target.value)}
          >
            <option value="takeaways">Key takeaways</option>
            <option value="simplify">Explain in simple English</option>
          </select>
        </label>
      )}
      {review && (
        <AIReview
          key={action}
          action={action}
          previewTitle={
            action === "takeaways"
              ? "Publisher sentences selected by AI"
              : "AI-generated explanation"
          }
          text={article.title + "\n" + article.description}
          consentLabel="Send the displayed publisher excerpt to the AI provider"
        />
      )}
    </article>
  );
}
export default function NewsPage() {
  const { authUser } = useAuthUser();
  const prefs = authUser.preferences || {},
    interests = prefs.interests || [];
  const save = usePreferences();
  const [category, setCategory] = useState("following"),
    [country, setCountry] = useState(""),
    [input, setInput] = useState(""),
    [q, setQ] = useState(""),
    [page, setPage] = useState(1);
  const feed = useQuery({
    queryKey: ["news", category, interests, country, q, page],
    queryFn: ({ signal }) =>
      api("get", "/news", undefined, {
        signal,
        params: { category, country, q, page },
      }),
    staleTime: 60000,
    retry: false,
  });
  return (
    <Section
      title="News Feed"
      actions={
        <button
          className="btn btn-sm"
          disabled={feed.isFetching}
          onClick={() => feed.refetch()}
        >
          Refresh
        </button>
      }
    >
      <details className="panel">
        <summary className="cursor-pointer font-semibold">
          Follow topics
        </summary>
        <div className="mt-3 flex flex-wrap gap-2">
          {Object.entries(topics).map(([key, label]) => (
            <button
              key={key}
              aria-pressed={interests.includes(key)}
              disabled={save.isPending}
              className={`btn btn-sm ${interests.includes(key) ? "btn-primary" : ""}`}
              onClick={() => {
                setPage(1);
                save.mutate({
                  interests: interests.includes(key)
                    ? interests.filter((t) => t !== key)
                    : [...interests, key],
                });
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </details>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setQ(input.trim());
          setPage(1);
        }}
      >
        <select
          className="select select-bordered"
          aria-label="News topic"
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setPage(1);
          }}
        >
          <option value="following">My interests</option>
          <option value="general">Top headlines</option>
          {Object.entries(topics).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <select
          className="select select-bordered"
          aria-label="Country"
          value={country}
          onChange={(e) => {
            setCountry(e.target.value);
            setPage(1);
          }}
        >
          {Object.entries({
            "": "All countries",
            in: "India",
            us: "United States",
            gb: "United Kingdom",
            ca: "Canada",
            au: "Australia",
            fr: "France",
            de: "Germany",
            jp: "Japan",
          }).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <input
          type="search"
          aria-label="Search news"
          className="input input-bordered"
          placeholder="Search news"
          maxLength={100}
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <button className="btn">Search</button>
      </form>
      {feed.isPending ? (
        <p role="status">Loading headlines…</p>
      ) : feed.isError ? (
        <p role="alert" className="panel">
          {errorMessage(feed.error)}
        </p>
      ) : (
        <>
          <p className="text-sm">
            Last fetched {new Date(feed.data.fetchedAt).toLocaleString()}.
            Publication times are shown per article. Provider delivery may be
            delayed.
          </p>
          {!feed.data.articles.length && (
            <p className="panel">No articles match these filters.</p>
          )}
          {feed.data.aiAllowed && (
            <NewsBriefing articles={feed.data.articles} />
          )}
          <div className="grid gap-3 md:grid-cols-2">
            {feed.data.articles.map((a) => (
              <Article
                key={a.url}
                article={a}
                lowData={prefs.lowBandwidth}
                aiAllowed={feed.data.aiAllowed}
                target={prefs.language || "hi"}
              />
            ))}
          </div>
        </>
      )}
      <div className="flex items-center gap-3">
        <button
          className="btn btn-sm"
          disabled={page === 1}
          onClick={() => setPage((n) => n - 1)}
        >
          Previous
        </button>
        Page {page}
        <button
          className="btn btn-sm"
          disabled={!feed.data?.hasMore}
          onClick={() => setPage((n) => n + 1)}
        >
          Next
        </button>
      </div>
    </Section>
  );
}
