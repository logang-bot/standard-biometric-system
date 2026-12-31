import js from '@eslint/js'
import globals from 'globals'
import tseslint from 'typescript-eslint'
import react from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'

const TAURI_ONLY_IN_PLATFORM = {
  group: ['@tauri-apps/*'],
  message: 'Only src/lib/platform.ts may use Tauri, so that the UI also works as a web page.',
}

export default tseslint.config(
  { ignores: ['dist', 'target', 'src-tauri', 'server', 'node_modules', '.dev-data', '.agents', '.claude'] },
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { globals: globals.browser },
    plugins: { react, 'react-hooks': reactHooks },
    settings: { react: { version: 'detect' } },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react/jsx-no-literals': ['error', { noStrings: true, ignoreProps: true }],
      'no-restricted-imports': ['error', { patterns: [TAURI_ONLY_IN_PLATFORM] }],
    },
  },
  {
    files: ['src/lib/platform.ts'],
    rules: { 'no-restricted-imports': 'off' },
  },
  {
    files: ['src/**/*.test.{ts,tsx}', 'src/test/**'],
    rules: { 'react/jsx-no-literals': 'off' },
  },
  {
    files: ['scripts/**/*.mjs', 'simulator/**/*.mjs', '*.config.{js,ts}'],
    extends: [js.configs.recommended],
    languageOptions: { globals: globals.node },
  },
)
