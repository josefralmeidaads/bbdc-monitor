import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

const prismaBan = {
  group: ["prisma", "@prisma/*"],
  message: "Prisma é proibido neste projeto (ADR-0002). Use TypeORM em packages/database.",
};

export default tseslint.config(
  {
    ignores: ["**/node_modules/**", "**/dist/**", "**/dist-csp/**", "**/.venv/**", "prototype/**", ".impeccable/**", "specs/**", "**/.turbo/**"],
  },
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: { allowDefaultProject: ["vitest.config.ts"] },
        tsconfigRootDir: import.meta.dirname,
      },
      globals: { ...globals.node },
    },
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            prismaBan,
            {
              group: ["typeorm", "typeorm/*", "pg"],
              message: "TypeORM/pg só dentro de packages/database (ADR-0002). Use as funções exportadas por @bbdc/database.",
            },
          ],
        },
      ],
      "@typescript-eslint/consistent-type-imports": "error",
    },
  },
  {
    files: ["packages/database/**/*.ts"],
    rules: { "no-restricted-imports": ["error", { patterns: [prismaBan] }] },
  },
  {
    files: ["apps/web/**/*.{ts,tsx,js}", "packages/ui/**/*.{ts,tsx}"],
    languageOptions: { globals: { ...globals.browser } },
  },
  {
    files: ["**/*.js", "**/*.mjs"],
    ...tseslint.configs.disableTypeChecked,
  },
);
