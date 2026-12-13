import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation } from "react-router";
import { api } from "../lib/workspace.js";

export default function ContactAlerts({ user, quiet }) {
  const [notice, setNotice] = useState(null);
  const { pathname } = useLocation();
  const client = useQueryClient();
  const { _id: id, preferences, friends } = user;
  useQuery({
    queryKey: ["unread", id],
    queryFn: () => api("get", "/chat/unread"),
    retry: false,
    enabled: !!friends?.length,
    staleTime: 30000,
    refetchInterval: preferences?.lowBandwidth ? false : 60000,
  });
  useEffect(() => {
    let previous = client.getQueryData(["unread", id])?.channels;
    return client.getQueryCache().subscribe((event) => {
      if (
        event.type !== "updated" ||
        event.action.type !== "success" ||
        event.query.queryKey[0] !== "unread" ||
        event.query.queryKey[1] !== id
      )
        return;
      const next = event.query.state.data?.channels;
      if (!Array.isArray(next)) return;
      if (previous) {
        const row = next.find(
          (c) =>
            c.unread > (previous.find((old) => old.id === c.id)?.unread || 0),
        );
        const peer = row?.id.split("-").find((k) => k !== id);
        if (
          peer &&
          friends?.includes(peer) &&
          (!quiet || preferences?.allowFocusFrom?.includes(peer)) &&
          pathname !== "/chat/" + peer
        )
          setNotice({ peer, unread: row.unread });
      }
      previous = next;
    });
  }, [client, id, friends, preferences, pathname, quiet]);
  if (
    !notice ||
    pathname === "/chat/" + notice.peer ||
    (quiet && !preferences?.allowFocusFrom?.includes(notice.peer))
  )
    return null;
  return (
    <aside
      role="status"
      className="flex items-center justify-between gap-2 bg-base-200 px-4 py-2 text-sm"
    >
      <Link
        className="link"
        to={"/chat/" + notice.peer}
        onClick={() => setNotice(null)}
      >
        Open conversation · {notice.unread} unread
      </Link>
      <button className="btn btn-ghost btn-xs" onClick={() => setNotice(null)}>
        Dismiss
      </button>
    </aside>
  );
}
