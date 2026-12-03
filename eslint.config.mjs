import webConfig from "./apps/web/eslint.config.mjs";

export default [
    {
        ignores: [
            "**/.next/**",
            "**/src/generated/**",
            "**/playwright-report/**",
            "**/test-results/**",
            "**/uploads/**",
            "**/dist/**",
            "**/.agents/**",
            "**/.claude/**",
            "**/.windsurf/**",
        ],
    },
    ...webConfig,
    {
        files: ["apps/api/**/*.ts"],
        rules: {
            // сюда позже добавишь правила специально под Express/Node
        },
    },
];
