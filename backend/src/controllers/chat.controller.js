import { generateStreamToken } from "../lib/stream.js";

export async function getStreamToken(req, res) {
  try {
    const token = generateStreamToken(req.user.id);
    // Pair the token with the public app key even if the frontend build is stale.
    res.status(200).json({ token, apiKey: process.env.STREAM_API_KEY });
  } catch (error) {
    console.log("Error in getStreamToken controller", error.message);
    res
      .status(error.status || 503)
      .json({ message: "Chat credentials are temporarily unavailable." });
  }
}
