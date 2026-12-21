import { useRef, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link } from "react-router";
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Languages,
  Newspaper,
  RefreshCw,
  Share2,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import FeaturedNews from "../components/FeaturedNews.jsx";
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

const refreshInterval = 5 * 60 * 1000;

function refreshDue(query) {
  return Date.now() - query.state.dataUpdatedAt >= refreshInterval;
}

function ArticleActions({ article, aiAllowed, target, onInteract }) {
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
  function actionButton(Icon, label, run, disabled = false) {
    return (
      <button
        type="button"
        className={onInteract ? undefined : "btn btn-sm"}
        title={onInteract ? label : undefined}
        aria-label={label}
        disabled={disabled}
        onClick={() => {
          onInteract?.();
          run();
        }}
      >
        {onInteract ? <Icon size={18} /> : label}
      </button>
    );
  }
  return (
    <>
      <div className="news-actions flex flex-wrap gap-2">
        {actionButton(
          Bookmark,
          "Bookmark",
          () =>
            save.mutate({
              kind: "article",
              text: article.title,
              url: article.url,
              reference: article.url.length <= 180 ? article.url : undefined,
            }),
          save.isPending,
        )}
        {actionButton(Share2, "Share to chat", () => setShare((v) => !v))}
        {actionButton(Newspaper, "Related coverage", () =>
          setRelated((v) => !v),
        )}
        {aiAllowed && (
          <>
            {actionButton(
              Languages,
              "Translate excerpt to " + target,
              () => translation.mutate(),
              translation.isPending,
            )}
            {actionButton(Sparkles, "Analyze excerpt", () =>
              setReview((v) => !v),
            )}
          </>
        )}
      </div>
      <div
        className={
          onInteract
            ? "panel mt-3 space-y-2 empty:hidden"
            : "space-y-2 empty:hidden"
        }
      >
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
        {review && onInteract && article.description && (
          <p className="text-sm">{article.description}</p>
        )}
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
      </div>
    </>
  );
}

