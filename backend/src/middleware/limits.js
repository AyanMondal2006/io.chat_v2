export function limitRequests(max, windowMs = 60_000) {
  const windows = new Map();
  let nextSweep = 0;
  return (req, res, next) => {
    const key = req.user?.id || req.ip;
    const now = Date.now();
    if (now >= nextSweep) {
      for (const [id, entry] of windows)
        if (entry.until <= now) windows.delete(id);
      nextSweep = now + windowMs;
    }
    let entry = windows.get(key);
    if (!entry || entry.until <= now) {
      if (windows.size >= 50_000)
        return res
          .status(503)
          .json({ message: "Service busy. Try again shortly." });
      entry = { count: 0, until: now + windowMs };
      windows.set(key, entry);
    }
    if (++entry.count > max) {
      res.set("Retry-After", String(Math.ceil((entry.until - now) / 1000)));
      return res
        .status(429)
        .json({
          message: "Too many requests. Please wait before trying again.",
        });
    }
    next();
  };
}
