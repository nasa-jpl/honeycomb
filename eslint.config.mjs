// Lints pkg/*, app/caspian and scripts/. app/grafana has its own config (from
// @grafana/create-plugin) and is linted with `yarn lint` in that directory.
import { defineConfig, globalIgnores } from "eslint/config";
import jsdoc from "eslint-plugin-jsdoc";
import reactHooks from "eslint-plugin-react-hooks";
import react from "eslint-plugin-react";
import stylistic from "@stylistic/eslint-plugin";
import tseslint from "typescript-eslint";

export default defineConfig([
    globalIgnores([
        "**/dist/",
        "**/node_modules/",
        "**/coverage/",
        ".packs/",
        "app/grafana/",
        "app/vscode/",
    ]),
    {
        files: ["**/*.{ts,tsx,js,jsx,mjs,cjs}"],
        extends: [
            react.configs.flat.recommended,
            // packages and apps use the automatic JSX runtime (jsx: react-jsx)
            react.configs.flat["jsx-runtime"],
            reactHooks.configs["recommended-latest"],
        ],
        plugins: {
            jsdoc,
            "@typescript-eslint": tseslint.plugin,
            "@stylistic": stylistic,
        },
        languageOptions: {
            parser: tseslint.parser,
            ecmaVersion: 2022,
            sourceType: "module",
            parserOptions: {
                ecmaFeatures: {
                    jsx: true,
                },
            },
        },
        settings: {
            react: {
                version: "detect",
            },
        },
        linterOptions: {
            reportUnusedDisableDirectives: "warn",
        },
        rules: {
            curly: "warn",
            "dot-notation": "off",
            "eol-last": "error",
            eqeqeq: ["warn", "always", { null: "ignore" }],
            "guard-for-in": "off",
            "jsdoc/check-alignment": "error",
            "new-parens": "error",
            "no-array-constructor": "error",
            "no-bitwise": "off",
            "no-caller": "error",
            "no-cond-assign": "error",
            "no-console": ["error", { allow: ["error", "log", "warn", "info", "time", "timeEnd", "assert"] }],
            "no-debugger": "error",
            "no-empty": "off",
            "no-eval": "error",
            "no-fallthrough": "off",
            "no-new-wrappers": "error",
            // the base rule reports TypeScript overload signatures as redeclarations
            "no-redeclare": "off",
            "@typescript-eslint/no-redeclare": "error",
            "no-restricted-imports": ["error", "moment"],
            "no-shadow": "off",
            "no-unused-expressions": "off",
            "no-unused-labels": "error",
            "no-var": "error",
            semi: "error",
            "sort-keys": "off",
            "use-isnan": "error",
            "no-duplicate-imports": ["error", { allowSeparateTypeImports: true }],
            "@typescript-eslint/no-unused-expressions": [
                "error",
                { allowShortCircuit: true, allowTernary: true },
            ],
            "@typescript-eslint/naming-convention": ["warn", {
                selector: "import",
                format: ["camelCase", "PascalCase"],
            }],
            "@typescript-eslint/consistent-type-assertions": "error",
            "@typescript-eslint/no-namespace": ["error", { allowDeclarations: false }],
            "@typescript-eslint/triple-slash-reference": "error",
            // `=>` in function types is spaced by arrow-spacing (overrides.arrow is deprecated)
            "@stylistic/type-annotation-spacing": ["error", { after: true, before: false, overrides: { arrow: "ignore" } }],
            "@stylistic/arrow-spacing": ["error", { after: true, before: true }],
            "react-hooks/exhaustive-deps": "error",
            // props are typed with TypeScript, not prop-types
            "react/prop-types": "off",
            "react/no-unescaped-entities": "off",
            // app/caspian still uses ReactDOM.render (React 18); fix with its React 19 upgrade
            "react/no-deprecated": "warn",
        },
    },
]);
