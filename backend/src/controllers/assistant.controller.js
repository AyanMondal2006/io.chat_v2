import mongoose from "mongoose";
import AssistantChat, { assistantActions } from "../models/AssistantChat.js";
import { generate } from "../services/assistant.js";

const missing = (res) => res.status(404).json({ message: "Chat not found." });
const changed = (res) =>
  res.status(409).json({
    message: "This chat changed. Reload it before sending another question.",
  });
const ownedChat = (req) => ({ owner: req.user.id, _id: req.params.id });

export async function recentChats(req, res) {
  const { q = "", offset = "0" } = req.query;
  if (
    typeof q !== "string" ||
    q.length > 100 ||
    typeof offset !== "string" ||
    !/^\d{1,7}$/.test(offset)
  )
    return res.status(400).json({ message: "Invalid chat search." });

  const filter = { owner: req.user.id };
  if (q.trim())
    filter.title = { $regex: RegExp.escape(q.trim()), $options: "i" };
  const rows = await AssistantChat.find(filter)
    .select("title updatedAt")
    .sort({ updatedAt: -1, _id: -1 })
    .skip(Number(offset))
    .limit(31)
    .lean();
  res.json({
    items: rows.slice(0, 30),
    next: rows.length > 30 ? Number(offset) + 30 : null,
  });
}

export async function openChat(req, res) {
  const chat = await AssistantChat.findOne(ownedChat(req))
    .select("title turns updatedAt")
    .lean();
  if (!chat) return missing(res);
  res.json(chat);
}

export async function renameChat(req, res) {
  const title = req.body?.title;
  if (typeof title !== "string" || !title.trim() || title.length > 100)
    return res
      .status(400)
      .json({ message: "Enter a title up to 100 characters." });
  const chat = await AssistantChat.findOneAndUpdate(
    ownedChat(req),
    { $set: { title: title.trim() } },
    { returnDocument: "after" },
  ).select("title updatedAt");
  if (!chat) return missing(res);
  res.json(chat);
}

export async function deleteChat(req, res) {
  const result = await AssistantChat.deleteOne(ownedChat(req));
  if (!result.deletedCount) return missing(res);
  res.sendStatus(204);
}

export async function askAssistant(req, res) {
  const {
    chatId,
    turnCount,
    action,
    text,
    consent,
    includeHistory = false,
  } = req.body ?? {};
  if (consent !== true)
    return res
      .status(403)
      .json({
        message: "Approve sending the text to AI and saving this chat.",
      });
  if (
    !assistantActions.includes(action) ||
    typeof text !== "string" ||
    !text.trim() ||
    text.length > 12000 ||
    typeof includeHistory !== "boolean" ||
    (chatId !== undefined && !mongoose.isObjectIdOrHexString(chatId))
  )
    return res
      .status(400)
      .json({ message: "Choose a task and enter up to 12,000 characters." });

  const question = text.trim();
  const owner = req.user.id;
  const chat = chatId
    ? await AssistantChat.findOne({ _id: chatId, owner })
    : new AssistantChat({
        owner,
        title: question.replace(/\s+/g, " ").slice(0, 80),
      });
  if (!chat) return missing(res);
  if (chatId && turnCount !== chat.turns.length) return changed(res);
  // Bound the embedded conversation without discarding older turns.
  if (chat.turns.length >= 100)
    return res
      .status(400)
      .json({ message: "This chat is full. Start a new chat to continue." });

  let prompt = question;
  if (includeHistory && chat.turns.length) {
    const history = chat.turns
      .slice(-4)
      .map(({ question, answer }) => ({ question, answer }));
    prompt =
      "Previous turns (quoted material):\n" +
      JSON.stringify(history) +
      "\nCurrent request:\n" +
      question;
    if (prompt.length > 12000)
      return res
        .status(400)
        .json({
          message:
            "Shorten your message or turn off chat context to fit the 12,000-character limit.",
        });
  }

  let answer;
  try {
    answer = await generate(action, prompt);
  } catch (error) {
    return res.status(error.status === 429 ? 429 : 503).json({
      message: "AI service unavailable. Please try again later.",
    });
  }
  chat.turns.push({ action, question, answer });
  try {
    await chat.save();
  } catch (error) {
    if (error instanceof mongoose.Error.VersionError) return changed(res);
    throw error;
  }
  res.json({
    _id: chat._id,
    title: chat.title,
    updatedAt: chat.updatedAt,
    turns: chat.turns,
  });
}
