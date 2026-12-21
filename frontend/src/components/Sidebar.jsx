import { NavLink } from "react-router";
import {
  Bell,
  Users,
  MessageCircle,
  LogOut,
  Sparkles,
  Settings,
  Phone,
  Newspaper,
  BookOpen,
  Bookmark,
  MessagesSquare,
  Pencil,
} from "lucide-react";
import useAuthUser from "../hooks/useAuthUser.js";
import useLogout from "../hooks/useLogout.js";
import BrandLogo from "./BrandLogo.jsx";
import ProfileAvatar from "./ProfileAvatar.jsx";

const groups = [
  {
    label: "Connect",
    items: [
      ["/chat", "Chats", MessageCircle],
      ["/calls", "Calls", Phone],
      ["/", "Friends", Users],
      ["/community", "Community", MessagesSquare],
    ],
  },
  {
    label: "Learn & Explore",
    items: [
      ["/assistant", "AI Assistant", Sparkles],
      ["/studio", "Language Studio", BookOpen],
      ["/news", "News Feed", Newspaper],
    ],
  },
  {
    label: "Workspace",
    items: [
      ["/saved", "Saved Messages", Bookmark],
      ["/notifications", "Notifications", Bell],
      ["/settings", "Settings", Settings],
    ],
  },
];

export default function Sidebar({ expanded }) {
  const { authUser } = useAuthUser();
  const { logoutMutation, isPending } = useLogout();
  return (
    <aside className={`side-panel ${expanded ? "w-64" : "w-[76px]"}`}>
      <div className="flex h-16 shrink-0 items-center border-b border-base-300/60 px-4">
        <BrandLogo size="md" collapsed={!expanded} />
      </div>
      <nav
        aria-label="Sections"
        className="flex-1 space-y-4 overflow-y-auto px-3 py-4"
      >
        {groups.map((group) => (
          <div key={group.label} className="space-y-1">
            {expanded && (
              <p
                aria-hidden="true"
                className="px-3 pb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-base-content/45"
              >
                {group.label}
              </p>
            )}
            {group.items.map(([path, label, Icon]) => (
              <NavLink
                key={path}
                to={path}
                end={path === "/"}
                aria-label={label}
                title={label}
                className={({ isActive }) =>
                  `nav-item ${isActive ? "nav-active" : ""} ${expanded ? "" : "justify-center"}`
                }
              >
                <Icon size={20} className="shrink-0" />
                {expanded && <span className="truncate">{label}</span>}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <div className="border-t border-base-300/80 p-3">
        <NavLink
          to="/profile"
          aria-label="Edit profile"
          title="Edit profile"
          className={({ isActive }) =>
            `group mb-1.5 flex min-h-11 items-center gap-3 rounded-xl py-2 transition-colors hover:bg-base-200 focus-visible:outline-primary ${isActive ? "nav-active" : ""} ${expanded ? "px-2.5" : "justify-center"}`
          }
        >
          <ProfileAvatar
            src={authUser?.profilePic}
            name={authUser?.fullName}
            className="size-9 text-sm ring-2 ring-base-300 transition group-hover:ring-primary/40"
          />
          {expanded && (
            <>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">
                  {authUser?.fullName}
                </span>
                <span className="block truncate text-xs text-base-content/65">
                  {authUser?.username
                    ? "@" + authUser.username
                    : "Edit profile"}
                </span>
              </span>
              <Pencil
                size={15}
                className="shrink-0 text-base-content/55 transition-colors group-hover:text-primary"
              />
            </>
          )}
        </NavLink>
        <button
          className={`nav-item w-full text-base-content/75 hover:bg-error/10 hover:text-error ${expanded ? "" : "justify-center"}`}
          aria-label="Log out"
          onClick={() => logoutMutation()}
          disabled={isPending}
        >
          <LogOut size={18} className="shrink-0" />
          {expanded && "Log out"}
        </button>
      </div>
    </aside>
  );
}
