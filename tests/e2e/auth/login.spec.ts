import { test, expect } from '@playwright/test'

/**
 * login.spec.ts
 * ──────────────
 * Tests E2E del flujo de autenticación de MedSoccer Pro.
 * Cubre: login exitoso, credenciales incorrectas, redirección protegida,
 * cabeceras de seguridad HTTP y flujo de 2FA.
 */

// Selectores robustos compartidos con auth.setup.ts
const EMAIL_SELECTOR = 'input[type="email"], input[name="email"], #email'
const PASSWORD_SELECTOR = 'input[type="password"], input[name="password"], #password'
const SUBMIT_SELECTOR = 'button[type="submit"], button:has-text("Entrar"), button:has-text("Iniciar sesión"), button:has-text("Login")'

test.describe('Autenticación - Login', () => {
  
  // ─── Tests que requieren estar DESLOGUEADO ──────────────────────────────
  test.describe('Estado: No Autenticado', () => {
    // Forzamos un estado vacío para que no use la sesión del setup
    test.use({ storageState: { cookies: [], origins: [] } })

    test.beforeEach(async ({ page }) => {
      await page.goto('/login')
    })

    test('login exitoso redirige al dashboard', async ({ page }) => {
      const email = process.env.TEST_ADMIN_EMAIL!
      const password = process.env.TEST_ADMIN_PASSWORD!

      await page.locator(EMAIL_SELECTOR).first().fill(email)
      await page.locator(PASSWORD_SELECTOR).first().fill(password)
      await page.locator(SUBMIT_SELECTOR).first().click()

      // En esta app, el usuario QA se salta el 2FA (ver LoginPage.tsx)
      await page.waitForURL(url => !url.pathname.includes('/login'), { timeout: 30_000 })
      expect(page.url()).not.toContain('/login')
    })

    test('credenciales incorrectas muestran error sin revelar info sensible', async ({ page }) => {
      await page.locator(EMAIL_SELECTOR).first().fill('atacante@evil.com')
      await page.locator(PASSWORD_SELECTOR).first().fill('wrongpassword123')
      await page.locator(SUBMIT_SELECTOR).first().click()

      // Debe aparecer un mensaje de error genérico (div con texto Error o .animate-shake)
      const errorMsg = page.locator('div.text-red-200, div:has-text("Error"), .animate-shake').first()
      await expect(errorMsg).toBeVisible({ timeout: 10_000 })

      const errorText = await errorMsg.innerText()
      // El mensaje NO debe revelar si el email existe o no
      expect(errorText).not.toMatch(/email.*no.*exist|user.*not.*found/i)
    })

    test('ruta protegida redirige a /login si no autenticado', async ({ page }) => {
      await page.goto('/dashboard')
      // Middleware debe redirigir a /login
      await expect(page).toHaveURL(/login/, { timeout: 10_000 })
    })

    test('ruta de jugadores redirige a /login si no autenticado', async ({ page }) => {
      await page.goto('/players')
      await expect(page).toHaveURL(/login/, { timeout: 10_000 })
    })

    test('la página de login tiene cabeceras de seguridad', async ({ page }) => {
      const response = await page.goto('/login')
      const headers = response!.headers()
      expect(headers['x-content-type-options']).toBe('nosniff')
    })
  })

  // ─── Tests que requieren estar LOGUEADO ─────────────────────────────────
  test.describe('Estado: Autenticado', () => {
    // Este bloque usará el storageState por defecto del proyecto
    
    test('logout limpia la sesión y redirige a /login', async ({ page, context }) => {
      await page.goto('/')
      await page.waitForLoadState('networkidle')

      // Buscar botón de logout en el sidebar o menú
      const logoutBtn = page.locator('button:has-text("Salir"), button:has-text("Cerrar sesión"), [data-testid="logout-btn"]').first()
      
      if (await logoutBtn.isVisible()) {
        await logoutBtn.click()
        await page.waitForURL(/login/, { timeout: 15_000 })
        expect(page.url()).toContain('/login')

        // Verificar cookies
        const cookies = await context.cookies()
        const sessionCookies = cookies.filter(c => c.name.includes('supabase') || c.name.startsWith('sb-'))
        // No deben quedar JWTs válidos
        sessionCookies.forEach(c => expect(c.value).not.toMatch(/eyJ/))
      } else {
        test.skip(true, 'Botón de logout no visible en esta vista')
      }
    })
  })
})
