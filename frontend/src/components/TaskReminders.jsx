import { useQuery } from "@tanstack/react-query";
import { api } from "../lib/workspace.js";
import { Link } from "react-router";

export default function TaskReminders({ quiet }) {
  const query = useQuery({
    queryKey: ["entries", "due"],
    queryFn: () => api("get", "/workspace/due"),
    enabled: !quiet,
    refetchInterval: 60000,
    staleTime: 30000,
  });
  if (quiet || !query.data?.items?.length) return null;
  return (
    <aside
      className="flex flex-wrap items-center justify-between gap-2 border-b border-base-300 bg-base-200 px-4 py-2 text-sm"
      role="status"
    >
      <span>Task due · {query.data.items[0].text}</span>
      <Link className="link" to="/saved">
        View tasks
      </Link>
    </aside>
  );
}
