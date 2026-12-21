import { Link } from "react-router";
import { Bell, Menu, MoonStar } from "lucide-react";
import ThemeSelector from "./ThemeSelector.jsx";
import BrandLogo from "./BrandLogo.jsx";
import useAuthUser from "../hooks/useAuthUser.js";
import useFocus from "../hooks/useFocus.js";

export default function Navbar({
  onToggleSidebar,
  showSidebarToggle,
  expanded,
  open,
  compact = false,
}) {
  const { authUser } = useAuthUser();
  const focus = useFocus(authUser?.preferences?.focusUntil);

  const button = compact
    ? "btn btn-circle btn-ghost btn-sm"
    : "btn btn-square btn-ghost";
  const toggle = showSidebarToggle && (
    <>
      <button
        className={button + " lg:hidden"}
        aria-label="Open navigation"
        aria-controls="mobile-navigation"
        aria-expanded={open}
        onClick={onToggleSidebar}
      >
        <Menu size={21} />
      </button>
      <button
        className={button + " hidden lg:inline-flex"}
        aria-label="Toggle sidebar"
        aria-controls="desktop-navigation"
        aria-expanded={expanded}
        onClick={onToggleSidebar}
      >
        <Menu size={21} />
      </button>
    </>
  );
  if (compact) return toggle;
  return (
    <header className="z-20 flex h-16 shrink-0 items-center justify-between gap-2 border-b border-base-300/80 bg-base-100/90 px-3 backdrop-blur-md sm:px-5">
      <div className="flex items-center gap-3">
        {toggle}
        <span className="lg:hidden">
          <BrandLogo size="md" />
        </span>
      </div>
      <div className="flex items-center gap-1.5">
        {focus && (
          <Link
            to="/settings"
            className="hidden items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary sm:inline-flex"
            title="Focus mode is active"
          >
            <MoonStar size={13} />
            Focus active
          </Link>
        )}
        <Link
          to="/notifications"
          aria-label="Notifications"
          className="btn btn-square btn-ghost btn-sm size-10"
        >
          <Bell size={20} />
        </Link>
        <ThemeSelector />
      </div>
    </header>
  );
}
