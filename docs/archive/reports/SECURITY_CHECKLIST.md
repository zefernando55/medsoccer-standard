# 🔒 Checklist de Seguridad Pre-Lanzamiento — MedSoccer Pro

> **Categorías:** 🔴 Crítico | 🟠 Alto | 🟡 Medio | 🟢 Info  
> **Frecuencia:** Ejecutar antes de cada release a producción.

---

## 1. BASE DE DATOS Y RLS (Supabase)

### 🔴 Crítico — Ejecutar `tests/security/rls-audit.sql` en Supabase SQL Editor

- [ ] **RLS habilitado en TODAS las tablas médicas**
  - `players`, `injuries`, `treatments`, `sessions`, `wellness_logs`
  - `rpe_logs`, `medical_assessments`, `nutrition_plans`, `supplements`
  - `medical_consultations`, `performance_results`, `body_composition`

- [ ] **Test de aislamiento multi-tenant** — Cada query de la Parte 6 del script SQL devuelve `organizaciones_distintas = 1`

- [ ] **Sin emails hardcodeados en políticas RLS** — La Parte 4 del script SQL devuelve 0 filas  
  ⚠️ **DETECTADO:** `20260210000019_global_data_rls.sql` tiene `zefernando55@gmail.com` como bypass. **Reemplazar con verificación de rol `superadmin`.**

- [ ] **Buckets de Storage privados** — `injury-media`, `documents`, logos de clubes deben ser `public = false` en `storage.buckets`

- [ ] **Funciones SECURITY DEFINER validadas** — Cada función `SECURITY DEFINER` tiene check de autorización explícito

- [ ] **Usuarios sin organización = 0** — La query 7.2 del script SQL devuelve 0 filas

### 🟠 Alto

- [ ] **Políticas RLS usan `organization_id`** — No solo `auth.uid()` para tablas compartidas entre staff
- [ ] **RLS en `audit_logs`** — Solo el propio usuario y superadmin pueden ver logs

---

## 2. AUTENTICACIÓN Y SESIONES (JWT)

### 🔴 Crítico

- [ ] **JWT Secret no está expuesto** — `SUPABASE_SERVICE_ROLE_KEY` NO está en variables `NEXT_PUBLIC_*`
- [ ] **`.env.local` en `.gitignore`** — Verificar con `git status --ignored`
- [ ] **Middleware protege TODAS las rutas del dashboard** — Revisar `middleware.ts` config `matcher`

### 🟠 Alto

- [ ] **2FA habilitado para cuentas admin** — Verificar en Supabase Auth > Users
- [ ] **Tokens JWT con expiración corta** — JWT Access Token < 1 hora (configurado en Supabase Auth Settings)
- [ ] **Cookie de sesión con flags `HttpOnly`, `Secure`, `SameSite=Lax`** — Verificar en DevTools > Application > Cookies
- [ ] **Logout limpia TODAS las cookies** — Incluyendo `2fa_verified` y cookies de Supabase (`sb-*`)

### 🟡 Medio

- [ ] **Rate limiting en login** — Supabase tiene rate limiting nativo; verificar que no está deshabilitado
- [ ] **Mensajes de error genéricos** — "Credenciales incorrectas" sin revelar si el email existe

---

## 3. FORMULARIOS Y VALIDACIÓN DE DATOS

### 🔴 Crítico

- [ ] **Validación con Zod en TODOS los endpoints de API** — Verificar `app/api/*/route.ts`
- [ ] **Sin `dangerouslySetInnerHTML`** con datos del usuario — Buscar con `grep -r "dangerouslySetInnerHTML" app/ components/` y revisar cada caso

### 🟠 Alto

- [ ] **Campos de texto sanitizados antes de mostrar** — inputs de lesiones, descripciones, notas médicas
- [ ] **Subida de archivos valida tipo y tamaño** — Solo imágenes/video, máx. 50MB, validar MIME type real (no solo extensión)
- [ ] **URLs de archivos firmadas (signed URLs)** — Las imágenes de lesiones usan `supabase.storage.from().createSignedUrl()` con expiración

### 🟡 Medio

- [ ] **Validación de fechas de lesión** — No fechas futuras, no fechas imposibles
- [ ] **Caracteres especiales en nombres de jugadores** — No causan error 500

---

## 4. CABECERAS HTTP DE SEGURIDAD

