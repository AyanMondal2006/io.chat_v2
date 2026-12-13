import { Link } from "react-router";
import { Bell, Menu } from "lucide-react";
import ThemeSelector from "./ThemeSelector.jsx";
import BrandLogo from "./BrandLogo.jsx";

export default function Navbar({
  onToggleSidebar,
  showSidebarToggle,
  expanded,
  open,
  compact = false,
}) {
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
    <header className="z-20 flex h-16 shrink-0 items-center justify-between gap-2 border-b border-base-300 bg-base-100 px-3 sm:px-5">
      <div className="flex items-center gap-3">
        {toggle}
        <span className="lg:hidden">
          <BrandLogo size="md" />
        </span>
      </div>
      <div className="flex items-center gap-2">
        <Link
          to="/notifications"
          aria-label="Notifications"
          className="btn btn-square btn-ghost"
        >
          <Bell size={20} />
        </Link>
        <ThemeSelector />
      </div>
    </header>
  );
}
