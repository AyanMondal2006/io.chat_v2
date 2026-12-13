import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import ContactAlerts from "./ContactAlerts.jsx";
import TaskReminders from "./TaskReminders.jsx";
import useFocus from "../hooks/useFocus.js";
import useAuthUser from "../hooks/useAuthUser.js";
import Sidebar from "./Sidebar.jsx";
import Navbar from "./Navbar.jsx";

export default function Layout({
  children,
  showSidebar = false,
  compact = false,
}) {
  const { authUser } = useAuthUser();
  const quiet = useFocus(authUser?.preferences?.focusUntil);
  const [fullSidebar, setFullSidebar] = useState(true);
  const [chatSidebar, setChatSidebar] = useState(false);
  const expanded = compact ? chatSidebar : fullSidebar;
  const [open, setOpen] = useState(false);
  const dialog = useRef(null);
  const opener = useRef(null);
  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const close = () => dialog.current?.close();
    const resize = () => {
      if (media.matches) close();
    };
    media.addEventListener("change", resize);
    window.addEventListener("popstate", close);
    return () => {
      media.removeEventListener("change", resize);
      window.removeEventListener("popstate", close);
    };
  }, []);
  function closeDrawer() {
    const node = dialog.current;
    if (!node?.open || node.dataset.closing) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      node.close();
      return;
    }
    node.dataset.closing = "true";
    const animation = node.animate(
      [{ transform: "translateX(0)" }, { transform: "translateX(-100%)" }],
      { duration: 150, easing: "ease-in" },
    );
    animation.finished
      .then(() => {
        if (node.open && node.dataset.closing) node.close();
        delete node.dataset.closing;
      })
      .catch(() => {
        delete node.dataset.closing;
      });
  }
  function toggle(event) {
    if (window.matchMedia("(min-width: 1024px)").matches) {
      if (compact) setChatSidebar(!expanded);
      else setFullSidebar(!expanded);
    } else {
      opener.current = event.currentTarget;
      delete dialog.current.dataset.closing;
      dialog.current.showModal();
      setOpen(true);
    }
  }
  const navbar = (
    <Navbar
      onToggleSidebar={toggle}
      expanded={expanded}
      open={open}
      showSidebarToggle={showSidebar}
      compact={compact}
    />
  );
  return (
    <div className="flex h-dvh overflow-hidden bg-base-200 text-base-content">
      {showSidebar && (
        <>
          <div id="desktop-navigation" className="hidden shrink-0 lg:flex">
            <Sidebar expanded={expanded} />
          </div>
          <dialog
            ref={dialog}
            id="mobile-navigation"
            className="mobile-drawer"
            aria-label="Main navigation"
            onCancel={(event) => {
              event.preventDefault();
              closeDrawer();
            }}
            onClose={() => {
              if (!dialog.current?.open) {
                setOpen(false);
                opener.current?.focus({ preventScroll: true });
              }
            }}
            onClick={(event) => {
              if (event.target.closest("a[href]")) dialog.current.close();
              else if (event.target === dialog.current) closeDrawer();
            }}
          >
            <div className="relative flex h-full">
              <button
                type="button"
                autoFocus
                aria-label="Close navigation"
                className="btn btn-circle btn-ghost absolute right-2 top-3 z-10"
                onClick={closeDrawer}
              >
                <X size={20} />
              </button>
              <Sidebar expanded />
            </div>
          </dialog>
        </>
      )}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {!compact && navbar}
        <ContactAlerts key={authUser._id} user={authUser} quiet={quiet} />
        <TaskReminders quiet={quiet} />
        <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {compact ? children(navbar) : children}
        </main>
      </div>
    </div>
  );
}
