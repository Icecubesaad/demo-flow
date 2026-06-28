import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Dev scratch files:
    "scratch/**",
    "fix-*.js",
    "lint-output.txt",
    "lint-results-latest.txt",
    "diff-output.txt",
    "audit.log",
  ]),
]);

export default eslintConfig;
