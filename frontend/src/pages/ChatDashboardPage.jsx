import { lazy, Suspense, useState } from "react";
import { Link, useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  Search,
  SquarePen,
  Star,
  UserRoundPlus,
} from "lucide-react";
import useAuthUser from "../hooks/useAuthUser.js";
import {
  channelId,
  useChatPreviews,
  useChatRoom,
  useChatSession,
} from "../hooks/useChatSession.js";
import { getUserFriends } from "../lib/api.js";
import { api, errorMessage } from "../lib/workspace.js";
import ProfileAvatar from "../components/ProfileAvatar.jsx";
import ThemeSelector from "../components/ThemeSelector.jsx";
import ChatLoader from "../components/ChatLoader.jsx";
import ChatWallpaper from "../components/ChatWallpaper.jsx";
import { loadWallpaper, wallpaperStyle } from "../lib/wallpaper.js";
import "./chat.css";

const ChatPage = lazy(() => import("./ChatPage.jsx"));

function previewTime(time) {
  const date = new Date(time);
  const today = new Date();
  if (date.toDateString() === today.toDateString()) {
    return date.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
  }
  today.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Yesterday";
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

function readFavorites(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function ChatList({ navigation, previews, user, friends, selected }) {
  const [term, setTerm] = useState("");
  const [filter, setFilter] = useState("All");
  const [picking, setPicking] = useState(false);
  const favoritesKey = "iochat-favorites:" + user._id;
  const [favorites, setFavorites] = useState(() => readFavorites(favoritesKey));
  const counts = useQuery({
    queryKey: ["unread", user._id],
    queryFn: () => api("get", "/chat/unread"),
    enabled: !!friends.data?.length,
    staleTime: 30000,
    refetchInterval: user.preferences?.lowBandwidth ? false : 60000,
    retry: false,
  });

  const unreadById = new Map(
    counts.data?.channels?.map((c) => [c.id, c.unread]),
  );
  const needle = term.trim().toLowerCase();
  const list = (friends.data || []).map((friend) => {
    const id = channelId(user._id, friend._id);
    return {
      friend,
      unread: unreadById.get(id) || 0,
      favorite: favorites.includes(friend._id),
      last: previews[id],
    };
  });
  const unreadChats = list.filter((row) => row.unread > 0).length;
  const rows = list
    .filter(
      ({ friend, unread, favorite, last }) =>
        (picking || !last?.hidden) &&
        (picking ||
          filter === "All" ||
          (filter === "Unread" ? unread : favorite)) &&
        [friend.fullName, friend.nativeLanguage, friend.learningLanguage].some(
          (value) => value?.toLowerCase().includes(needle),
        ),
    )
    .sort(
      (a, b) =>
        (!picking &&
          ((b.last?.time || 0) - (a.last?.time || 0) || b.unread - a.unread)) ||
        a.friend.fullName.localeCompare(b.friend.fullName),
    );

  function toggleFavorite(id) {
    const next = favorites.includes(id)
      ? favorites.filter((item) => item !== id)
      : [...favorites, id];
    setFavorites(next);
    try {
      localStorage.setItem(favoritesKey, JSON.stringify(next));
    } catch {
      // Favorites still work for this session if storage is unavailable.
    }
  }

  function switchPicker(open) {
    setPicking(open);
    setTerm("");
    setFilter("All");
  }

  return (
    <section className="chat-list" aria-label="Conversations">
      <header className="flex h-[4.5rem] shrink-0 items-center gap-2 px-4">
        {picking ? (
          <button
            className="btn btn-circle btn-ghost btn-sm"
            aria-label="Back to chats"
            onClick={() => switchPicker(false)}
          >
            <ArrowLeft size={20} />
          </button>
        ) : (
          navigation
        )}
        <h1 className="flex-1 text-2xl font-bold tracking-tight">
          {picking ? "New chat" : "Chats"}
        </h1>
        {!picking && (
          <>
            <ThemeSelector />
            <button
              className="btn btn-circle btn-primary btn-sm size-9"
              title="New chat"
              aria-label="New chat"
              onClick={() => switchPicker(true)}
            >
              <SquarePen size={17} />
            </button>
          </>
        )}
      </header>
      <label className="chat-search">
        <Search size={17} />
        <input
          type="search"
          className="min-w-0 flex-1 bg-transparent outline-none"
          placeholder={picking ? "Search friends" : "Search names or languages"}
          aria-label="Search conversations"
          value={term}
          onChange={(event) => setTerm(event.target.value)}
        />
      </label>
      {picking ? (
        <Link
          className="mx-4 mt-3 flex items-center gap-3 rounded-lg p-3 text-sm font-semibold text-primary hover:bg-primary/10"
          to="/"
        >
          <UserRoundPlus size={19} /> Find a partner
        </Link>
      ) : (
        <div
          className="chat-filters"
          role="group"
          aria-label="Filter conversations"
        >
          {["All", "Unread", "Favorites"].map((name) => (
            <button
              key={name}
              aria-pressed={filter === name}
              onClick={() => setFilter(name)}
            >
              {name}
              {name === "Unread" && unreadChats > 0 && " " + unreadChats}
            </button>
          ))}
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-3">
        {friends.isLoading ? (
          <div aria-label="Loading conversations" className="space-y-2 p-2">
            {[1, 2, 3].map((n) => (
              <div key={n} className="skeleton h-16" />
            ))}
          </div>
        ) : friends.isError ? (
          <div role="alert" className="p-5 text-sm">
            {errorMessage(friends.error)}{" "}
            <button className="link" onClick={() => friends.refetch()}>
              Retry
            </button>
          </div>
        ) : !rows.length ? (
          <div className="px-4 py-10 text-center text-sm" role="status">
            {!list.length ? (
              <>
                <p>Add a friend to start a conversation.</p>
                {!picking && (
                  <Link to="/" className="btn btn-primary btn-sm mt-4">
                    Find a partner
                  </Link>
                )}
              </>
            ) : needle ? (
              "No matching conversations."
            ) : filter === "Unread" ? (
              counts.isError ? (
                "Unread counts unavailable."
              ) : counts.isLoading ? (
                "Checking messages…"
              ) : (
                "You're all caught up."
              )
            ) : (
              "Star a chat to see it here."
            )}
          </div>
        ) : (
          rows.map(({ friend, unread, favorite, last }) => {
            const languages = [friend.nativeLanguage, friend.learningLanguage]
              .filter(Boolean)
              .join(" · ");
            return (
              <div
                key={friend._id}
                className="chat-row"
                data-active={selected === friend._id}
              >
                <Link
                  to={"/chat/" + friend._id}
                  aria-current={selected === friend._id ? "page" : undefined}
                  onClick={() => {
                    if (picking) switchPicker(false);
                  }}
                >
                  <ProfileAvatar
                    src={friend.profilePic}
                    name={friend.fullName}
                    className="size-12"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="flex-1 truncate font-semibold">
                        {friend.fullName}
                      </span>
                      {!picking && !!last?.time && (
                        <time
                          className={unread ? "text-primary" : "opacity-65"}
                          dateTime={new Date(last.time).toISOString()}
                        >
                          {previewTime(last.time)}
                        </time>
                      )}
                    </div>
                    <div className="mt-1 flex items-center gap-2 pr-7 text-sm">
                      {!picking && last ? (
                        <span
                          className={
                            unread
                              ? "truncate font-medium"
                              : "truncate opacity-70"
                          }
                        >
                          {last.from === user._id && "You: "}
                          {last.text}
                        </span>
                      ) : (
                        <span className="truncate capitalize opacity-70">
                          {languages || "Start chatting"}
                        </span>
                      )}
                      {!picking && unread > 0 && (
                        <span
                          className="chat-count"
                          aria-label={unread + " unread messages"}
                        >
                          {unread}
                        </span>
                      )}
                    </div>
                  </div>
                </Link>
                {!picking && (
                  <button
                    className="chat-star"
                    aria-label={"Favorite " + friend.fullName}
                    title={
                      favorite ? "Remove from favorites" : "Add to favorites"
                    }
                    aria-pressed={favorite}
                    onClick={() => toggleFavorite(friend._id)}
                  >
                    <Star size={15} fill={favorite ? "currentColor" : "none"} />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}

export default function ChatDashboardPage({ navigation }) {
  const { id } = useParams();
  const { authUser } = useAuthUser();
  const [wallpaper, setWallpaper] = useState(() => loadWallpaper(authUser._id));
  const photo = wallpaper.name === "Photo" ? wallpaper : null;
  const friends = useQuery({ queryKey: ["friends"], queryFn: getUserFriends });
  const room = useChatRoom(authUser._id, id);
  const session = useChatSession(
    authUser,
    !!id || (!!friends.data?.length && !authUser.preferences?.lowBandwidth),
  );
  const { previews, onHistoryChange, onDeleted } = useChatPreviews(
    session.client,
    authUser._id,
    friends.data,
    authUser.preferences?.lowBandwidth,
  );
  return (
    <div className="chat-workspace" data-open={!!id}>
      <ChatList
        navigation={navigation}
        previews={previews}
        user={authUser}
        friends={friends}
        selected={id}
      />
      <section
        className="chat-room"
        aria-label="Conversation"
        style={id && !photo ? wallpaperStyle(wallpaper) : undefined}
      >
        {id ? (
          <Suspense fallback={<ChatLoader />}>
            <ChatPage
              key={id}
              targetUserId={id}
              room={room}
              photo={photo}
              session={session}
              onHistoryChange={onHistoryChange}
              onDeleted={onDeleted}
              wallpaperControl={
                <ChatWallpaper
                  userId={authUser._id}
                  value={wallpaper}
                  onSave={setWallpaper}
                />
              }
            />
          </Suspense>
        ) : (
          <div className="chat-welcome">
            <img src="/chat-welcome.svg" width="260" height="176" alt="" />
            <h2 className="mt-4 text-3xl font-bold tracking-tight">
              Your messages
            </h2>
            <p className="mt-2 text-sm opacity-75">
              Choose a chat to start a conversation.
            </p>
            <Link
              to="/"
              className="btn btn-primary mt-6 gap-2 rounded-full px-5"
            >
              <UserRoundPlus size={18} /> Find a partner
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
