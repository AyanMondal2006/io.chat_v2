import {
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { CheckSquare, CircleX } from "lucide-react";
import { useNavigate } from "react-router";
import { MessageSelection } from "../lib/messageSelection.js";
import { wallpaperStyle } from "../lib/wallpaper.js";

// Message rows span the full width, including the empty space beside a bubble.
const controls = [
  ".str-chat__message-bubble",
  ".str-chat__message-options",
  ".str-chat__message-metadata",
  ".str-chat__message-reactions-host",
  ".str-chat__date-separator-date",
  ".chat-extra",
  "a",
  "button",
  "input",
  "textarea",
  "audio",
  "video",
  "img",
  "[role=button]",
  "[role=menu]",
].join(",");

export default function ChatSurface({ children, photo }) {
  const { selected, start } = useContext(MessageSelection);
  const navigate = useNavigate();
  const surface = useRef(null);
  const menu = useRef(null);
  const dismissing = useRef(false);
  const [point, setPoint] = useState(null);

  useLayoutEffect(() => {
    if (!point) return;
    const box = menu.current;
    const area = surface.current;
    box.style.left =
      Math.max(8, Math.min(point.x, area.clientWidth - box.offsetWidth - 8)) +
      "px";
    box.style.top =
      Math.max(8, Math.min(point.y, area.clientHeight - box.offsetHeight - 8)) +
      "px";
    box.firstElementChild.focus({ preventScroll: true });
  }, [point]);

  useEffect(() => {
    if (!point) return;
    const dismiss = () => setPoint(null);
    const outside = (event) => {
      if (!menu.current?.contains(event.target)) dismiss();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    window.addEventListener("resize", dismiss);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      window.removeEventListener("resize", dismiss);
    };
  }, [point]);

  function open(event) {
    if (event.type === "click" && dismissing.current) return;
    if (
      selected ||
      !surface.current.contains(event.target) ||
      event.target.closest(controls)
    )
      return;
    if (window.getSelection()?.toString()) return;
    event.preventDefault();
    const rect = surface.current.getBoundingClientRect();
    setPoint(
      event.type === "keydown"
        ? { x: rect.width / 2, y: rect.height / 2 }
        : { x: event.clientX - rect.left, y: event.clientY - rect.top },
    );
  }

  return (
    <div
      ref={surface}
      className="chat-surface"
      data-photo={!!photo}
      style={photo ? wallpaperStyle(photo) : undefined}
      role="group"
      aria-label="Chat background"
      aria-haspopup="menu"
      aria-expanded={!!point}
      tabIndex={0}
      onPointerDownCapture={() => {
        dismissing.current = !!point;
      }}
      onClick={open}
      onContextMenu={open}
      onScrollCapture={() => {
        if (point) setPoint(null);
      }}
      onKeyDown={(event) => {
        if (
          event.target === event.currentTarget &&
          ["Enter", " ", "ContextMenu"].includes(event.key)
        )
          open(event);
      }}
    >
      {children}
      {point && (
        <div
          ref={menu}
          role="menu"
          aria-label="Chat actions"
          className="chat-surface-menu"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              setPoint(null);
              surface.current.focus({ preventScroll: true });
            } else if (["ArrowDown", "ArrowUp"].includes(event.key)) {
              event.preventDefault();
              const box = menu.current;
              (event.target === box.firstElementChild
                ? box.lastElementChild
                : box.firstElementChild
              ).focus();
            }
          }}
        >
          <button
            role="menuitem"
            onClick={() => {
              setPoint(null);
              start();
            }}
          >
            <CheckSquare size={18} /> Select messages
          </button>
          <button
            role="menuitem"
            onClick={() => navigate("/chat", { replace: true })}
          >
            <CircleX size={18} /> Close chat
          </button>
        </div>
      )}
    </div>
  );
}
