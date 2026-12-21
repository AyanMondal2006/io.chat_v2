import "dotenv/config";
import { startDeletionWorker } from "./lib/deletions.js";
import { connectDB } from "./lib/db.js";
import User from "./models/User.js";
import mongoose from "mongoose";
import { startLocalLanguageTool } from "./services/localLanguageTool.js";

try {
  if (!process.env.MONGO_URI || !process.env.JWT_SECRET_KEY)
    throw new Error("Set MONGO_URI and JWT_SECRET_KEY.");
  // Load the routes and provider SDKs while MongoDB connects.
  const [, { app }] = await Promise.all([connectDB(), import("./app.js")]);
  await User.init();
  startDeletionWorker();
  void startLocalLanguageTool();
  const port = process.env.PORT || 5001;
  app.listen(port, "0.0.0.0", () =>
    console.log(
      "io.chat listening on port",
      port,
      "after",
      Math.round(process.uptime() * 1000),
      "ms",
    ),
  );
} catch (error) {
  console.error(
    "Startup failed. Check database connectivity and required environment variables.",
    error.name,
  );
  process.exitCode = 1;
  await mongoose.disconnect();
}
