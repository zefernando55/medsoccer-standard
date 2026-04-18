import { test as setup, expect } from '@playwright/test'
import path from 'path'

/**
 * auth.setup.ts
 * ─────────────
 * Ejecuta una vez antes de todos los tests autenticados.
 * Persiste el estado de sesión en un archivo JSON para reutilizarlo.
 */

const ADMIN_FILE = path.join(process.cwd(), 'tests/e2e/.auth/admin.json')

setup('autenticar como admin', async ({ page }) => {
  const email = process.env.TEST_ADMIN_EMAIL!
  const password = process.env.TEST_ADMIN_PASSWORD!

  if (!email || !password) {
    throw new Error(
      'Variables TEST_ADMIN_EMAIL y TEST_ADMIN_PASSWORD requeridas. Añádelas al .env.local o a los secrets de GitHub.'
    )
  }

  await page.goto('/login')
  await page.waitForLoadState('load')
  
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
    // Esperamos a que la navegación ocurra o aparezca algún texto de cambio de estado
    await Promise.race([
      page.waitForURL(url => !url.pathname.includes('/login'), { timeout: 25_000 }),
      page.waitForSelector('text=/Verificación|código|2-pasos|MFA|Seguridad Obligatoria/i', { timeout: 25_000 })
    ])

    const currentUrl = page.url()
    const pageContent = await page.locator('body').innerText()
    
    // CASO A: Requiere configuración de 2FA (bloqueante para CI)
    if (pageContent.includes('Seguridad Obligatoria')) {
      throw new Error('EL LOGIN REQUIERE CONFIGURAR 2FA. Esta cuenta de admin tiene 2FA obligatorio por su rol. Para el CI, usa un rol no sensible o desactiva la obligatoriedad de MFA en el código para este entorno.')
    }

    // CASO B: Requiere código de 2FA
    if (pageContent.match(/Verificación|código/i) && currentUrl.includes('/login')) {
      throw new Error('EL LOGIN PIDE CÓDIGO 2FA. La cuenta tiene MFA activo. No se puede automatizar sin el secreto TOTP.')
    }

    // CASO C: Redirección exitosa
    if (!currentUrl.includes('/login')) {
      // Pequeña espera para asegurar que las cookies se asienten 
      await page.waitForTimeout(2000)
      // Guardar estado.
      await page.context().storageState({ path: ADMIN_FILE })
      return
    }

  } catch (e: any) {
    // Si hay error, buscamos el mensaje en la pantalla
    const errorMsg = page.locator('div.text-red-200, div:has-text("Error"), .animate-shake').first()
    if (await errorMsg.isVisible()) {
      const txt = await errorMsg.innerText()
      throw new Error(`Login Fallido. Error en pantalla: "${txt}". URL Actual: ${page.url()}`)
    }
    throw new Error(`Timeout en Login. URL Actual: ${page.url()}. Error orginal: ${e.message}`)
  }
})
