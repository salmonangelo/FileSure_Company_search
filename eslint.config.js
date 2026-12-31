import js from "@eslint/js";
import tseslint from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";

export default tseslint.config(
  {
    ignores: [
      "dist/**",
      "node_modules/**",
      "coverage/**",
      "test-results/**",
      "playwright-report/**",
      "src/generated/**",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.{ts,tsx}"],
    plugins: {
      "react-hooks": reactHooks,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
  {
    files: [
      "src/components/**/*.{ts,tsx}",
      "src/hooks/**/*.{ts,tsx}",
      "src/App.tsx",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "*companies.csv",
                "*companies.csv*",
                "**/companies.csv",
                "scripts",
                "scripts/*",
                "**/scripts/*",
                "**/scripts/**",
                "src/generated",
                "src/generated/*",
                "**/generated/*",
                "**/generated/**",
                "**/search/scorer",
                "**/search/scorer*",
                "**/search/candidates",
                "**/search/candidates*",
                "**/search/distance",
                "**/search/distance*",
              ],
              message:
                "UI modules must not import raw CSV data, scripts, generated corpora, or search internals directly. Use the CompanySearchAdapter / public search contract instead.",
            },
          ],
        },
      ],
    },
  }
);
