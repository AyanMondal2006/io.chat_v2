import {
  Compass,
  Languages,
  MoonStar,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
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
    <Section
      eyebrow="Preferences & privacy"
      title="Settings"
      subtitle="Control translation defaults, AI learning history, focus hours, and your account archive."
    >
      {/* Language & Translation */}
      <div className="panel space-y-4">
        <div className="flex items-center gap-2.5 border-b border-base-300/70 pb-3">
          <span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary">
            <Languages size={18} />
          </span>
          <div>
            <h2 className="font-bold">Language & Translation</h2>
            <p className="text-xs text-base-content/65">
              Choose your target language and translation behavior.
            </p>
          </div>
        </div>

        <label className="field max-w-sm">
          Translation language
          <select
            className="select select-bordered rounded-xl"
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
          <p role="status" className="text-sm">
            {errorMessage(catalog.error)}{" "}
            <button className="link" onClick={() => catalog.refetch()}>
              Retry
            </button>
          </p>
        )}

        <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-base-300/70 bg-base-200/40 p-3 text-sm">
          <span>
            Automatically send received messages to the configured translation
            providers
          </span>
          <input
            type="checkbox"
            className="toggle toggle-primary"
            disabled={save.isPending}
            checked={!!prefs.autoTranslate}
            onChange={(e) => save.mutate({ autoTranslate: e.target.checked })}
          />
        </label>
      </div>

      {/* AI, Grammar & Safety */}
      <div className="panel space-y-3">
        <div className="flex items-center gap-2.5 border-b border-base-300/70 pb-3">
          <span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary">
            <Sparkles size={18} />
          </span>
          <div>
            <h2 className="font-bold">AI, Grammar & Bandwidth</h2>
            <p className="text-xs text-base-content/65">
              Opt-in intelligence, local safety scanning, and data-saver rules.
            </p>
          </div>
        </div>

        {Object.entries({
          learnHistory:
            "Save accepted grammar corrections to my private Language Studio",
          privacyHints:
            "Show private-number, unusual link and possible scam hints in messages and drafts",
          lowBandwidth:
            "Reduce news images, unread refreshes and incoming video resolution",
        }).map(([key, label]) => (
          <label
            key={key}
            className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-base-300/70 bg-base-200/40 p-3 text-sm"
          >
            <span>{label}</span>
            <input
              type="checkbox"
              className="toggle toggle-primary"
              disabled={save.isPending}
              checked={!!prefs[key]}
              onChange={(e) => save.mutate({ [key]: e.target.checked })}
            />
          </label>
        ))}
      </div>

      {/* Discovery & Communication */}
      <div className="panel space-y-4">
        <div className="flex items-center gap-2.5 border-b border-base-300/70 pb-3">
          <span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary">
            <Compass size={18} />
          </span>
          <div>
            <h2 className="font-bold">Discovery & Goals</h2>
            <p className="text-xs text-base-content/65">
              Tune how new language partners discover and connect with you.
            </p>
          </div>
        </div>

        <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-base-300/70 bg-base-200/40 p-3 text-sm">
          <span>Show my profile in partner discovery</span>
          <input
            type="checkbox"
            className="toggle toggle-primary"
            checked={prefs.discoverable !== false}
            disabled={save.isPending}
            onChange={(e) => save.mutate({ discoverable: e.target.checked })}
          />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          {[
            [
              "learningGoal",
              "Learning goal",
              ["fluency", "work", "study", "travel"],
            ],
            [
              "contactMode",
              "Communication preference",
              ["chat", "call", "both"],
            ],
          ].map(([key, label, options]) => (
            <label key={key} className="field">
              {label}
              <select
                className="select select-bordered rounded-xl capitalize"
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
        </div>
      </div>

      {/* Focus Mode */}
      <div className="panel space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-base-300/70 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary">
              <MoonStar size={18} />
            </span>
            <div>
              <h2 className="font-bold">Focus mode</h2>
              <p className="text-xs text-base-content/65">
                {focus
                  ? "Quiet until " +
                    new Date(prefs.focusUntil).toLocaleTimeString()
                  : "App alerts enabled"}
              </p>
            </div>
          </div>
          <span
            className={`badge ${focus ? "badge-primary" : "badge-ghost"}`}
          >
            {focus ? "Active" : "Off"}
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {[25, 60, 0].map((n) => (
            <button
              key={n}
              disabled={save.isPending}
              className={`btn btn-sm rounded-full ${
                n ? "btn-outline" : "btn-ghost"
              }`}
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
          <details className="rounded-xl border border-base-300/80 bg-base-200/40 p-3">
            <summary className="cursor-pointer text-sm font-medium">
              Allow these contacts during focus
            </summary>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {friends.data.map((f) => (
                <label
                  className="flex cursor-pointer items-center gap-2 text-sm"
                  key={f._id}
                >
                  <input
                    type="checkbox"
                    className="checkbox checkbox-primary checkbox-xs"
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
            </div>
          </details>
        )}
      </div>

      {authUser.blocked?.length > 0 && (
        <div className="panel space-y-3">
          <h2 className="flex items-center gap-2 font-bold">
            <ShieldAlert size={17} className="text-warning" />
            Blocked profiles
          </h2>
          {authUser.blocked.map((id) => (
            <div
              key={id}
              className="flex items-center justify-between gap-2 rounded-xl bg-base-200/60 px-3 py-2 text-sm"
            >
              <span className="font-mono text-xs">{id}</span>
              <ProfileSafety id={id} blocked />
            </div>
          ))}
        </div>
      )}

      <AccountSettings />
    </Section>
  );
}
