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

const sections = [
  ["/chat", "Chats", MessageCircle],
  ["/calls", "Calls", Phone],
  ["/", "Friends", Users],
  ["/news", "News Feed", Newspaper],
  ["/community", "Community", MessagesSquare],
  ["/assistant", "AI Assistant", Sparkles],
  ["/studio", "Language Studio", BookOpen],
  ["/saved", "Saved Messages", Bookmark],
  ["/notifications", "Notifications", Bell],
  ["/settings", "Settings", Settings],
];

export default function Sidebar({ expanded }) {
  const { authUser } = useAuthUser();
  const { logoutMutation, isPending } = useLogout();
  return (
    <aside className={`side-panel ${expanded ? "w-64" : "w-[76px]"}`}>
      <div className="flex h-16 shrink-0 items-center px-4">
        <BrandLogo size="md" collapsed={!expanded} />
      </div>
      <nav
        aria-label="Sections"
        className="flex-1 space-y-1 overflow-y-auto px-3 py-5"
      >
        {sections.map(([path, label, Icon]) => (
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
            <Icon size={20} />
            {expanded && label}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-base-300 p-3">
        <NavLink
          to="/profile"
          aria-label="Edit profile"
          title="Edit profile"
          className={({ isActive }) =>
            `group mb-1 flex min-h-11 items-center gap-3 rounded-xl py-2 hover:bg-base-200 focus-visible:outline-primary ${isActive ? "nav-active" : ""} ${expanded ? "px-2" : "justify-center"}`
          }
        >
          <ProfileAvatar
            src={authUser?.profilePic}
            name={authUser?.fullName}
            className="size-9 text-sm"
          />
          {expanded && (
            <>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">
                  {authUser?.fullName}
                </span>
                <span className="block truncate text-xs text-base-content/70">
                  {authUser?.username
                    ? "@" + authUser.username
                    : "Edit profile"}
                </span>
              </span>
              <Pencil
                size={15}
                className="shrink-0 text-base-content/60 group-hover:text-primary"
              />
            </>
          )}
        </NavLink>
        <button
          className="nav-item w-full"
          aria-label="Log out"
          onClick={() => logoutMutation()}
          disabled={isPending}
        >
          <LogOut size={18} />
          {expanded && "Log out"}
        </button>
      </div>
    </aside>
  );
}
