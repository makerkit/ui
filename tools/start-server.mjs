import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { root, run } from "./shared.mjs";

// Nitro evaluates production-only environment checks on the first request.
export async function checkStartServer(
  web,
  port,
  env,
  entityOnly = false,
  propertiesOnly = false,
  editorOnly = false,
  timelineOnly = false,
) {
  const origin = "http://127.0.0.1:" + port;
  const child = spawn(process.execPath, ["--env-file=.env", ".output/server/index.mjs"], {
    cwd: web,
    stdio: "inherit",
    env: { ...process.env, ...env, HOST: "127.0.0.1", PORT: String(port) },
  });
  const exited = once(child, "exit");
  try {
    const deadline = Date.now() + 30000;
    let response;
    while (!response) {
      try {
        response = await fetch(
          origin +
            (timelineOnly
              ? "/timeline"
              : editorOnly
                ? "/editor"
                : propertiesOnly
                  ? "/properties"
                  : entityOnly
                    ? "/entity-picker"
                    : "/kanban"),
          {
            signal: AbortSignal.timeout(15000),
          },
        );
      } catch (error) {
        if (
          child.exitCode !== null ||
          Date.now() >= deadline ||
          error.cause?.code !== "ECONNREFUSED"
        )
          throw error;
        await delay(250);
      }
    }
    assert.equal(response.status, 200);
    assert.match(
      await response.text(),
      timelineOnly
        ? /Renewal history/
        : editorOnly
          ? /Launch notes/
          : propertiesOnly
            ? /INV-1042/
            : entityOnly
              ? /Acme Studio/
              : /Fjord Labs/,
    );
    run(
      root,
      "pnpm",
      [
        "test:browser",
        timelineOnly
          ? "timeline.spec.ts"
          : editorOnly
            ? "editor.spec.ts"
            : propertiesOnly
              ? "properties.spec.ts"
              : entityOnly
                ? "entity-picker.spec.ts"
                : "board.spec.ts",
        "-g",
        timelineOnly
          ? "standalone timeline"
          : editorOnly
            ? "independent editor"
            : propertiesOnly
              ? "invoice review"
              : entityOnly
                ? "keyboard, draft"
                : "selects filter recruiters",
        "--output=test-results/production-" + port,
      ],
      {
        BOARD_URL: origin,
        TIMELINE_ONLY: timelineOnly ? "1" : "0",
        EDITOR_ONLY: editorOnly ? "1" : "0",
        PROPERTIES_ONLY: propertiesOnly ? "1" : "0",
        CUSTOM: "1",
      },
    );
  } finally {
    child.kill();
    await exited;
  }
}
