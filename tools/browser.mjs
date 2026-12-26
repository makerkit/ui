import { connect } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import { root, run } from "./shared.mjs";
import { serve } from "./host.mjs";
export async function browser(cwd, name, port) {
  const next = name.startsWith("next");
  const stop = serve(cwd, name, port);
  try {
    const host = next ? "localhost" : "127.0.0.1";
    const deadline = Date.now() + 240000;
    while (true) {
      const listening = await new Promise((resolve) => {
        const socket = connect(port, host);
        socket.once("connect", () => {
          socket.destroy();
          resolve(true);
        });
        socket.once("error", () => resolve(false));
      });
      if (listening) break;
      if (Date.now() > deadline)
        throw Error(name + " server did not bind port " + port + " within four minutes");
      await delay(500);
    }
    run(root, "pnpm", ["test:browser", "--output=test-results/" + name], {
      KIT: name,
      BOARD_URL: "http://localhost:" + port,
      CUSTOM: "1",
    });
  } finally {
    stop();
  }
}
