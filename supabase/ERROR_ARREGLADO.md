# 🔧 Solución Definitiva al Error de Supabase

## ❌ El Problema

No puedes crear datos de prueba sin tener usuarios reales primero, porque `profiles` necesita que el usuario exista en `auth.users`.

## ✅ Solución Simple - Cambia el Orden

### Paso A: Ejecuta schema.sql (Ya lo hiciste ✓)

### Paso B: Crea los usuarios PRIMERO

1. Ve a Supabase Dashboard
2. Click en **Authentication** (icono 👤)
3. Click en **"Add user"** → **"Create new user"**

**Crea solo este usuario por ahora:**

```
Email: fisio@club.com
Password: Fisio123!
Auto Confirm User: ✅ (activar checkbox)
```

1. Click **"Create user"**

2. **MUY IMPORTANTE**: Después de crear el usuario:
   - Click en el usuario `fisio@club.com` que acabas de crear
   - Verás su información
   - **COPIA su ID** (es algo como: `a1b2c3d4-5678-90ab-cdef-1234567890ab`)
   - Guárdalo temporalmente

3. Scroll abajo hasta **"User Metadata (raw JSON)"**
4. Añade este JSON:

   ```json
   {
     "role": "fisio",
     "full_name": "Fisioterapeuta"
   }
   ```

8. Click **"Save"**

### Paso C: Edita seed.sql con el ID real

1. Abre el archivo `seed.sql` que tienes en Supabase SQL Editor

2. Busca todas las líneas que dicen:

   ```sql
   '00000000-0000-0000-0000-000000000001'
   ```

3. **Reemplázalas** con el ID real que copiaste (el del usuario <fisio@club.com>)

4. Hay 13 líneas que cambiar:
   - Línea 53: Tratamiento 1
   - Línea 54: Tratamiento 2
   - Línea 55: Tratamiento 3
   - Línea 56: Tratamiento 4
   - Línea 57: Tratamiento 5
   - Línea 60: Tratamiento 6
   - Línea 61: Tratamiento 7
   - Línea 62: Tratamiento 8
   - Línea 63: Tratamiento 9
   - Línea 64: Tratamiento 10
   - Línea 80: Sesión 1
   - Línea 88: Sesión 2
   - Línea 96: Sesión 3

**Ejemplo:**

```sql
-- Antes:
('a2222222...', 'b1111111...', '00000000-0000-0000-0000-000000000001', 'Masaje deportivo', ...)

-- Después (con TU ID real):
('a2222222...', 'b1111111...', 'a1b2c3d4-5678-90ab-cdef-1234567890ab', 'Masaje deportivo', ...)
```

### Paso D: Ejecuta seed.sql

1. Una vez reemplazados todos los IDs
2. Click en **"Run"** en Supabase SQL Editor
3. ✅ Ahora SÍ debería funcionar sin errores

---

## 🎯 Opción Alternativa (Más Fácil)

Si esto te parece complicado, puedo crear una versión simplificada del seed que NO incluya tratamientos ni sesiones de prueba, solo jugadores y lesiones. Así no necesitas buscar/reemplazar IDs.

**¿Prefieres que te cree el seed simplificado?** Solo tienes que decírmelo.

---

## ✅ Después de que funcione

1. Crea los otros 2 usuarios (<admin@club.com> y <jugador@club.com>)
2. Configura `.env.local`
3. Ejecuta la app

**¿Quieres el seed simplificado o prefieres seguir estos pasos?**
