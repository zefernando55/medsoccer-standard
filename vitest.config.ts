import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'path'

/**
 * vitest.config.ts
 * ─────────────────
 * Configuración de Vitest para Unit Tests de MedSoccer Pro.
 * Cubre: lógica de negocio (recovery time, risk alerts), utilidades
 * y funciones puras que no requieren browser.
 *
 * Instalar: npm install --save-dev vitest @vitest/coverage-v8 @vitejs/plugin-react
 */
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'node',
    globals: true,
    include: ['tests/unit/**/*.test.ts', 'tests/unit/**/*.test.tsx'],
    exclude: ['node_modules', '.next'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: [
        'lib/**/*.ts',
        'lib/**/*.tsx',
        'app/api/**/*.ts',
      ],
      exclude: [
        'node_modules',
        'tests/**',
        '.next/**',
        '**/*.d.ts',
      ],
      thresholds: {
        // Umbrales mínimos de cobertura para la lógica de negocio
        lines: 70,
        functions: 70,
        branches: 60,
        statements: 70,
      },
    },
    reporters: ['verbose', 'json'],
    outputFile: {
      json: 'test-results/unit-results.json',
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
})