function NewsStories({ data, extra, lowData, target }) {
  const [failed, setFailed] = useState({});
  // Headlines can move between provider pages while the two requests run.
  const articles = Array.from(
    new Map(
      [...data.articles, ...(extra?.articles ?? [])].map((article) => [
        article.url,
        article,
      ]),
    ).values(),
  );
  const hasPhoto = (article) =>
    !lowData && article.image && failed[article.image] !== data.fetchedAt;
  function imageFailed(src) {
    setFailed((images) => ({ ...images, [src]: data.fetchedAt }));
  }
  const featured = articles.filter(hasPhoto).slice(0, 10);
  const remaining = articles.filter((article) => !featured.includes(article));
  const actions = (article, onInteract) => (
    <ArticleActions
      key={article.url}
      article={article}
      aiAllowed={data.aiAllowed}
      target={target}
      onInteract={onInteract}
    />
  );
  return (
    <>
      {featured.length > 0 && (
        <FeaturedNews
          stories={featured}
          onImageError={imageFailed}
          renderActions={actions}
        />
      )}
      {data.aiAllowed && <NewsBriefing articles={data.articles} />}
      {remaining.length > 0 && (
        <div className="grid gap-3 md:grid-cols-2">
          {remaining.map((article) => (
            <article
              key={article.url}
              className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-base-300 bg-base-100 shadow-sm transition-shadow hover:shadow-md"
            >
              <a
                className="group block focus-visible:outline-offset-[-3px]"
                href={article.url}
                rel="noreferrer"
                target="_blank"
                aria-label={article.title}
              >
                {hasPhoto(article) && (
                  <div className="aspect-video overflow-hidden bg-base-300">
                    <img
                      src={article.image}
                      alt=""
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      onError={() => imageFailed(article.image)}
                      className="size-full object-cover motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-105"
                    />
                  </div>
                )}
                <div className="space-y-2 px-4 pt-4 sm:px-5 sm:pt-5">
                  <p className="text-xs opacity-75">
                    {article.source} ·{" "}
                    <time dateTime={article.publishedAt}>
                      {new Date(article.publishedAt).toLocaleString()}
                    </time>
                  </p>
                  <h2 className="break-words text-lg font-semibold group-hover:underline">
                    {article.title}
                  </h2>
                </div>
              </a>
              <div className="flex flex-1 flex-col gap-3 px-4 pb-4 pt-2 sm:px-5 sm:pb-5">
                <p className="flex-1 break-words text-sm">
                  {article.description}
                </p>
                {actions(article)}
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}

export default function NewsPage() {
  const { authUser } = useAuthUser();
  const prefs = authUser.preferences || {},
    interests = prefs.interests || [];
  const save = usePreferences();
  const [topicsOpen, setTopicsOpen] = useState(false);
  const [category, setCategory] = useState("following"),
    [country, setCountry] = useState(""),
    [input, setInput] = useState(""),
    [q, setQ] = useState(""),
    [page, setPage] = useState(1);
  const batches = prefs.lowBandwidth ? 1 : 2;
  const firstPage = (page - 1) * batches + 1;
  const filters = { category, country, q };
  const manualRefresh = useRef(false);
  const fetchPage = (number, signal, fresh) =>
    api("get", "/news", undefined, {
      signal,
      params: { ...filters, page: number, fresh: fresh ? 1 : 0 },
    });
  const feed = useQuery({
    queryKey: ["news", filters, interests, firstPage],
    queryFn: async ({ signal }) => {
      const fresh = manualRefresh.current;
      manualRefresh.current = false;
      const result = await fetchPage(firstPage, signal, fresh);
      return { ...result, refreshCards: fresh };
    },
    refetchOnWindowFocus: prefs.lowBandwidth ? false : refreshDue,
    refetchInterval:
      page === 1 && !prefs.lowBandwidth ? refreshInterval : false,
    retry: false,
  });
  // Load the cards separately so a slow second page never blocks the carousel.
  const needsExtra = batches === 2 && !!feed.data?.hasMore;
  const cardScope = JSON.stringify([filters, interests, firstPage + 1]);
  const extra = useQuery({
    queryKey: ["news-cards", cardScope, feed.dataUpdatedAt],
    queryFn: ({ signal }) =>
      fetchPage(firstPage + 1, signal, feed.data?.refreshCards),
    enabled: needsExtra && !feed.isFetching,
    placeholderData: (previous, query) =>
      query?.queryKey[1] === cardScope ? previous : undefined,
    staleTime: Infinity,
    retry: false,
  });
  const fetching = feed.isFetching || extra.isFetching;
  const hasNext = needsExtra ? extra.data?.hasMore : feed.data?.hasMore;
  const lastBatch = needsExtra && extra.data ? extra.data : feed.data;
  // Token-based providers can only advance one page beyond the current results.
  const pageCount = lastBatch?.sequential
    ? page + (hasNext ? 1 : 0)
    : Math.ceil((lastBatch?.totalPages ?? 0) / batches);
  const start = Math.max(1, Math.min(page - 2, pageCount - 4));
  const providers = [
    ...new Set([feed.data?.provider, lastBatch?.provider].filter(Boolean)),
  ];
  function changePage(number) {
    setPage(number);
    document.querySelector("main")?.scrollTo(0, 0);
  }
  return (
    <Section
      title="News Feed"
      actions={
        <div className="flex items-center gap-2">
          <button
            className="btn btn-sm"
            title="Follow topics"
            aria-expanded={topicsOpen}
            aria-controls="news-topics"
            onClick={() => setTopicsOpen(!topicsOpen)}
          >
            <SlidersHorizontal size={16} />
            <span className="max-[374px]:sr-only">Follow topics</span>
          </button>
          <button
            className="btn btn-sm"
            aria-label="Refresh"
            title="Refresh"
            disabled={fetching}
            onClick={() => {
              manualRefresh.current = true;
              feed.refetch();
            }}
          >
            <RefreshCw
              size={16}
              className={fetching ? "motion-safe:animate-spin" : ""}
            />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      }
    >
      <div id="news-topics" className="panel" hidden={!topicsOpen}>
        <div className="flex flex-wrap gap-2">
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
      </div>
      <form
        className="grid grid-cols-2 gap-2 md:grid-cols-[1.2fr_1fr_2fr]"
        onSubmit={(e) => {
          e.preventDefault();
          setQ(input.trim());
          setPage(1);
        }}
      >
        <select
          className="select select-bordered min-w-0 truncate max-sm:pl-3 max-sm:text-xs"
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
          className="select select-bordered min-w-0 truncate max-sm:pl-3 max-sm:text-xs"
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
        <div className="col-span-2 flex min-w-0 gap-2 md:col-span-1">
          <input
            type="search"
            aria-label="Search news"
            className="input input-bordered min-w-0 flex-1"
            placeholder="Search news"
            maxLength={100}
            value={input}
            onChange={(e) => setInput(e.target.value)}
          />
          <button className="btn btn-primary">Search</button>
        </div>
      </form>
      {feed.isPending ? (
        <p role="status">Loading headlines…</p>
      ) : feed.isError && !feed.data ? (
        <p role="alert" className="panel">
          {errorMessage(feed.error)}{" "}
          {page > 1 && (
            <button className="link" onClick={() => changePage(1)}>
              First page
            </button>
          )}
        </p>
      ) : (
        <>
          {feed.isError && (
            <p role="alert" className="panel">
              {errorMessage(feed.error)} Showing the previous results.
            </p>
          )}
          <p className="text-xs opacity-75">
            {providers.length > 0 && providers.join(" + ") + " · "}
            Last fetched{" "}
            {new Date(feed.data.fetchedAt).toLocaleTimeString([], {
              hour: "numeric",
              minute: "2-digit",
            })}{" "}
            · Provider updates may be delayed.
          </p>
          {(feed.data.stale || lastBatch?.stale) && (
            <p role="status" className="text-sm">
              Showing saved headlines while news providers are unavailable.
            </p>
          )}
          {!feed.data.articles.length &&
            !extra.data?.articles.length &&
            !extra.isFetching && (
              <p className="panel">No articles match these filters.</p>
            )}
          <NewsStories
            key={feed.data.articles.map((article) => article.url).join("\n")}
            data={feed.data}
            extra={needsExtra ? extra.data : undefined}
            lowData={prefs.lowBandwidth}
            target={prefs.language || "hi"}
          />
          {needsExtra && extra.isFetching && (
            <p role="status">Loading more headlines…</p>
          )}
          {needsExtra && extra.isError && (
            <p role="alert" className="panel">
              {errorMessage(extra.error)}{" "}
              <button className="link" onClick={() => extra.refetch()}>
                Retry loading more stories
              </button>
            </p>
          )}
        </>
      )}
      <nav
        aria-label="News pages"
        className="flex items-center justify-center gap-1"
      >
        <button
          className="btn btn-sm px-2"
          aria-label="Previous page"
          disabled={page === 1}
          onClick={() => changePage(page - 1)}
        >
          <ChevronLeft size={16} />
          <span className="hidden sm:inline">Previous</span>
        </button>
        {pageCount ? (
          Array.from({ length: Math.min(5, pageCount) }, (_, offset) => {
            const number = start + offset;
            return (
              <button
                key={number}
                className={`btn btn-sm btn-square ${number === page ? "btn-primary" : ""}`}
                aria-current={number === page ? "page" : undefined}
                aria-label={`Page ${number}`}
                onClick={() => changePage(number)}
              >
                {number}
              </button>
            );
          })
        ) : (
          <span>Page {page}</span>
        )}
        <button
          className="btn btn-sm px-2"
          aria-label="Next page"
          disabled={!hasNext}
          onClick={() => changePage(page + 1)}
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight size={16} />
        </button>
      </nav>
    </Section>
  );
}
