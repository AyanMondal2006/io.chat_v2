import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { api, errorMessage } from "../lib/workspace.js";
export default function ProfileSafety({ id, blocked = false }) {
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: ({ path, body }) =>
      api("post", "/users/" + id + "/" + path, body),
    onSuccess: () => {
      ["authUser", "friends", "users", "discovery", "friendRequests"].forEach(
        (key) => client.invalidateQueries({ queryKey: [key] }),
      );
      toast.success("Updated.");
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <div className="flex gap-2">
      <button
        type="button"
        className="btn btn-ghost btn-xs"
        disabled={mutation.isPending}
        onClick={() => {
          if (
            blocked ||
            window.confirm("Block communication with this person?")
          )
            mutation.mutate({ path: "block", body: { blocked: !blocked } });
        }}
      >
        {blocked ? "Unblock" : "Block"}
      </button>
      {!blocked && (
        <button
          type="button"
          className="btn btn-ghost btn-xs"
          disabled={mutation.isPending}
          onClick={() => {
            const reason = window.prompt("Reason for reporting this profile");
            if (reason?.trim())
              mutation.mutate({ path: "report", body: { reason } });
          }}
        >
          Report
        </button>
      )}
    </div>
  );
}
