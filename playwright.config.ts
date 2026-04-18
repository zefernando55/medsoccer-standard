import { defineConfig, devices } from '@playwright/test'
import path from 'path'

/**
 * MedSoccer Pro - Playwright Configuration
 * =========================================
 * Cubre flujos críticos: Auth, Registro de Lesiones, Gráficos,
 * además de pruebas de seguridad (XSS, SQLi) y accesibilidad.
 */

import dotenv from 'dotenv'

// Lee variables de entorno del .env.local en CI
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') })

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000'

export default defineConfig({
  testDir: './tests/e2e',
  /* Correr todos los tests en modo paralelo */
  fullyParallel: true,
  /* Fallar el build si hay test.only en CI */
  forbidOnly: !!process.env.CI,
  /* Reintentos en CI para evitar flakiness */
  retries: process.env.CI ? 2 : 0,
  /* Workers paralelos: 1 en CI para estabilidad */
  workers: process.env.CI ? 1 : undefined,
  /* Reporter: HTML para local, GitHub Actions en CI */
  reporter: process.env.CI
    ? [['github'], ['html', { open: 'never' }], ['json', { outputFile: 'test-results/results.json' }]]
    : [['html'], ['list']],

  use: {
    baseURL: BASE_URL,
    /* Captura trace en primer reintento para debugging */
    trace: 'on-first-retry',
    /* Screenshot solo al fallar */
    screenshot: 'only-on-failure',
    /* Video solo al fallar */
    video: 'retain-on-failure',
    /* Timeout de navegación: 30s */
    navigationTimeout: 30_000,
    /* Timeout de acción: 10s */
    actionTimeout: 10_000,
    /* Headers de seguridad que esperamos en todas las respuestas */
    extraHTTPHeaders: {
      'Accept-Language': 'es-ES,es;q=0.9',
    },
  },

  /* Timeout global por test */
  timeout: 60_000,
  /* Timeout de expect */
  expect: {
    timeout: 10_000,
  },

  projects: [
    // ─── SETUP: Autenticación (persiste estado de sesión) ───────────────
    {
      name: 'setup',
      testMatch: '**/auth.setup.ts',
      use: { ...devices['Desktop Chrome'] },
    },

    // ─── Tests Autenticados (Chrome) ────────────────────────────────────
    {
      name: 'chromium-authenticated',
      use: {
        ...devices['Desktop Chrome'],
        storageState: 'tests/e2e/.auth/admin.json',
      },
      dependencies: ['setup'],
      testIgnore: ['**/security.spec.ts', '**/auth.setup.ts'],
    },

    // ─── Tests de Seguridad (sin estado persistido) ─────────────────────
    {
      name: 'security',
      testMatch: '**/security.spec.ts',
      use: { ...devices['Desktop Chrome'] },
    },

    // ─── Mobile (Fisioterapeuta en campo) ────────────────────────────────
    {
      name: 'mobile-chrome',
      use: {
        ...devices['Pixel 7'],
        storageState: 'tests/e2e/.auth/admin.json',
      },
      dependencies: ['setup'],
      testMatch: ['**/injuries/**', '**/login.spec.ts'],
    },

    // ─── Accesibilidad (Firefox) ─────────────────────────────────────────
    {
      name: 'accessibility',
      use: {
        ...devices['Desktop Firefox'],
        storageState: 'tests/e2e/.auth/admin.json',
      },
      dependencies: ['setup'],
      testMatch: '**/accessibility.spec.ts',
    },
  ],

  /* Servidor de desarrollo local para CI */
  webServer: process.env.CI
    ? {
        command: 'npm run start',
        url: BASE_URL,
        reuseExistingServer: true,
        timeout: 60_000,
        env: {
          NODE_ENV: 'production',
        },
      }
    : undefined,
})
