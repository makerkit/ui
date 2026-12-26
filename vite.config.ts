import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { defineConfig } from "vite-plus";

const require = createRequire(import.meta.url);
const hostConfig = new URL("./tsconfig.host.json", import.meta.url);
const hostSources = existsSync(hostConfig)
  ? ["@kit/ui/calendar", "@kit/ui/avatar"].map((key) => ({
      find: key,
      replacement: createRequire(
        require("./tsconfig.host.json").compilerOptions.paths["@kit/ui/button"][0],
      ).resolve(key),
    }))
  : [];

export default defineConfig({
  oxc: { jsx: { runtime: "automatic" } },
  // Base UI imports a CJS React 17 shim. React 19 exposes the same hook directly.
  resolve: {
    alias: [
      ...hostSources,
      { find: /^use-sync-external-store\/shim$/, replacement: require.resolve("react") },
    ],
    tsconfigPaths: true,
    dedupe: ["react", "react-dom", "lucide-react"],
  },
  test: {
    server: { deps: { inline: [/@base-ui/] } },
    include: ["components/*/tests/**/*.test.{ts,tsx}"],
  },
  staged: { "*": "vp check" },
  fmt: { ignorePatterns: ["**/docs/api/**"] },
  lint: {
    options: { typeAware: true, typeCheck: true },
    plugins: ["oxc", "typescript", "unicorn", "import"],
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: {
      "typescript/no-explicit-any": "error",
      "vite-plus/prefer-vite-plus-imports": "error",
    },
    overrides: [
      {
        files: ["components/**/src/**/*.{ts,tsx}"],
        rules: {
          "import/no-cycle": "error",
          "no-restricted-imports": [
            "error",
            {
              patterns: [
                {
                  group: ["**/components/*/src/**", "@*/*/src/**", "@*/*/dist/**"],
                  message: "Import through the package's public exports.",
                },
                {
                  group: ["**/tools/**", "**/test/**"],
                  message: "Keep production packages independent of test and developer tools.",
                },
              ],
            },
          ],
        },
      },
    ],
  },
});
