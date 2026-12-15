import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api, errorMessage } from "../lib/workspace.js";
import { wallpaperKey } from "../lib/wallpaper.js";

export default function AccountSettings() {
  const cache = useQueryClient();
  const [status, setStatus] = useState(""),
    [result, setResult] = useState(null),
    [password, setPassword] = useState(""),
    [confirm, setConfirm] = useState("");
  const action = useMutation({
    mutationFn: async (kind) => {
      if (kind === "local") {
        const file = await api("get", "/account/export", undefined, {
          responseType: "blob",
        });
        const url = URL.createObjectURL(file),
          link = document.createElement("a");
        link.href = url;
        link.download = "io-chat-data.jsonl";
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        setStatus("Account data exported.");
      } else if (kind === "delete") {
        await api("delete", "/account", { password, confirm });
        localStorage.removeItem(
          wallpaperKey(cache.getQueryData(["authUser"])?.user?._id),
        );
        localStorage.removeItem("iochat_token");
        cache.clear();
        window.location.replace("/login");
      } else {
        const data = await api(
          kind === "start" ? "post" : "get",
          "/account/stream-export",
        );
        setResult(data);
        setStatus("Communication export · " + data.status);
      }
    },
  });
  return (
    <section className="panel space-y-3">
      <h2 className="font-semibold">Account data</h2>
      <div className="flex flex-wrap gap-2">
        {[
          ["local", "Download account data"],
          ["start", "Request chat and call export"],
          ["check", "Check export status"],
        ].map(([k, label]) => (
          <button
            key={k}
            className="btn btn-sm"
            disabled={action.isPending}
            onClick={() => action.mutate(k)}
          >
            {label}
          </button>
        ))}
      </div>
      {result?.url && (
        <a className="link" href={result.url} rel="noreferrer" target="_blank">
          Download communication export
        </a>
      )}
      <details>
        <summary className="cursor-pointer text-error">Delete account</summary>
        <p className="my-2 text-sm">
          This closes your account and queues removal of your profile,
          workspace, assistant chats, posts and communication data. Active
          communities transfer to a remaining member. This action is permanent.
        </p>
        <form
          className="grid gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            action.mutate("delete");
          }}
        >
          <input
            aria-label="Current password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            className="input input-bordered"
            placeholder="Current password"
            onChange={(e) => setPassword(e.target.value)}
          />
          <input
            className="input input-bordered"
            aria-label="Type DELETE"
            placeholder="Type DELETE"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
          <button
            className="btn btn-error justify-self-start"
            disabled={!password || confirm !== "DELETE" || action.isPending}
          >
            Delete my account
          </button>
        </form>
      </details>
      <p role="status" className="text-sm">
        {action.isPending
          ? "Working…"
          : action.isError
            ? errorMessage(action.error)
            : status}
      </p>
    </section>
  );
}
