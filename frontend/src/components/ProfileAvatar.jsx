import { useState } from "react";
import { UserRound } from "lucide-react";

export default function ProfileAvatar({ src, name, className = "" }) {
  const [failed, setFailed] = useState(null);
  const words = (name || "").trim().split(/\s+/).filter(Boolean);
  const initials = [words[0], words.length > 1 && words.at(-1)]
    .filter(Boolean)
    .map((word) => Array.from(word)[0])
    .join("")
    .toLocaleUpperCase();
  return (
    <span
      aria-hidden="true"
      className={`inline-grid shrink-0 place-items-center overflow-hidden rounded-full bg-primary/10 font-semibold text-primary ${className}`}
    >
      {src && failed !== src ? (
        <img
          src={src}
          alt=""
          onError={() => setFailed(src)}
          className="size-full object-cover"
        />
      ) : (
        initials || <UserRound size={20} />
      )}
    </span>
  );
}
