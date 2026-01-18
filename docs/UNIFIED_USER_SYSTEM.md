# 🔐 Sistema de Usuarios Unificado

## Descripción

Este sistema permite crear usuarios (staff y jugadores) de forma unificada, garantizando que:
- El usuario tenga cuenta en **Supabase Auth** (para login en web/móvil)
- Tenga un **perfil** en la tabla `profiles` con su rol
- Tenga su registro en **staff** o **players** con el mismo ID

## Ventajas

✅ **Un solo UUID** para todo: auth, profiles, y staff/players
✅ **Login inmediato** para nuevos miembros
✅ **Sin inconsistencias** de Foreign Keys
✅ **Roles automáticos** correctamente asignados

---

## 🚀 Configuración Inicial

### Paso 1: Ejecutar el script SQL

1. Ve a tu Dashboard de Supabase → **SQL Editor**
2. Copia y ejecuta el contenido de:
   ```
   /supabase/migrations/unified_user_system.sql
   ```

### Paso 2: Verificar las variables de entorno

Asegúrate de tener en `.env.local`:
```env
NEXT_PUBLIC_SUPABASE_URL=tu_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=tu_anon_key
SUPABASE_SERVICE_ROLE_KEY=tu_service_role_key  # ¡IMPORTANTE!
```

> ⚠️ El `SUPABASE_SERVICE_ROLE_KEY` es necesario para que la API pueda crear usuarios. 
> Encuéntralo en: Dashboard → Settings → API → `service_role` (secret)

---

## 📝 Uso

### Crear nuevo Staff

1. Ve a **Staff** en el dashboard
2. Clic en **Nuevo Staff**
3. Rellena los datos básicos (nombre, apellido, rol)
4. **Activa** el switch "Cuenta de Acceso"
5. Ingresa email y contraseña temporal
6. Clic en **Crear Staff con Cuenta**

El sistema creará:
- Usuario en Supabase Auth
- Perfil en `profiles` con el rol asignado
- Registro en `staff` con el mismo ID

### Crear nuevo Jugador

1. Ve a **Jugadores** en el dashboard
2. Clic en **Nuevo Jugador**
3. Rellena los datos del jugador
4. (Opcional) Activa "Cuenta de Acceso" si quieres que use la app móvil
5. Si activaste la cuenta, ingresa email y contraseña
6. Clic en **Guardar** o **Crear con Cuenta**

---

## 🔄 Flujo de IDs

```
┌─────────────────────────────────────────────────────────────┐
│                      STAFF NUEVO                             │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│   API: POST /api/users                                       │
│          ↓                                                   │
│   1. auth.admin.createUser() → userId                        │
│          ↓                                                   │
│   2. profiles.upsert({ id: userId, ... })                    │
│          ↓                                                   │
│   3. staff.insert({ id: userId, ... })  ← MISMO ID           │
│                                                              │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                     JUGADOR NUEVO                            │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│   API: POST /api/users                                       │
│          ↓                                                   │
│   1. auth.admin.createUser() → userId                        │
│          ↓                                                   │
│   2. profiles.upsert({ id: userId, role: 'jugador' })        │
│          ↓                                                   │
│   3. players.insert({ user_id: userId, ... })  ← VINCULADO   │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

---

## 📱 Acceso Móvil

Una vez creado con cuenta:

### Staff
- Puede iniciar sesión en la app móvil
- Ve todos los eventos del calendario
- Puede gestionar sesiones y tratamientos

### Jugador
- Puede iniciar sesión con su email/contraseña
- Ve solo SUS eventos asignados
- Puede registrar wellness diario
- Puede valorar el RPE de sus sesiones

---

## 🔧 Solución de Problemas

### Error: "Email already registered"
El email ya existe en Supabase Auth. Usa otro email o elimina el usuario existente.

### Error: "invalid input syntax for type uuid"
Verifica que el `SUPABASE_SERVICE_ROLE_KEY` esté correctamente configurado.

### El staff/jugador no aparece en la lista
Recarga la página. Si persiste, verifica en Supabase que el registro se creó correctamente.

### El usuario no puede hacer login
1. Verifica que el email esté confirmado (el sistema lo auto-confirma)
2. Verifica que la contraseña tenga al menos 6 caracteres
3. Revisa en Dashboard → Authentication → Users que el usuario exista

---

## 📊 Roles del Sistema

| Rol en profiles | Descripción | Acceso |
|-----------------|-------------|--------|
| `admin` | Administrador | Todo |
| `medico` | Médico | Lesiones, consultas, jugadores |
| `fisio` | Fisioterapeuta | Tratamientos, sesiones |
| `readaptador` | Preparador físico | Sesiones, readaptación |
| `jugador` | Jugador | Solo su información |

---

## 🗄️ Estructurade Tablas

```sql
-- auth.users (manejado por Supabase)
id, email, encrypted_password, ...

-- profiles
id (= auth.users.id), email, full_name, role, ...

-- staff
id (= profiles.id), first_name, last_name, role, email, ...

-- players
id (UUID propio), name, user_id (= profiles.id), ...
```

---

## Próximos Pasos

1. [ ] Implementar cambio de contraseña obligatorio en primer login
2. [ ] Añadir sistema de invitaciones por email
3. [ ] Crear página de administración de usuarios
4. [ ] Implementar logs de auditoría
