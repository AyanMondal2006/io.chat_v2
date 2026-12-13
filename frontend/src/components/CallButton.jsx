import { LoaderCircle, VideoIcon } from "lucide-react";

function CallButton({ handleVideoCall, isLoading = false }) {
  return (
    <button
      type="button"
      onClick={handleVideoCall}
      disabled={isLoading}
      title={isLoading ? "Sending call link..." : "Start video call"}
      aria-label={isLoading ? "Sending call link" : "Start video call"}
      className="btn btn-circle btn-ghost btn-sm size-10"
    >
      {isLoading ? (
        <LoaderCircle className="h-5 w-5 animate-spin" />
      ) : (
        <VideoIcon size={22} />
      )}
    </button>
  );
}

export default CallButton;

