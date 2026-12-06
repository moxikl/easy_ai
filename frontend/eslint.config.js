import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import { defineConfig, globalIgnores } from 'eslint/config';

export default defineConfig([
    globalIgnores(['dist/', 'extension-dist/', 'public/downloads/']),
    {
        files: ['**/*.{js,jsx,mjs}'],
        extends: [js.configs.recommended],
        languageOptions: { globals: globals.browser },
    },
    {
        files: ['src/**/*.jsx', 'extension/**/*.jsx'],
        extends: [reactHooks.configs.flat.recommended, reactRefresh.configs.vite],
        languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
        // ESLint's core rule does not count JSX component tags as variable references.
        rules: { 'no-unused-vars': ['error', { varsIgnorePattern: '^[A-Z]' }] },
    },
    {
        files: ['extension/**/*.{js,jsx}'],
        languageOptions: {
            globals: {
                EASYAI_SITE_ORIGIN: 'readonly',
                EASYAI_API_URL: 'readonly',
                EASYAI_REVIEW_URL: 'readonly',
                EASYAI_COMMUNITY_URL: 'readonly',
            },
        },
    },
    {
        files: ['vite.config.js', 'eslint.config.js', '**/*.mjs'],
        languageOptions: { globals: globals.node },
    },
]);
