import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import auth from "./routes/auth.route.js";
import users from "./routes/user.route.js";
import account from "./routes/account.route.js";
import profile from "./routes/profile.route.js";
import communities from "./routes/community.route.js";
import workspace from "./routes/workspace.route.js";
import news from "./routes/news.route.js";
import ai from "./routes/ai.route.js";
import chat from "./routes/chat.route.js";

export const app = express();
app.disable("x-powered-by");
if (process.env.TRUST_PROXY_HOPS)
  app.set("trust proxy", Number(process.env.TRUST_PROXY_HOPS));
// Only the canonical frontend can make credentialed browser requests to this deployment.
const hostedApi = process.env.RENDER_EXTERNAL_HOSTNAME === "io-chat-v2.onrender.com";
const origins = hostedApi
  ? new Set(["https://io-chat-v2.vercel.app"])
  : new Set(
      [
        process.env.CLIENT_URL,
        process.env.FRONTEND_URL,
        ...(process.env.TRUSTED_ORIGINS || "").split(","),
      ]
        .filter(Boolean)
        .map((value) => new URL(value.trim()).origin),
    );
app.use((req, res, next) => {
  const origin = req.get("origin");
  const devOrigin =
    !hostedApi &&
    process.env.NODE_ENV !== "production" &&
    /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin);
  if (origin && !devOrigin && !origins.has(origin))
    return res.status(403).json({ message: "Origin is not allowed." });
  res.set({
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Cache-Control": "private, no-store",
  });
  next();
});
app.use(cors({ origin: true, credentials: true }));
app.use(cookieParser());
app.use("/api", profile);
app.use(express.json({ limit: "64kb" }));
app.use(["/api/auth", "/auth"], auth);
app.use(["/api/users", "/users"], users);
app.use("/api/account", account);
app.use("/api/communities", communities);
app.use("/api/workspace", workspace);
app.use("/api/news", news);
app.use("/api/ai", ai);
app.use(["/api/chat", "/chat"], chat);
app.get("/api/health", (req, res) =>
  res.json({ status: "ok", message: "io.chat API is healthy" }),
);
app.use("/api", (req, res) =>
  res.status(404).json({ message: "Unknown API route." }),
);
const dist = fileURLToPath(new URL("../../frontend/dist/", import.meta.url));
if (process.env.NODE_ENV === "production" && existsSync(dist)) {
  app.use(express.static(dist));
  app.get("/{*path}", (req, res) => res.sendFile("index.html", { root: dist }));
} else {
  app.get("/", (req, res) => res.json({ status: "ok", name: "io.chat API" }));
}
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  const status =
    error.status ||
    (["CastError", "ValidationError"].includes(error.name) ? 400 : 500);
  res
    .status(status)
    .json({
      message:
        status >= 500
          ? "Service unavailable. Please try again."
          : "Invalid request.",
    });
});
