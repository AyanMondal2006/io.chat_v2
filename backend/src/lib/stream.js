import "dotenv/config";
import jwt from "jsonwebtoken";
import { StreamChat } from "stream-chat";

export function streamClient() {
  const { STREAM_API_KEY, STREAM_API_SECRET } = process.env;
  if (!STREAM_API_KEY || !STREAM_API_SECRET) {
    throw Object.assign(new Error("Chat service is not configured."), {
      status: 503,
    });
  }
  return StreamChat.getInstance(STREAM_API_KEY, STREAM_API_SECRET, {
    timeout: 8000,
    disableCache: true,
    baseURL: process.env.STREAM_CHAT_BASE_URL,
  });
}

export function upsertStreamUser(userData) {
  return streamClient().upsertUser(userData);
}

export function generateStreamToken(userId) {
  return streamClient().createToken(
    String(userId),
    Math.floor(Date.now() / 1000) + 3600,
  );
}

export function generateVideoServerToken() {
  // Stream rejects future iat values. Allow a small clock difference while
  // keeping the token's total lifetime bounded to two minutes.
  const iat = Math.floor(Date.now() / 1000) - 15;
  return jwt.sign({ server: true, iat }, process.env.STREAM_API_SECRET, {
    algorithm: "HS256",
    expiresIn: "2m",
  });
}
