import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Camera, Check, Upload } from "lucide-react";
import useAuthUser from "../hooks/useAuthUser.js";
import ProfileAvatar from "../components/ProfileAvatar.jsx";
import { api, errorMessage } from "../lib/workspace.js";

function readPhoto(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () =>
      reject(new Error("Couldn't read this picture. Choose it again."));
    reader.readAsDataURL(file);
  });
}

export default function ProfilePage() {
  const { authUser } = useAuthUser();
  const client = useQueryClient();
  const [draft, setDraft] = useState({});
  const [photo, setPhoto] = useState(undefined);
  const [fileError, setFileError] = useState("");
  const picker = useRef(null);
  useEffect(
    () => () => {
      if (photo?.url) URL.revokeObjectURL(photo.url);
    },
    [photo],
  );

  const fullName = draft.fullName ?? authUser.fullName;
  const username = draft.username ?? authUser.username ?? "";
  const bio = draft.bio ?? authUser.bio ?? "";
  const preview = photo === undefined ? authUser.profilePic : photo?.url;
  const changes = Object.fromEntries(
    Object.entries(draft).filter(
      ([key, value]) => value !== (authUser[key] || ""),
    ),
  );
  const dirty = Object.keys(changes).length > 0 || photo !== undefined;
  function clearDraft() {
    setDraft({});
    setPhoto(undefined);
    setFileError("");
  }

  const save = useMutation({
    mutationFn: async () => {
      if (photo !== undefined)
        changes.photo = photo ? await readPhoto(photo.file) : null;
      return api("patch", "/account/profile", changes);
    },
    onSuccess: async (data) => {
      await client.cancelQueries({ queryKey: ["authUser"], exact: true });
      client.setQueryData(["authUser"], (previous) =>
        previous?.user?._id === data.user._id
          ? { ...previous, user: data.user }
          : previous,
      );
      clearDraft();
    },
  });

  function edit(key, value) {
    save.reset();
    setDraft((old) => ({ ...old, [key]: value }));
  }

  function choose(event) {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    save.reset();
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      !file.size ||
      file.size > 5 * 1024 * 1024
    ) {
      setPhoto(undefined);
      setFileError("Choose a JPEG, PNG, or WebP picture up to 5 MB.");
      return;
    }
    setFileError("");
    setPhoto({ file, url: URL.createObjectURL(file) });
  }

  return (
    <section className="mx-auto w-full max-w-2xl px-4 py-6 sm:px-8 sm:py-10">
      <h1 className="mb-5 text-3xl font-bold tracking-tight">Edit profile</h1>
      <form
        className="overflow-hidden rounded-2xl border border-base-300 bg-base-100 shadow-sm"
        onSubmit={(event) => {
          event.preventDefault();
          if (dirty && !save.isPending) save.mutate();
        }}
      >
        <fieldset disabled={save.isPending} className="min-w-0">
          <div className="flex flex-wrap items-center gap-4 border-b border-base-300 bg-gradient-to-br from-primary/10 via-base-100 to-base-100 p-5 sm:p-7">
            <button
              type="button"
              aria-label="Change profile picture"
              onClick={() => picker.current?.click()}
              className="group relative rounded-full focus-visible:outline-primary"
            >
              <ProfileAvatar
                src={preview}
                name={fullName}
                className="size-20 text-2xl ring-4 ring-base-100 sm:size-24"
              />
              <span className="absolute bottom-0 right-0 grid size-7 place-items-center rounded-full border-2 border-base-100 bg-primary text-primary-content motion-safe:transition-transform motion-safe:group-hover:scale-110">
                <Camera size={14} />
              </span>
            </button>
            <div className="min-w-0 flex-1">
              <h2 className="font-semibold">Profile picture</h2>
              <p className="mt-1 text-xs text-base-content/70">
                JPEG, PNG, or WebP · Up to 5 MB
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn btn-sm btn-outline"
                  onClick={() => picker.current?.click()}
                >
                  <Upload size={14} />
                  Choose photo
                </button>
                {preview && (
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    onClick={() => {
                      save.reset();
                      setFileError("");
                      setPhoto(authUser.profilePic ? null : undefined);
                    }}
                  >
                    Remove photo
                  </button>
                )}
              </div>
              <input
                ref={picker}
                type="file"
                aria-label="Profile picture file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={choose}
              />
              <p className="mt-2 text-xs text-base-content/70">
                Anyone with your picture link can view it.
              </p>
              {fileError && (
                <p role="alert" className="mt-2 text-sm text-error">
                  {fileError}
                </p>
              )}
            </div>
          </div>
          <div className="grid gap-5 p-5 sm:p-7">
            <label className="grid gap-2" htmlFor="profile-name">
              <span className="text-sm font-semibold">Display name</span>
              <input
                id="profile-name"
                className="input input-bordered w-full"
                autoComplete="name"
                required
                maxLength={120}
                value={fullName}
                onChange={(event) => edit("fullName", event.target.value)}
              />
            </label>
            <div className="grid gap-2">
              <label
                className="text-sm font-semibold"
                htmlFor="profile-username"
              >
                Username
              </label>
              <div className="input input-bordered flex items-center gap-1.5 focus-within:outline">
                <span aria-hidden="true" className="text-base-content/60">
                  @
                </span>
                <input
                  id="profile-username"
                  className="min-w-0 grow bg-transparent"
                  aria-describedby="username-help"
                  autoCapitalize="none"
                  spellCheck={false}
                  autoComplete="username"
                  pattern="[A-Za-z0-9_]{3,30}"
                  maxLength={30}
                  value={username}
                  onChange={(event) => edit("username", event.target.value)}
                />
              </div>
              <p id="username-help" className="text-xs text-base-content/70">
                Optional. Use 3–30 letters, numbers, or underscores.
              </p>
            </div>
            <div className="grid gap-2">
              <label htmlFor="profile-bio" className="text-sm font-semibold">
                Bio
              </label>
              <textarea
                id="profile-bio"
                className="textarea textarea-bordered min-h-24 w-full text-base"
                rows={3}
                maxLength={1000}
                placeholder="What would you like people to know about you?"
                value={bio}
                onChange={(event) => edit("bio", event.target.value)}
              />
              <span className="justify-self-end text-xs tabular-nums text-base-content/70">
                {bio.length} / 1,000
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-base-300 px-5 py-4 sm:px-7">
            {save.isError && (
              <p role="alert" className="w-full text-sm text-error">
                {save.error?.isAxiosError
                  ? errorMessage(save.error)
                  : save.error.message}
              </p>
            )}
            {save.isSuccess && (
              <p
                role="status"
                className="mr-auto flex items-center gap-2 text-sm"
              >
                <Check size={16} />
                {save.data.warning || "Profile saved."}
              </p>
            )}
            {dirty && (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  save.reset();
                  clearDraft();
                }}
              >
                Discard changes
              </button>
            )}
            <button
              type="submit"
              className="btn btn-primary"
              disabled={!dirty || !fullName.trim()}
            >
              {save.isPending ? "Saving…" : "Save changes"}
            </button>
          </div>
        </fieldset>
      </form>
    </section>
  );
}
