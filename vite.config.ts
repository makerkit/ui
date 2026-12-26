import { defineConfig } from "vite-plus";

export default defineConfig({
  oxc: { jsx: { runtime: "automatic" } },
  resolve: { tsconfigPaths: true, dedupe: ["react", "react-dom"] },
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
