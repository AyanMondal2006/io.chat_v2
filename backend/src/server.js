import "dotenv/config";
import { startDeletionWorker } from "./lib/deletions.js";
import { connectDB } from "./lib/db.js";
import User from "./models/User.js";
import { app } from "./app.js";

try {
  if (!process.env.MONGO_URI || !process.env.JWT_SECRET_KEY)
    throw new Error("Set MONGO_URI and JWT_SECRET_KEY.");
  await connectDB();
  await User.init();
  startDeletionWorker();
  const port = process.env.PORT || 5001;
  app.listen(port, "0.0.0.0", () =>
    console.log("io.chat listening on port", port),
  );
} catch (error) {
  console.error(
    "Startup failed. Check database connectivity and required environment variables.",
    error.name,
  );
  process.exitCode = 1;
}
