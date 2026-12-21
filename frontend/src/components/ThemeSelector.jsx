import { Check, PaletteIcon } from "lucide-react";
import { useThemeStore } from "../store/useThemeStore";
import { THEMES } from "../constants";

const ThemeSelector = () => {
  const { theme, setTheme } = useThemeStore();

  return (
    <div className="dropdown dropdown-end">
      <button
        type="button"
        aria-label="Choose color theme"
        tabIndex={0}
        className="btn btn-ghost btn-circle btn-sm size-10"
      >
        <PaletteIcon className="size-5" />
      </button>

      <div
        tabIndex={0}
        className="dropdown-content z-50 mt-2 max-h-96 w-[min(21rem,calc(100vw-1.5rem))] overflow-y-auto rounded-2xl border border-base-content/15 bg-base-100/95 p-3 shadow-2xl backdrop-blur-xl"
      >
        <div className="mb-2 flex items-center justify-between px-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-base-content/60">
            Color Theme ({THEMES.length})
          </span>
          <span className="badge badge-primary badge-xs">{theme}</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {THEMES.map((themeOption) => {
            const active = theme === themeOption.name;
            return (
              <button
                key={themeOption.name}
                type="button"
                className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-colors ${
                  active
                    ? "border-primary/40 bg-primary/15 text-primary"
                    : "border-transparent hover:border-base-content/10 hover:bg-base-200"
                }`}
                onClick={() => setTheme(themeOption.name)}
              >
                <div className="flex shrink-0 -space-x-1">
                  {themeOption.colors.slice(0, 3).map((color, i) => (
                    <span
                      key={i}
                      className="size-2.5 rounded-full ring-1 ring-base-100"
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
                <span className="min-w-0 flex-1 truncate text-xs font-medium">
                  {themeOption.label}
                </span>
                {active && <Check size={13} className="shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default ThemeSelector;
