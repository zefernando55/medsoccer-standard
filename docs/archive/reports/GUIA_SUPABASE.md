# 🚀 Guía Paso a Paso: Configurar Supabase (5 minutos)

Esta guía te llevará de la mano para configurar Supabase de manera sencilla.

## ✅ Paso 1: Crear Cuenta en Supabase

1. **Abre tu navegador** y ve a: [https://supabase.com](https://supabase.com)

2. **Click en "Start your project"** (botón verde en la esquina superior derecha)

3. **Regístrate gratis** usando:
   - GitHub (recomendado - más rápido)
   - O con tu email

4. **Confirma tu email** si usaste email (revisa tu bandeja de entrada)

---

## ✅ Paso 2: Crear un Nuevo Proyecto

1. Una vez dentro de Supabase, verás tu **Dashboard**

2. **Click en "New Project"** (botón verde)

3. **Rellena los datos**:

   ```
   Name: MedSoccer
   Database Password: [Crea una contraseña FUERTE y GUÁRDALA]
   Region: Central EU (Frankfurt) [o el más cercano a España]
   Pricing Plan: Free (Gratis)
   ```

4. **Click en "Create new project"**

5. ⏳ **Espera 1-2 minutos** mientras se crea tu base de datos (verás una pantalla de carga)

---

## ✅ Paso 3: Copiar las Claves de Conexión

1. En el panel izquierdo, **click en el icono de ⚙️ (Settings)**

2. **Click en "API"** en el menú lateral

3. Verás esta información (CÓPIALA):

   ```
   📋 Project URL
   Ejemplo: https://abcdefgh12345.supabase.co
   
   📋 anon public
   Ejemplo: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
   (es un texto MUY largo)
   
   📋 service_role secret
   Ejemplo: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
   (otro texto MUY largo - NO LO COMPARTAS NUNCA)
   ```

4. **Deja esta pestaña abierta** (la necesitaremos en el Paso 5)

---

## ✅ Paso 4: Crear las Tablas de la Base de Datos

1. En el panel izquierdo, **click en "SQL Editor"** (icono 📝)

2. **Click en "New query"** (botón + arriba a la derecha)

3. **Abre el archivo `schema.sql`**:
   - Ve a tu Finder
   - Navega a: `medical-soccer-pwa/supabase/schema.sql`
   - Abre con TextEdit o VS Code
   - **Copia TODO el contenido** (⌘+A, luego ⌘+C)

4. **Pega el contenido en el SQL Editor** de Supabase

5. **Click en "Run"** (botón verde abajo a la derecha)

6. ✅ Deberías ver: **"Success. No rows returned"** (esto es NORMAL y CORRECTO)

---

## ✅ Paso 5: Añadir Datos de Prueba

1. **Todavía en SQL Editor**, click en "New query" de nuevo

2. **Abre el archivo `seed.sql`**:
   - Ve a: `medical-soccer-pwa/supabase/seed.sql`
   - **Copia TODO el contenido**

3. **Pega en el SQL Editor**

4. **Click en "Run"**

5. ✅ Deberías ver: **"Success. No rows returned"**

6. **Verifica que funcionó**:
   - En el panel izquierdo, click en **"Table Editor"** (icono 📊)
   - Deberías ver las tablas: `players`, `treatments`, `injuries`, etc.
   - Click en `players` → Verás 5 jugadores (Carlos, Miguel, etc.)

---

## ✅ Paso 6: Configurar Variables de Entorno

1. **Abre Terminal** (⌘+Espacio, escribe "Terminal")

2. **Navega a tu proyecto**:

   ```bash
   cd /Users/fernandorodriguezlopez/.gemini/antigravity/scratch/medical-soccer-pwa
   ```

3. **Crea el archivo de configuración**:

   ```bash
   cp .env.example .env.local
   ```

4. **Abre el archivo para editarlo**:

   ```bash
   open -e .env.local
   ```

5. **Edita estas líneas** (usa las claves que copiaste en el Paso 3):

   ```env
   # Cambia "your-project" por tu Project URL (sin https://)
   NEXT_PUBLIC_SUPABASE_URL=https://TU-PROYECTO-AQUI.supabase.co
   
   # Pega tu "anon public" key aquí
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciO... [TU KEY COMPLETA]
   
   # Pega tu "service_role secret" key aquí
   SUPABASE_SERVICE_ROLE_KEY=eyJhbGciO... [TU KEY COMPLETA]
   ```

6. **Guarda el archivo** (⌘+S) y ciérralo

---

## ✅ Paso 7: Crear Usuarios de Prueba

1. Vuelve a **Supabase Dashboard**

2. En el panel izquierdo, **click en "Authentication"** (icono 👤)

3. **Click en "Add user"** → **"Create new user"**

4. **Crea estos 3 usuarios**:

   **Usuario 1 - Admin:**

   ```
   Email: admin@club.com
   Password: Admin123!
   Auto Confirm User: ✅ (activar)
   ```

   Click "Create user"

   **Importante**: Después de crear, click en el usuario y añade en "User Metadata (raw JSON)":

   ```json
   {
     "role": "admin",
     "full_name": "Administrador"
   }
   ```

   Click "Save"

   **Usuario 2 - Fisio:**

   ```
   Email: fisio@club.com
   Password: Fisio123!
   Auto Confirm User: ✅
   ```

   User Metadata:

   ```json
   {
     "role": "fisio",
     "full_name": "Fisioterapeuta"
   }
   ```

   **Usuario 3 - Jugador:**

   ```
   Email: jugador@club.com
   Password: Jugador123!
   Auto Confirm User: ✅
   ```

   User Metadata:

   ```json
   {
     "role": "jugador",
     "full_name": "Jugador Test"
   }
   ```

---

## 🎉 ¡Listo! Configuración Completa

Ahora puedes ejecutar la aplicación. Continúa con la **Guía de Ejecución**.

---

## 🆘 Solución de Problemas

### ❌ Error: "Invalid API key"

→ Revisa que copiaste COMPLETAS las keys en `.env.local` (son muy largas)

### ❌ Error: "relation players does not exist"

→ No ejecutaste `schema.sql` correctamente. Repite Paso 4

### ❌ No veo jugadores en la app

→ No ejecutaste `seed.sql`. Repite Paso 5

### ❌ No puedo hacer login

→ No creaste los usuarios. Repite Paso 7

---

**¿Dudas?** Cualquier error que veas, cópialo y pégalo para ayudarte.
