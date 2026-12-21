import express from "express";
import { protectRoute } from "../middleware/auth.middleware.js";
import { getStreamToken } from "../controllers/chat.controller.js";
import {
  translateMessage,
  supportedLanguages,
} from "../controllers/translation.controller.js";
import { correctEnglish } from "../controllers/correction.controller.js";
import { limitRequests } from "../middleware/limits.js";
const providerLimit = limitRequests(40);
import { transcribeVoice } from "../services/voice.js";
import { friendship, provision } from "../services/conversations.js";
import { streamClient } from "../lib/stream.js";
const router = express.Router();

router.post(
  "/conversations/:peer",
  protectRoute,
  limitRequests(30),
  async (req, res) => {
    const kind = req.body?.kind || "chat";
    if (!["chat", "call"].includes(kind))
      return res.status(400).json({ message: "Invalid conversation type." });
    const peer = await friendship(req.user, req.params.peer);
    if (!peer)
      return res
        .status(403)
        .json({ message: "This conversation requires a mutual friendship." });
    try {
      res.json({ id: await provision(req.user, peer, kind) });
    } catch (error) {
      console.error("Conversation setup failed", {
        kind,
        status: error.response?.status ?? error.status,
        code: error.code,
      });
      res.status(503).json({
        message:
          kind === "call"
            ? "The server couldn’t prepare the video call. Please retry shortly."
            : "Communication service unavailable.",
      });
    }
  },
);
router.post(
  "/voice-transcript",
  protectRoute,
  limitRequests(4),
  async (req, res) => {
    const { messageId, consent } = req.body || {};
    if (consent !== true)
      return res
        .status(403)
        .json({ message: "Consent is required for transcription." });
    if (
      typeof messageId !== "string" ||
      !/^[a-zA-Z0-9_-]{1,128}$/.test(messageId)
    )
      return res.status(400).json({ message: "Invalid message ID." });
    if (
      !process.env.AI_TRANSCRIPTION_MODEL ||
      !process.env.AI_BASE_URL ||
      !process.env.VOICE_MEDIA_ORIGINS
    )
      return res
        .status(503)
        .json({ message: "Voice transcription is not configured." });
    try {
      const { message } = await streamClient().getMessage(messageId);
      const ids = message.cid?.replace(/^messaging:/, "").split("-") || [];
      if (
        message.deleted_at ||
        message.user?.id !== req.user.id ||
        !ids.includes(req.user.id) ||
        ids.length !== 2 ||
        !(await friendship(
          req.user,
          ids.find((id) => id !== req.user.id),
        ))
      )
        return res
          .status(403)
          .json({
            message:
              "Transcription is available for your own voice notes in an active conversation.",
          });
      const attachment = message.attachments?.find(
        (a) => a.type === "voiceRecording",
      );
      if (!attachment)
        return res
          .status(422)
          .json({ message: "Voice recording unavailable." });
      res.json({ text: await transcribeVoice(attachment) });
    } catch (error) {
      const status = [413, 422].includes(error.status) ? error.status : 503;
      res
        .status(status)
        .json({
          message:
            status === 503
              ? "Transcription temporarily unavailable."
              : error.message,
        });
    }
  },
);
router.get("/unread", protectRoute, limitRequests(30), async (req, res) => {
  try {
    const data = await streamClient().getUnreadCount(req.user.id);
    res.json({
      channels: (data.channels || []).map((c) => ({
        id: c.channel_id,
        unread: c.unread_count,
      })),
    });
  } catch {
    res.status(503).json({ message: "Unread counts unavailable." });
  }
});
router.get("/token", protectRoute, getStreamToken);
router.get("/languages", protectRoute, supportedLanguages);
router.post("/translate", protectRoute, providerLimit, translateMessage);
router.post("/correct", protectRoute, providerLimit, correctEnglish);

export default router;
