import { useQuery } from "@tanstack/react-query";
import { Award, BookMarked, CheckCheck, Sparkles } from "lucide-react";
import { api, errorMessage } from "../lib/workspace.js";

const metrics = [
  ["grammar", "Accepted corrections", CheckCheck],
  ["vocabulary", "Saved vocabulary", BookMarked],
  ["exercise", "Completed exercises", Award],
];

export default function LearningProgress() {
  const stats = useQuery({
    queryKey: ["entries", "progress"],
    queryFn: () => api("get", "/workspace/learning-progress"),
  });
  if (stats.isPending)
    return (
      <div className="grid gap-3 sm:grid-cols-3" role="status">
        {[1, 2, 3].map((n) => (
          <div key={n} className="skeleton h-24 rounded-2xl" />
        ))}
        <span className="sr-only">Loading learning progress…</span>
      </div>
    );
  if (stats.isError)
    return (
      <p role="alert" className="panel text-error">
        {errorMessage(stats.error)}
      </p>
    );

  return (
    <div className="panel space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-bold">
          <Sparkles size={17} className="text-primary" />
          Your learning report
        </h2>
        <span className="text-xs text-base-content/60">
          7-day activity & all-time totals
        </span>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {metrics.map(([key, label, Icon]) => {
          const week = stats.data.counts[key]?.week || 0;
          const total = stats.data.counts[key]?.total || 0;
          return (
            <div
              key={key}
              className="rounded-2xl border border-base-300 bg-base-200/50 p-4"
            >
              <div className="flex items-center justify-between gap-2 text-xs font-medium text-base-content/70">
                <span>{label}</span>
                <Icon size={15} className="text-primary" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold tabular-nums">{week}</span>
                <span className="text-xs text-base-content/60">
                  last 7 days · {total} all time
                </span>
              </div>
            </div>
          );
        })}
      </div>
      {!!stats.data.mistakes.length && (
        <div className="flex flex-wrap items-center gap-2 border-t border-base-300/70 pt-3 text-xs">
          <span className="font-semibold text-base-content/70">
            Recent correction categories:
          </span>
          {stats.data.mistakes.map((m) => (
            <span key={m._id} className="badge badge-outline gap-1">
              {m._id}
              <span className="font-semibold text-primary">({m.count})</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
