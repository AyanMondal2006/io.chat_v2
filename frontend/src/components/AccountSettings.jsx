import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Download, FileArchive, RefreshCw } from "lucide-react";
import { api, errorMessage } from "../lib/workspace.js";
import { wallpaperKey } from "../lib/wallpaper.js";

export default function AccountSettings() {
  const cache = useQueryClient();
  const [status, setStatus] = useState("");
  const [result, setResult] = useState(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  const action = useMutation({
    mutationFn: async (kind) => {
      if (kind === "local") {
        const file = await api("get", "/account/export", undefined, {
          responseType: "blob",
        });
        const url = URL.createObjectURL(file);
        const link = document.createElement("a");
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
    <section className="panel space-y-4">
      <div className="flex items-center gap-2.5 border-b border-base-300/70 pb-3">
        <span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary">
          <FileArchive size={18} />
        </span>
        <div>
          <h2 className="font-bold">Account data</h2>
          <p className="text-xs text-base-content/65">
            Download your profile, workspace & assistant history, or manage
            account closure.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          className="btn btn-outline btn-sm rounded-xl"
          disabled={action.isPending}
          onClick={() => action.mutate("local")}
        >
          <Download size={15} />
          Download account data
        </button>
        <button
          className="btn btn-outline btn-sm rounded-xl"
          disabled={action.isPending}
          onClick={() => action.mutate("start")}
        >
          <FileArchive size={15} />
          Request chat and call export
        </button>
        <button
          className="btn btn-ghost btn-sm rounded-xl"
          disabled={action.isPending}
          onClick={() => action.mutate("check")}
        >
          <RefreshCw size={15} />
          Check export status
        </button>
      </div>

      {result?.url && (
        <a className="link text-sm" href={result.url} rel="noreferrer" target="_blank">
          Download communication export
        </a>
      )}

      <details className="rounded-2xl border border-error/25 bg-error/5 p-3.5">
        <summary className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-error">
          <AlertTriangle size={15} />
          Delete account
        </summary>
        <p className="my-2.5 text-sm text-base-content/80">
          This closes your account and queues removal of your profile,
          workspace, assistant chats, posts and communication data. Active
          communities transfer to a remaining member. This action is permanent.
        </p>
        <form
          className="grid gap-2.5 sm:max-w-sm"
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
            className="input input-bordered rounded-xl"
            placeholder="Current password"
            onChange={(e) => setPassword(e.target.value)}
          />
          <input
            className="input input-bordered rounded-xl"
            aria-label="Type DELETE"
            placeholder="Type DELETE"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
          <button
            className="btn btn-error justify-self-start rounded-xl"
            disabled={!password || confirm !== "DELETE" || action.isPending}
          >
            Delete my account
          </button>
        </form>
      </details>

      <p role="status" className="text-sm text-base-content/80">
        {action.isPending
          ? "Working…"
          : action.isError
            ? errorMessage(action.error)
            : status}
      </p>
    </section>
  );
}
