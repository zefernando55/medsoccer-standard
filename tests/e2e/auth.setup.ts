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
  
  // Rellenar formulario de login con selectores robustos
  const emailInput = page.locator('input[type="email"], input[name="email"], #email').first()
  const passwordInput = page.locator('input[type="password"], input[name="password"], #password').first()

  await expect(emailInput).toBeVisible({ timeout: 15_000 })
  await emailInput.fill(email)
  await passwordInput.fill(password)

  // Pulsar botón de entrar
  const submitBtn = page.locator('button[type="submit"], button:has-text("Entrar"), button:has-text("Iniciar sesión"), button:has-text("Login")').first()
  await submitBtn.click()

  // --- DEBUG / RESILIENCIA ---
  // Definimos locators para posibles mensajes de error
  const loginError = page.locator('.error, [role="alert"]')
  const genericErrorText = page.getByText(/incorrecta|inválida|error|failed/i)
  
  try {
    // Esperamos a que la URL cambie (ya no sea /login)
    await page.waitForURL(url => !url.pathname.includes('/login'), { 
      timeout: 20_000,
      waitUntil: 'networkidle' 
    })
  } catch (e) {
    // Si falla por timeout, comprobamos si hay un error visible en la web
    const isVisibleError = await loginError.isVisible()
    const isVisibleText = await genericErrorText.isVisible()
    
    if (isVisibleError || isVisibleText) {
      const errorText = isVisibleError ? await loginError.innerText() : await genericErrorText.innerText()
      throw new Error(`Login fallido en CI. Error visible en pantalla: "${errorText}". Revisa los secrets de GitHub (TEST_ADMIN_EMAIL/PASSWORD).`)
    }
    throw e
  }

  // Guardar el estado de autenticación
  await page.context().storageState({ path: ADMIN_FILE })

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
