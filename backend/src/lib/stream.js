import "dotenv/config";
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
