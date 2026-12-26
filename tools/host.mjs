import fs from "node:fs";
import { resolve } from "node:path";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { snapshot, run, write, json, root } from "./shared.mjs";
export function mount(cwd, name) {
  const web = cwd + "/apps/web";
  const page =
    web + (name.startsWith("void") ? "/pages/kanban.tsx" : "/app/[locale]/kanban/page.tsx");
  if (name.startsWith("void") && !fs.existsSync(web + "/.env"))
    write(
      web + "/.env",
      "SITE_URL=http://localhost:5173\nPRODUCT_NAME=Studio\nBETTER_AUTH_SECRET=" +
        randomBytes(32).toString("hex") +
        "\n",
    );
  write(
    page,
    "export { default } from '" +
      (name.startsWith("void") ? "../" : "../../../") +
      "components/kanban-preview'\n",
  );
  fs.cpSync("previews/kanban", web + "/components/kanban-preview", { recursive: true });
}
export async function database(cwd, name, port) {
  if (name !== "void-internal-tools") return () => {};
  const { derivedPort } = await import(cwd + "/tooling/dev-db/src/ports.mjs");
  const dbPort = derivedPort(cwd, "database");
  write(
    cwd + "/apps/web/.env",
    `SITE_URL=http://localhost:${port}\nPRODUCT_NAME=Studio\nDATABASE_URL=postgresql://postgres:postgres@127.0.0.1:${dbPort}/postgres\n`,
  );
  const child = spawn("node", ["tooling/dev-db/src/server.mjs", "--port=" + dbPort], {
    cwd,
    stdio: ["ignore", "pipe", "inherit"],
  });
  const stop = () => {
    if (!child.killed) child.kill();
  };
  process.once("exit", stop);
  await new Promise((resolve, reject) => {
    child.stdout.on("data", (chunk) => {
      if (chunk.toString().includes("PGlite listening")) resolve();
    });
    child.once("exit", () => reject(Error("PGlite failed to start on " + dbPort)));
  });
  run(cwd, "pnpm", ["db:migrate"]);
  return stop;
}
export function serve(cwd, name, port) {
  const next = name.startsWith("next");
  const child = spawn(
    "pnpm",
    [
      "exec",
      ...(next
        ? ["next", "dev", "-H", "localhost"]
        : ["vp", "dev", "--host", "127.0.0.1", "--strictPort"]),
      "--port",
      String(port),
    ],
    {
      cwd: cwd + "/apps/web",
      stdio: "inherit",
      detached: true,
      env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
    },
  );
  child.once("exit", (code) => {
    if (process.argv[2] === "dev") process.exit(code ?? 1);
  });
  const stop = () => {
    if (child.exitCode === null)
      try {
        process.kill(-child.pid, "SIGTERM");
      } catch {}
  };
  process.once("exit", stop);
  process.once("SIGTERM", () => process.exit());
  process.once("SIGINT", () => process.exit());
  return stop;
}
if (process.argv[1] === resolve(import.meta.filename)) {
  const name = process.argv[process.argv.indexOf("--host") + 1];
  if (!name?.match(/^(next-|void-)/))
    throw Error("Pass --host next-supabase or --host void-cloudflare");
  const cwd = snapshot(name);
  if (name.startsWith("void")) run(cwd, "node", [root + "/tools/void.cjs"]);
  const pkg = cwd + "/packages/kanban";
  const web = cwd + "/apps/web/package.json";
  function sync() {
    fs.cpSync("components/kanban/src", pkg + "/src", { recursive: true });
    mount(cwd, name);
  }
  sync();
  fs.copyFileSync("components/kanban/package.json", pkg + "/package.json");
  const app = json(web);
  app.dependencies["@kit/kanban"] = "workspace:*";
  write(web, app);
  run(cwd, "pnpm", ["install", "--no-frozen-lockfile", "--prefer-offline"]);
  const require = createRequire(web);
  const paths = Object.fromEntries(
    ["button"].map((key) => ["@kit/ui/" + key, [require.resolve("@kit/ui/" + key)]]),
  );
  write("tsconfig.host.json", {
    compilerOptions: { paths: { ...paths, "@kit/kanban": ["./components/kanban/src/index.ts"] } },
  });
  if (process.argv[2] === "dev") {
    for (const [dir, dest] of [
      ["components/kanban/src", pkg + "/src"],
      ["previews/kanban", cwd + "/apps/web/components/kanban-preview"],
    ]) {
      fs.watch(dir, { recursive: true }, (_, file) => {
        if (!file || !/\.tsx?$/.test(file)) return;
        const from = dir + "/" + file;
        const to = dest + "/" + file;
        if (fs.existsSync(from)) write(to, fs.readFileSync(from, "utf8"));
        else fs.rmSync(to, { force: true });
      });
    }
    const port = process.env.PORT ?? (name.startsWith("void") ? 5173 : 3100);
    await database(cwd, name, port);
    serve(cwd, name, port);
  }
}
