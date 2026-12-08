import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

/**
 * Règles du projet : la configuration « strict » (vérification de types) plus
 * quelques règles explicitement choisies, chacune documentée dans TECH.md.
 */
export default defineConfig(
  {
    ignores: ['dist/**', 'node_modules/**', 'playwright-report/**', 'test-results/**', 'coverage/**'],
  },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  ...tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: { allowDefaultProject: ['eslint.config.js'] },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      // Lisibilité des signatures publiques : on veut le type de retour écrit.
      '@typescript-eslint/explicit-function-return-type': 'error',
      // Les tableaux typés en lecture seule sont préférés aux mutables.
      '@typescript-eslint/prefer-readonly': 'error',
      // Évite les assertions de non-nullité : elles masquent les undefined.
      '@typescript-eslint/no-non-null-assertion': 'error',
      // Les imports de types doivent être explicites (verbatimModuleSyntax).
      '@typescript-eslint/consistent-type-imports': ['error', { prefer: 'type-imports' }],
    },
  },
);
