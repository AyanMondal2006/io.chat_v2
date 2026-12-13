import { useEffect, useState } from "react";
import { useCallStateHooks } from "@stream-io/video-react-sdk";

export default function CallToolbar() {
  const {
    useCallSession,
    useLocalParticipant,
    useCameraState,
    useMicrophoneState,
    useCallCallingState,
  } = useCallStateHooks();
  const session = useCallSession(),
    participant = useLocalParticipant(),
    camera = useCameraState(),
    microphone = useMicrophoneState(),
    state = useCallCallingState();
  const [now, setNow] = useState(Date.now),
    [error, setError] = useState("");
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.max(
    0,
    Math.floor((now - Date.parse(session?.started_at)) / 1000),
  );
  const quality =
    ["Unknown", "Poor", "Good", "Excellent"][participant?.connectionQuality] ||
    "Unknown";
  async function select(manager, id) {
    try {
      await manager.select(id);
      setError("");
    } catch {
      setError("Device unavailable. Check browser permissions.");
    }
  }
  async function picture() {
    try {
      if (document.pictureInPictureElement)
        await document.exitPictureInPicture();
      else {
        const video = Array.from(
          document.querySelectorAll(".str-video__participant-view video"),
        ).find((v) => v.readyState >= 2);
        if (!video) throw new Error();
        await video.requestPictureInPicture();
      }
      setError("");
    } catch {
      setError(
        "Picture-in-picture requires a playing video and browser support.",
      );
    }
  }
  return (
    <div className="panel space-y-2">
      <div className="flex flex-wrap gap-3 text-sm">
        <span>{state}</span>
        <span>Connection · {quality}</span>
        {Number.isFinite(seconds) && (
          <span>
            Duration · {Math.floor(seconds / 60)}m {seconds % 60}s
          </span>
        )}
      </div>
      <details>
        <summary className="cursor-pointer text-sm">
          Devices and display
        </summary>
        <div className="mt-2 flex flex-wrap gap-2">
          {[
            [camera, camera.camera, "Camera"],
            [microphone, microphone.microphone, "Microphone"],
          ].map(([device, manager, label]) => (
            <label key={label} className="field">
              {label}
              <select
                className="select select-bordered select-sm"
                value={device.selectedDevice || ""}
                onChange={(e) => select(manager, e.target.value)}
              >
                <option value="" disabled>
                  Default device
                </option>
                {device.devices.map((d, i) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label || label + " " + (i + 1)}
                  </option>
                ))}
              </select>
            </label>
          ))}
          {document.pictureInPictureEnabled && (
            <button className="btn btn-sm" onClick={picture}>
              Picture-in-picture
            </button>
          )}
        </div>
      </details>
      {error && <p role="status">{error}</p>}
    </div>
  );
}
