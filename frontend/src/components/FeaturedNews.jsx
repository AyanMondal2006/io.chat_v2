import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import "./featured-news.css";

const published = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export default function FeaturedNews({ stories, onImageError, renderActions }) {
  const [current, setCurrent] = useState(null);
  const [paused, setPaused] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [hovered, setHovered] = useState(false);
  const index = Math.max(
    0,
    stories.findIndex((story) => story.url === current),
  );
  const article = stories[index];
  const count = stories.length;
  const next = stories[(index + 1) % count].url;
  const playing = count > 1 && !paused && !hovered;

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      if (!document.hidden) setCurrent(next);
    }, 7000);
    return () => clearInterval(timer);
  }, [playing, next]);

  function select(url) {
    setPaused(true);
    setCurrent(url);
  }

  return (
    <section
      aria-label="Featured stories"
      aria-roledescription="carousel"
      className="news-feature"
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
      onFocusCapture={(event) => {
        if (event.target.matches(":focus-visible")) setPaused(true);
      }}
    >
      {count > 1 && (
        <button
          type="button"
          className="news-playback"
          aria-label={
            paused ? "Play featured stories" : "Pause featured stories"
          }
          onClick={() => {
            setPaused(!paused);
            setHovered(false);
          }}
        >
          {paused ? (
            <Play size={15} fill="currentColor" />
          ) : (
            <Pause size={15} fill="currentColor" />
          )}
          <span>
            {index + 1} / {count}
          </span>
        </button>
      )}
      <a
        href={article.url}
        target="_blank"
        rel="noreferrer"
        className="news-cover"
        title={article.title}
      >
        {stories.map((story) => (
          <img
            key={story.url}
            alt=""
            src={story.image}
            referrerPolicy="no-referrer"
            fetchPriority={story === article ? "high" : "low"}
            className={story === article ? "opacity-100" : "opacity-0"}
            onError={() => onImageError(story.image)}
          />
        ))}
        <div className="news-caption" aria-live={playing ? "off" : "polite"}>
          <div className="flex items-center gap-2 text-sm">
            <span className="truncate font-semibold">{article.source}</span>
            <span aria-hidden="true">·</span>
            <time
              className="shrink-0 opacity-90"
              dateTime={article.publishedAt}
            >
              {published.format(new Date(article.publishedAt))}
            </time>
          </div>
          <h2>{article.title}</h2>
        </div>
      </a>
      {count > 1 && (
        <>
          <div className="news-steps">
            {stories.map((story, i) => (
              <button
                key={story.url}
                type="button"
                aria-label={`Show story ${i + 1}`}
                aria-current={index === i ? "true" : undefined}
                onClick={() => select(story.url)}
              />
            ))}
          </div>
          <div className="news-arrows">
            <button
              type="button"
              aria-label="Previous story"
              onClick={() => select(stories[(index + count - 1) % count].url)}
            >
              <ChevronLeft />
            </button>
            <button
              type="button"
              aria-label="Next story"
              onClick={() => select(next)}
            >
              <ChevronRight />
            </button>
          </div>
        </>
      )}
      {renderActions(article, () => setPaused(true))}
    </section>
  );
}
