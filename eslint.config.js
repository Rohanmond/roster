import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig(
  globalIgnores(["**/dist/**", "**/node_modules/**"]),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ["apps/web/**/*.{ts,tsx}"],
    languageOptions: { globals: globals.browser },
    // The Rules of Hooks, exhaustive deps, and the React Compiler's checks
    // (no setState in an effect, no impure render, no ref read in render).
    extends: [reactHooks.configs.flat["recommended-latest"]],
  },
  {
    files: [".github/scripts/*.mjs"],
    languageOptions: { globals: globals.node },
  },
  {
    rules: {
      // One ternary deep at most. A second level becomes a variable or an `if`.
      "no-nested-ternary": "error",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_" },
      ],
    },
  },
);