Verificar en [securityheaders.com](https://securityheaders.com) con la URL de producción.

### 🟠 Alto

- [ ] **`X-Content-Type-Options: nosniff`** presente en respuestas
- [ ] **`X-Frame-Options: DENY`** o `SAMEORIGIN` (anti-clickjacking)
- [ ] **Sin `X-Powered-By`** (no revelar tecnología)
- [ ] **`Strict-Transport-Security`** en producción HTTPS

### 🟡 Medio

- [ ] **`Content-Security-Policy`** configurado en `next.config.ts`
- [ ] **`Referrer-Policy: strict-origin-when-cross-origin`**
- [ ] **`Permissions-Policy`** restringe cámara/micrófono/geolocalización

**Añadir a `next.config.ts`:**
```typescript
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-XSS-Protection', value: '1; mode=block' },
]
```

---

## 5. DEPENDENCIAS Y CÓDIGO

### 🟠 Alto

- [ ] **`npm audit` sin vulnerabilidades HIGH/CRITICAL** — `npm audit --audit-level=high`
- [ ] **Dependencias actualizadas** — `npm outdated` y revisar cambios importantes
- [ ] **Sin `console.log` con datos sensibles** — `grep -r "console.log" app/ lib/ --include="*.ts" | grep -i "password\|token\|secret\|key"`

### 🟡 Medio

- [ ] **TypeScript sin errores en archivos nuevos** — `npx tsc -p tsconfig.strict.json --noEmit`
- [ ] **Variables de entorno documentadas** — `.env.example` actualizado con todas las variables necesarias

---

## 6. RENDIMIENTO Y CORE WEB VITALS

Verificar en [PageSpeed Insights](https://pagespeed.web.dev/) con la URL de producción.

### 🟠 Alto (umbrales mínimos para viabilidad comercial)

| Métrica | Objetivo | Estado |
|---------|----------|--------|
| Performance (Lighthouse) | ≥ 85 | ☐ |
| Accessibility | ≥ 85 | ☐ |
| SEO | ≥ 85 | ☐ |
| LCP (Largest Contentful Paint) | < 3.0s | ☐ |
| TBT (Total Blocking Time) | < 500ms | ☐ |
| CLS (Cumulative Layout Shift) | < 0.1 | ☐ |

### 🟡 Medio

- [ ] **Imágenes en formato WebP** — Las fotos de lesiones se comprimen a WebP antes de subir
- [ ] **Sin fugas de memoria** — Test de carga durante 5 min sin aumento progresivo de RAM
- [ ] **Paginación en listados de jugadores/lesiones** — No cargar 1000 registros de golpe

---

## 7. PRIVACIDAD Y CUMPLIMIENTO (GDPR)

### 🟠 Alto

- [ ] **Política de Privacidad actualizada** — Menciona datos de salud, retención, derecho al olvido
- [ ] **Consentimiento explícito** al registrar datos médicos
- [ ] **Función de exportación de datos** — El jugador puede pedir sus datos (ARCO)
- [ ] **Función de borrado de cuenta** — Elimina datos personales y médicos

### 🟡 Medio

- [ ] **Logs de auditoría** — Tabla `audit_logs` registra quién vio/modificó datos médicos
- [ ] **Datos de salud no en URLs** — No `?player_id=xxx&injury=knee` en URLs indexables
- [ ] **Backups encriptados** — Supabase maneja esto nativamente; documentar política

---

## 8. TESTS AUTOMATIZADOS (Pre-Deploy)

Ejecutar localmente antes de hacer push:

```bash
# 1. Unit Tests
npx vitest run tests/unit

# 2. TypeScript estricto (código nuevo)
npx tsc -p tsconfig.strict.json --noEmit

# 3. Lint
npm run lint

# 4. Tests de seguridad E2E
npm run build && npm run start &
npx playwright test --project=security

# 5. SQL de auditoría RLS (en Supabase SQL Editor)
# → Abrir tests/security/rls-audit.sql y ejecutar sección por sección
```

---

## 9. CONFIGURACIÓN DE PRODUCCIÓN (Vercel)

### 🔴 Crítico

- [ ] **`SUPABASE_SERVICE_ROLE_KEY` como variable de entorno secreta** — No expuesta en cliente
- [ ] **`NODE_ENV=production`** en Vercel
- [ ] **Branch `main` protegido en GitHub** — Requiere PR + CI pasado para hacer merge

### 🟠 Alto

- [ ] **Sentry configurado** — Error monitoring activo en producción
- [ ] **Alertas de Vercel** configuradas para errores 5xx
- [ ] **Dominio con HTTPS** y certificado SSL válido

---

## ✅ FIRMA DE APROBACIÓN PRE-LANZAMIENTO

| Check | Responsable | Fecha | Estado |
|-------|-------------|-------|--------|
| RLS Audit SQL | | | ☐ |
| Security E2E Tests | | | ☐ |
| Lighthouse ≥ 85 | | | ☐ |
| npm audit clean | | | ☐ |
| Cabeceras HTTP | | | ☐ |
| GDPR Review | | | ☐ |

> **Política:** NO se puede hacer deploy a producción si algún ítem 🔴 Crítico está sin marcar.
