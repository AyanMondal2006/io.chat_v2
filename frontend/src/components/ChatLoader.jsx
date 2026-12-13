import { Link } from "react-router";

export default function ChatLoader() {
  return (
    <div
      role="status"
      className="flex h-full flex-col items-center justify-center gap-3 text-sm"
    >
      <span className="loading loading-spinner text-primary" />
      Connecting to chat…
      <Link className="link min-[840px]:hidden" to="/chat">
        Back to chats
      </Link>
    </div>
  );
}
