import { useQuery } from "@tanstack/react-query";
import { api, errorMessage } from "../lib/workspace.js";
export default function LearningProgress() {
  const stats = useQuery({
    queryKey: ["entries", "progress"],
    queryFn: () => api("get", "/workspace/learning-progress"),
  });
  if (stats.isPending) return <p role="status">Loading learning progress…</p>;
  if (stats.isError) return <p role="alert">{errorMessage(stats.error)}</p>;
  return (
    <div className="panel">
      <h2 className="font-semibold">Your learning report</h2>
      <table className="table table-sm mt-2">
        <thead>
          <tr>
            <th>Activity</th>
            <th>Last 7 days</th>
            <th>All time</th>
          </tr>
        </thead>
        <tbody>
          {Object.entries({
            grammar: "Accepted corrections",
            vocabulary: "Saved vocabulary",
            exercise: "Completed exercises",
          }).map(([k, label]) => (
            <tr key={k}>
              <th>{label}</th>
              <td>{stats.data.counts[k]?.week || 0}</td>
              <td>{stats.data.counts[k]?.total || 0}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!!stats.data.mistakes.length && (
        <div className="mt-2 text-sm">
          Recent correction categories ·{" "}
          {stats.data.mistakes
            .map((m) => m._id + " (" + m.count + ")")
            .join(", ")}
        </div>
      )}
    </div>
  );
}
