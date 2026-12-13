import { useState, useEffect } from "react";

export default function useFocus(until) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const delay = Date.parse(until) - Date.now();
    if (Number.isFinite(delay)) {
      const timer = setTimeout(
        () => setNow(Date.now()),
        Math.max(0, Math.min(delay + 1, 2147483647)),
      );
      return () => clearTimeout(timer);
    }
  }, [until]);
  return Date.parse(until) > now;
}
