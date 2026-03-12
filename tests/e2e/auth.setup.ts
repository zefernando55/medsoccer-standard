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
  
  // Usar IDs exactos del código fuente (app/(auth)/login/page.tsx)
  const emailInput = page.locator('#email')
  const passwordInput = page.locator('#password')
  const submitBtn = page.locator('button[type="submit"]')

  await expect(emailInput).toBeVisible({ timeout: 15_000 })
  await emailInput.fill(email)
  await passwordInput.fill(password)
  await submitBtn.click()

  // --- MONITOREO DE RESULTADO ---
  try {
    // Esperamos a que la navegación ocurra o cambie la UI
    await Promise.race([
      page.waitForURL(url => !url.pathname.includes('/login'), { timeout: 20_000 }),
      page.waitForSelector('text=/Verificación|código|2-pasos|MFA/i', { timeout: 20_000 })
    ])

    const currentUrl = page.url()
    
    // CASO A: Requiere 2FA (bloqueante para CI simple)
    if (currentUrl.includes('/login') && (await page.getByText(/Verificación/i).isVisible())) {
      throw new Error('EL LOGIN REQUIERE 2FA. La cuenta de test tiene un rol "sensible" o 2FA activo. Para el CI, usa una cuenta sin 2FA obligatorio.')
    }

    // CASO B: Redirección exitosa (Dashboard o Home)
    if (!currentUrl.includes('/login')) {
      // Éxito. Guardar estado.
      await page.context().storageState({ path: ADMIN_FILE })
      return
    }

  } catch (e: any) {
    // Si hay error, buscamos el mensaje en la pantalla
    // El div de error no tiene .error ni role=alert, lo buscamos por estilo/texto
    const errorMsg = page.locator('div.text-red-200, div:has-text("Error")').first()
    if (await errorMsg.isVisible()) {
      const txt = await errorMsg.innerText()
      throw new Error(`Login Fallido. Error en pantalla: "${txt}". URL Actual: ${page.url()}`)
    }
    throw new Error(`Timeout en Login. URL Actual: ${page.url()}. Error orginal: ${e.message}`)
  }
})
