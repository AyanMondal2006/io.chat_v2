import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// Optional local development server. Never start Java on hosted deployments.
export async function startLocalLanguageTool() {
  const directory = process.env.LANGUAGETOOL_LOCAL_DIR;
  if (
    process.env.NODE_ENV !== "development" ||
    !directory ||
    process.env.LANGUAGETOOL_URL !== "http://127.0.0.1:8081/v2/check"
  )
    return;
  const cwd = resolve(
    fileURLToPath(new URL("../../", import.meta.url)),
    directory,
  );
  if (!existsSync(join(cwd, "languagetool-server.jar"))) {
    console.warn(
      "Local LanguageTool not installed. Basic English checks are available.",
    );
    return;
  }
  try {
    // A separate instance may already be running during a backend restart.
    const response = await fetch("http://127.0.0.1:8081/v2/languages", {
      signal: AbortSignal.timeout(1500),
      redirect: "error",
    });
    await response.body?.cancel();
    return;
  } catch {
    // No local listener yet.
  }
  const child = spawn(
    "java",
    [
      "-Xmx512m",
      "-cp",
      "languagetool-server.jar",
      "org.languagetool.server.HTTPServer",
      "--port",
      "8081",
    ],
    {
      cwd,
      windowsHide: true,
      stdio: "ignore",
      env: Object.fromEntries(
        Object.entries(process.env).filter(([key]) =>
          /^(path|java_home|home|userprofile|systemroot|temp|tmp|lang)$/i.test(
            key,
          ),
        ),
      ),
    },
  );
  const stop = () => child.kill();
  child.once("error", () =>
    console.warn("Unable to launch Java for LanguageTool."),
  );
  child.once("close", (code) => {
    process.removeListener("exit", stop);
    if (code)
      console.warn(
        "Local LanguageTool stopped. Basic English checks are available.",
      );
  });
  process.once("exit", stop);
  child.unref();
}
