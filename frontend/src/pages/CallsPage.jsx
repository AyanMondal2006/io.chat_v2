import { Link } from "react-router";
import { MessageCircle, Video } from "lucide-react";
import Section from "../components/Section.jsx";
import EntryList from "../components/EntryList.jsx";

export default function CallsPage() {
  return (
    <Section
      eyebrow="Video communication"
      title="Calls"
      subtitle="History of your 1-on-1 video sessions with quick rejoin links."
      actions={
        <Link to="/chat" className="btn btn-primary btn-sm rounded-full">
          <MessageCircle size={15} />
          Start from Chats
        </Link>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-base-300 bg-base-200/50 px-5 py-4 text-sm">
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
            <Video size={19} />
          </span>
          <div>
            <p className="font-semibold">HD 1-on-1 Video Calls</p>
            <p className="text-xs text-base-content/65">
              Open any friend conversation and tap the video icon to share a
              private room link.
            </p>
          </div>
        </div>
        <Link to="/" className="btn btn-ghost btn-sm rounded-xl">
          Find partners
        </Link>
      </div>
      <EntryList
        kind="call"
        empty="Your joined calls will appear here. Start a call from a conversation."
      />
    </Section>
  );
}
