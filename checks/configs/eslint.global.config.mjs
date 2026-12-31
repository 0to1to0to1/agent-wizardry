import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { cwd } from 'node:process';
import jest from 'eslint-plugin-jest';
import reactYouMightNotNeedAnEffect from 'eslint-plugin-react-you-might-not-need-an-effect';
import sonarjs from 'eslint-plugin-sonarjs';
import testingLibrary from 'eslint-plugin-testing-library';
import tseslint from 'typescript-eslint';

const SOURCE_FILES = ['**/*.{ts,tsx,js,jsx,mjs,cjs}'];
const REACT_FILES = ['**/*.{tsx,jsx}'];
const TEST_FILES = ['**/*.{test,spec}.{ts,tsx,js,jsx}', '**/tests/**/*.{ts,tsx,js,jsx}'];
const REACT_TEST_FILES = ['**/*.test.{tsx,jsx}'];
const STORY_FILES = ['**/*.stories.*'];
const ALLOWED_MAGIC_NUMBERS = [-1, 0, 1];
const PROJECT_JEST_PACKAGE = path.join(cwd(), 'node_modules/jest/package.json');
const DEFAULT_JEST_MAJOR_VERSION = 29;

export const NAMED_CONDITIONS_SELECTOR = {
  selector: 'IfStatement > LogicalExpression.test',
  message: 'Extract a condition with 2+ terms into a named variable before branching on it.',
};

const jestMajorVersion = existsSync(PROJECT_JEST_PACKAGE)
  ? Number.parseInt(JSON.parse(readFileSync(PROJECT_JEST_PACKAGE, 'utf-8')).version, 10)
  : DEFAULT_JEST_MAJOR_VERSION;

const asErrors = (rules) =>
  Object.fromEntries(Object.entries(rules).map(([name, setting]) => [name, Array.isArray(setting) ? ['error', ...setting.slice(1)] : 'error']));

export default tseslint.config(
  {
    files: SOURCE_FILES,
    plugins: { '@typescript-eslint': tseslint.plugin },
    languageOptions: { parser: tseslint.parser, parserOptions: { ecmaFeatures: { jsx: true } } },
    linterOptions: { reportUnusedDisableDirectives: 'off' },
    rules: {
      curly: ['error', 'all'],
      'padding-line-between-statements': [
        'error',
        { blankLine: 'always', prev: '*', next: 'return' },
        { blankLine: 'always', prev: '*', next: 'if' },
      ],
      'no-restricted-syntax': ['error', NAMED_CONDITIONS_SELECTOR],
      '@typescript-eslint/no-magic-numbers': [
        'error',
        {
          ignore: ALLOWED_MAGIC_NUMBERS,
          ignoreEnums: true,
          ignoreNumericLiteralTypes: true,
          ignoreReadonlyClassProperties: true,
          ignoreTypeIndexes: true,
          ignoreArrayIndexes: true,
          ignoreDefaultValues: true,
        },
      ],
      '@typescript-eslint/consistent-type-definitions': ['error', 'interface'],
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-non-null-assertion': 'warn',
    },
  },
  {
    files: SOURCE_FILES,
    ignores: [...TEST_FILES, ...STORY_FILES],
    rules: { '@typescript-eslint/consistent-type-assertions': ['error', { assertionStyle: 'never' }], 'no-await-in-loop': 'error' },
  },
  {
    ...sonarjs.configs.recommended,
    files: SOURCE_FILES,
    rules: { ...sonarjs.configs.recommended.rules, 'sonarjs/assertions-in-tests': 'off', 'sonarjs/todo-tag': 'off' },
  },
  {
    files: REACT_FILES,
    plugins: reactYouMightNotNeedAnEffect.configs.recommended.plugins,
    rules: asErrors(reactYouMightNotNeedAnEffect.configs.recommended.rules),
  },
  {
    ...jest.configs['flat/recommended'],
    files: TEST_FILES,
    settings: { jest: { version: jestMajorVersion } },
    rules: {
      ...jest.configs['flat/recommended'].rules,
      'jest/expect-expect': ['error', { assertFunctionNames: ['expect', 'expect*'] }],
      '@typescript-eslint/no-magic-numbers': 'off',
    },
  },
  {
    ...testingLibrary.configs['flat/react'],
    files: REACT_TEST_FILES,
  },
);
