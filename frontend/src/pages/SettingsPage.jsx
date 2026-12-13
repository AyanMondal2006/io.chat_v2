import AccountSettings from "../components/AccountSettings.jsx";
import ProfileSafety from "../components/ProfileSafety.jsx";
import useFocus from "../hooks/useFocus.js";
import { useQuery } from "@tanstack/react-query";
import Section from "../components/Section.jsx";
import useAuthUser from "../hooks/useAuthUser.js";
import { api, usePreferences, errorMessage } from "../lib/workspace.js";

export default function SettingsPage() {
  const { authUser } = useAuthUser();
  const friends = useQuery({
    queryKey: ["friends"],
    queryFn: () => api("get", "/users/friends"),
  });
  const prefs = authUser.preferences || {};
  const focus = useFocus(prefs.focusUntil);
  const save = usePreferences();
  const catalog = useQuery({
    queryKey: ["languages"],
    queryFn: () => api("get", "/chat/languages"),
    retry: false,
    staleTime: 300000,
  });
  return (
    <Section title="Settings">
      <div className="panel space-y-5">
        <label className="field">
          Translation language
          <select
            className="select select-bordered"
            disabled={!catalog.data || save.isPending}
            value={prefs.language || "hi"}
            onChange={(e) => save.mutate({ language: e.target.value })}
          >
            {!catalog.data?.languages.some(
              (l) => l.code === (prefs.language || "hi"),
            ) && (
              <option value={prefs.language || "hi"}>
                {prefs.language || "hi"} · unavailable
              </option>
            )}
            {catalog.data?.languages.map((l) => (
              <option key={l.code} value={l.code}>
                {l.name}
              </option>
            ))}
          </select>
        </label>
        {catalog.isError && (
          <p role="status">
            {errorMessage(catalog.error)}{" "}
            <button className="link" onClick={() => catalog.refetch()}>
              Retry
            </button>
          </p>
        )}
        {Object.entries({
          autoTranslate:
            "Automatically send received messages to the configured translation providers",
          learnHistory:
            "Save accepted grammar corrections to my private Language Studio",
          privacyHints: "Show private-number, unusual link and possible scam hints in messages and drafts",
          lowBandwidth:
            "Reduce news images, unread refreshes and incoming video resolution",
        }).map(([key, label]) => (
          <label key={key} className="flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              className="toggle toggle-primary"
              disabled={save.isPending}
              checked={!!prefs[key]}
              onChange={(e) => save.mutate({ [key]: e.target.checked })}
            />
            {label}
          </label>
        ))}
        <label className="flex items-center gap-3 text-sm">
          <input
            type="checkbox"
            className="toggle"
            checked={prefs.discoverable !== false}
            disabled={save.isPending}
            onChange={(e) => save.mutate({ discoverable: e.target.checked })}
          />{" "}
          Show my profile in partner discovery
        </label>
        {[
          [
            "learningGoal",
            "Learning goal",
            ["fluency", "work", "study", "travel"],
          ],
          ["contactMode", "Communication preference", ["chat", "call", "both"]],
        ].map(([key, label, options]) => (
          <label key={key} className="field">
            {label}
            <select
              className="select select-bordered"
              disabled={save.isPending}
              value={prefs[key] || ""}
              onChange={(e) => save.mutate({ [key]: e.target.value })}
            >
              <option value="">No preference</option>
              {options.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </label>
        ))}
        <div className="space-y-2">
          <p className="font-semibold">Focus mode</p>
          <p className="text-sm">
            {focus
              ? "Quiet until " + new Date(prefs.focusUntil).toLocaleTimeString()
              : "App alerts enabled"}
          </p>
          {[25, 60, 0].map((n) => (
            <button
              key={n}
              disabled={save.isPending}
              className="btn btn-sm mr-2"
              onClick={() =>
                save.mutate({
                  focusUntil: n
                    ? new Date(Date.now() + n * 60000).toISOString()
                    : null,
                })
              }
            >
              {n ? n + " minutes" : "End focus"}
            </button>
          ))}
        </div>
        {friends.data?.length > 0 && (
          <details>
            <summary className="cursor-pointer text-sm">
              Allow these contacts during focus
            </summary>
            {friends.data.map((f) => (
              <label
                className="mt-2 flex items-center gap-2 text-sm"
                key={f._id}
              >
                <input
                  type="checkbox"
                  checked={prefs.allowFocusFrom?.includes(f._id) || false}
                  disabled={save.isPending}
                  onChange={(e) =>
                    save.mutate({
                      allowFocusFrom: e.target.checked
                        ? [...(prefs.allowFocusFrom || []), f._id]
                        : (prefs.allowFocusFrom || []).filter(
                            (id) => id !== f._id,
                          ),
                    })
                  }
                />
                {f.fullName}
              </label>
            ))}
          </details>
        )}
        {authUser.blocked?.length > 0 && (
          <div>
            <h2 className="font-semibold">Blocked profiles</h2>
            {authUser.blocked.map((id) => (
              <div key={id} className="flex items-center gap-2 text-sm">
                {id}
                <ProfileSafety id={id} blocked />
              </div>
            ))}
          </div>
        )}
      </div>
      <AccountSettings />
    </Section>
  );
}
