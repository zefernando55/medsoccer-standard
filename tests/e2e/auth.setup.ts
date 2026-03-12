import { test as setup, expect } from '@playwright/test'
import path from 'path'

/**
 * auth.setup.ts
 * ─────────────
 * Ejecuta una vez antes de todos los tests autenticados.
 * Persiste el estado de sesión en un archivo JSON para reutilizarlo.
 */

const ADMIN_FILE = path.join(__dirname, '.auth/admin.json')

setup('autenticar como admin', async ({ page }) => {
  const email = process.env.TEST_ADMIN_EMAIL!
  const password = process.env.TEST_ADMIN_PASSWORD!

  if (!email || !password) {
    throw new Error(
      'Variables TEST_ADMIN_EMAIL y TEST_ADMIN_PASSWORD requeridas. Añádelas al .env.local o a los secrets de GitHub.'
    )
  }

  await page.goto('/login')
  await page.waitForLoadState('networkidle')
  await expect(page).toHaveURL(/login/)

  // Rellenar formulario de login con selectores robustos
  // (El form usa input[type=email], no <label> estándar)
  const emailInput = page.locator('input[type="email"], input[name="email"], input[id*="email" i], input[placeholder*="email" i], input[autocomplete="email"]').first()
  const passwordInput = page.locator('input[type="password"], input[name="password"], input[id*="password" i]').first()

  await emailInput.waitFor({ timeout: 15_000 })
  await emailInput.fill(email)
  await passwordInput.fill(password)
  await page.getByRole('button', { name: /entrar|sign in|login|iniciar/i }).click()

  // Esperar a que la sesión se establezca (Supabase redirige a /)
  await page.waitForURL(url => !url.pathname.includes('/login'), { timeout: 30_000 })

  // Si hay 2FA custom, manejar cookie
  const twoFaPage = page.url().includes('/verify-2fa')
  if (twoFaPage) {
    // En CI, asumimos que la cuenta de test NO tiene 2FA habilitado
    // de lo contrario, usar el código TOTP desde TEST_TOTP_SECRET
    await page.waitForURL(url => !url.pathname.includes('/verify-2fa'), { timeout: 15_000 })
  }

  // Guardar el estado de autenticación
  await page.context().storageState({ path: ADMIN_FILE })
})
