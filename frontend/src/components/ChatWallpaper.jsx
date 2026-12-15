import { useRef, useState } from "react";
import { Check, Image as ImageIcon, RotateCcw, Upload, X } from "lucide-react";
import {
  backgrounds,
  defaultWallpaper,
  wallpaperKey,
  wallpaperPhoto,
  wallpaperStyle,
} from "../lib/wallpaper.js";

export default function ChatWallpaper({ userId, value, onSave }) {
  const dialog = useRef(null);
  const upload = useRef(null);
  const [draft, setDraft] = useState(value);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function open() {
    setDraft(value);
    setError("");
    dialog.current.showModal();
  }

  async function choosePhoto(event) {
    const file = event.target.files[0];
    if (!file) return;
    event.target.value = "";
    setBusy(true);
    setError("");
    try {
      const photo = await wallpaperPhoto(file);
      setDraft({ name: "Photo", photo, pattern: false, dim: 25 });
    } catch {
      setError("Choose a valid JPEG, PNG or WebP file up to 10 MB.");
    } finally {
      setBusy(false);
    }
  }

  function apply() {
    try {
      const key = wallpaperKey(userId);
      if (draft.name === "Default" && draft.pattern && !draft.dim)
        localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(draft));
    } catch {
      setError(
        "Can't save this wallpaper. Check available browser storage or try a smaller image.",
      );
      return;
    }
    onSave(draft);
    dialog.current.close();
  }

  return (
    <>
      <button
        className="btn btn-ghost btn-circle btn-sm size-10"
        onClick={open}
        title="Chat wallpaper"
        aria-label="Chat wallpaper"
      >
        <ImageIcon size={19} />
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="wallpaper-heading"
        className="modal"
      >
        <div className="modal-box max-w-md space-y-4 p-4 text-base-content sm:p-6">
          <div className="flex items-center justify-between">
            <h2 id="wallpaper-heading" className="text-lg font-semibold">
              Chat wallpaper
            </h2>
            <button
              className="btn btn-circle btn-ghost btn-sm"
              aria-label="Close wallpaper"
              onClick={() => dialog.current.close()}
            >
              <X size={18} />
            </button>
          </div>
          <div
            className="wallpaper-preview"
            style={wallpaperStyle(draft)}
            aria-hidden="true"
          >
            <span>How was your day?</span>
            <span>Great! How about yours?</span>
          </div>
          <fieldset disabled={busy} className="min-w-0 space-y-4">
            <div className="grid grid-cols-3 gap-2">
              {Object.entries(backgrounds).map(([name, background]) => (
                <button
                  key={name}
                  aria-pressed={draft.name === name}
                  className="wallpaper-option"
                  onClick={() => {
                    setError("");
                    setDraft({ name, pattern: draft.pattern, dim: draft.dim });
                  }}
                >
                  <span style={{ background }}>
                    {name === draft.name && (
                      <Check
                        size={18}
                        className="rounded-full bg-primary p-0.5 text-primary-content"
                      />
                    )}
                  </span>
                  {name}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="btn btn-outline btn-sm flex-1 flex-nowrap">
                <input
                  type="color"
                  aria-label="Wallpaper color"
                  className="size-5 cursor-pointer"
                  value={draft.color || "#496399"}
                  onChange={(e) =>
                    setDraft({
                      name: "Color",
                      color: e.target.value,
                      dim: draft.dim,
                      pattern: draft.pattern,
                    })
                  }
                />
                Color
              </label>
              <input
                hidden
                type="file"
                aria-label="Wallpaper image"
                accept="image/jpeg,image/png,image/webp"
                ref={upload}
                onChange={choosePhoto}
              />
              <button
                className="btn btn-outline btn-sm flex-1 flex-nowrap"
                onClick={() => upload.current.click()}
              >
                <Upload size={15} /> {busy ? "Loading…" : "Photo"}
              </button>
            </div>
            <label className="flex items-center justify-between text-sm">
              Show doodles
              <input
                type="checkbox"
                className="toggle toggle-primary toggle-sm"
                checked={draft.pattern}
                onChange={(event) =>
                  setDraft({ ...draft, pattern: event.target.checked })
                }
              />
            </label>
            <label className="flex items-center gap-4 text-sm">
              Dim
              <input
                type="range"
                className="range range-primary range-xs min-w-0 flex-1"
                min={0}
                max={80}
                step={5}
                value={draft.dim}
                onChange={(e) =>
                  setDraft({ ...draft, dim: Number(e.target.value) })
                }
              />
              <span className="w-9 text-right">{draft.dim}%</span>
            </label>
          </fieldset>
          <p className="text-xs opacity-75">
            Applies to all your chats in this browser. Photos stay on this
            device.
          </p>
          {error && (
            <p role="alert" className="text-sm text-error">
              {error}
            </p>
          )}
          <div className="flex items-center justify-between">
            <button
              className="btn btn-sm btn-ghost"
              disabled={busy}
              onClick={() => {
                setDraft(defaultWallpaper);
                setError("");
              }}
            >
              <RotateCcw size={15} /> Reset
            </button>
            <button
              className="btn btn-primary btn-sm"
              disabled={busy}
              onClick={apply}
            >
              Apply wallpaper
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
