import { useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router";
import {
  StreamVideo,
  StreamVideoClient,
  StreamCall,
  ToggleAudioPublishingButton,
  ToggleVideoPublishingButton,
  ScreenShareButton,
  CancelCallButton,
  ReactionsButton,
  SpeakerLayout,
  StreamTheme,
  CallingState,
  useCallStateHooks,
} from "@stream-io/video-react-sdk";
import "@stream-io/video-react-sdk/dist/css/styles.css";
import { ArrowLeft, Maximize2, PhoneOff, RefreshCw } from "lucide-react";
import CallCaptions from "../components/CallCaptions.jsx";
import CallToolbar from "../components/CallToolbar.jsx";
import BrandLogo from "../components/BrandLogo.jsx";
import useAuthUser from "../hooks/useAuthUser.js";
import { getStreamToken } from "../lib/api.js";
import { api } from "../lib/workspace.js";
import { callPeer, joinCallSession } from "../lib/callSession.js";

function CallContent({ target }) {
  const { useCallCallingState } = useCallStateHooks();
  if (useCallCallingState() === CallingState.LEFT)
    return <Navigate replace to="/chat" />;
  return (
    <StreamTheme>
      <div className="space-y-3">
        <CallToolbar />
        {import.meta.env.VITE_ENABLE_CALL_CAPTIONS === "true" && (
          <CallCaptions target={target} />
        )}
        <div className="overflow-hidden rounded-2xl border border-base-300 bg-base-200/50">
          <SpeakerLayout />
        </div>
        <div className="str-video__call-controls rounded-2xl border border-base-300 bg-base-200/70 p-2">
          <ToggleAudioPublishingButton />
          <ToggleVideoPublishingButton />
          <ScreenShareButton />
          <ReactionsButton />
          <CancelCallButton />
        </div>
      </div>
    </StreamTheme>
  );
}

export default function CallPage() {
  const { id } = useParams();
  const { authUser } = useAuthUser();
  const [session, setSession] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const dataSaver = !!authUser.preferences?.lowBandwidth;
  const { _id: userId, fullName, profilePic } = authUser;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let sessionToClose;
    async function connect() {
      let stage = "link";
      try {
        const peer = callPeer(id, userId);
        stage = "room";
        const room = await api(
          "post",
          "/chat/conversations/" + peer,
          { kind: "call" },
          { signal },
        );
        if (signal.aborted) return;
        if (room.id !== id) throw new Error("Invalid call ID");
        stage = "token";
        const { token } = await getStreamToken();
        if (signal.aborted) return;
        stage = "join";
        const client = new StreamVideoClient({
          apiKey: import.meta.env.VITE_STREAM_API_KEY,
          user: { id: userId, name: fullName, image: profilePic },
          token,
          tokenProvider: async () => (await getStreamToken()).token,
        });
        sessionToClose = await joinCallSession(client, id, dataSaver, signal);
        if (signal.aborted) {
          await sessionToClose.close();
          return;
        }
        void api("post", "/workspace/entries", {
          kind: "call",
          text: "Joined call " + id,
          reference: id + ":" + Date.now(),
        }).catch(() => {});
        setSession({ id, client, call: sessionToClose.call, attempt });
      } catch (error) {
        if (signal.aborted) return;
        const messages = {
          link: "This call link is invalid for your account.",
          room: "Couldn’t set up the video call. Please retry.",
          token: "Couldn’t sign you in to the video service. Please retry.",
          join: "Couldn’t join the video call. Check your connection and retry.",
        };
        let message = messages[stage];
        if (stage === "room" || stage === "token") {
          message = error?.response?.data?.message || message;
        } else if (stage === "join" && error?.name === "NotAllowedError") {
          message =
            "Allow camera and microphone access in your browser, then retry.";
        }
        setSession({ id, attempt, error: message });
      }
    }
    void connect();
    return () => {
      controller.abort();
      void sessionToClose?.close().catch(() => {});
    };
  }, [id, userId, fullName, profilePic, attempt, dataSaver]);

  return (
    <main className="flex min-h-dvh flex-col bg-base-100 p-3 sm:p-5">
      <header className="mx-auto mb-4 flex w-full max-w-6xl items-center justify-between gap-3 rounded-2xl border border-base-300 bg-base-200/60 px-4 py-2.5">
        <BrandLogo size="sm" to="/chat" />
        <div className="flex items-center gap-2">
          <Link to="/chat" className="btn btn-ghost btn-sm rounded-xl">
            <ArrowLeft size={16} />
            Back to chats
          </Link>
          {document.fullscreenEnabled && (
            <button
              className="btn btn-ghost btn-sm rounded-xl"
              onClick={() =>
                (document.fullscreenElement
                  ? document.exitFullscreen()
                  : document.documentElement.requestFullscreen()
                ).catch(() => {})
              }
            >
              <Maximize2 size={15} />
              Toggle full screen
            </button>
          )}
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center">
        {session?.id !== id || session?.attempt !== attempt ? (
          <div
            role="status"
            className="mx-auto flex w-full max-w-md flex-col items-center gap-3 rounded-3xl border border-base-300 bg-base-200/50 p-8 text-center"
          >
            <span className="loading loading-spinner loading-md text-primary" />
            <p className="font-medium">Connecting to call…</p>
          </div>
        ) : session.error ? (
          <div
            role="alert"
            className="mx-auto w-full max-w-md space-y-4 rounded-3xl border border-error/25 bg-base-200/60 p-8 text-center shadow-sm"
          >
            <div className="mx-auto grid size-12 place-items-center rounded-full bg-error/10 text-error">
              <PhoneOff size={22} />
            </div>
            <p className="text-sm font-medium">{session.error}</p>
            <button
              className="btn btn-primary rounded-xl"
              onClick={() => setAttempt((n) => n + 1)}
            >
              <RefreshCw size={15} />
              Retry call
            </button>
          </div>
        ) : (
          <StreamVideo client={session.client}>
            <StreamCall call={session.call}>
              <CallContent target={authUser.preferences?.language || "hi"} />
            </StreamCall>
          </StreamVideo>
        )}
      </div>
    </main>
  );
}
