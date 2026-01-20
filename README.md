# ⚽ MedSoccer PWA - Gestión de Lesiones en Fútbol

Aplicación web progresiva (PWA) profesional para la gestión integral de lesiones, fisioterapia y readaptación en equipos de fútbol.

## 🌟 Características

- **Dashboard Intuitivo**: Vista general con estadísticas en tiempo real
- **Gestión de Jugadores**: Perfiles completos con estado de salud y alertas de sobrecarga
- **Fisioterapia**: Registro detallado de tratamientos con 15 técnicas y 21 zonas corporales
- **Readaptación**: Constructor de sesiones con ejercicios personalizados por microciclos
- **Historial de Lesiones**: Seguimiento completo desde diagnóstico hasta recuperación
- **Calendario**: Vista mensual de todos los tratamientos y sesiones programadas
- **Sistema de Permisos**: 3 roles (Admin, Fisioterapeuta, Jugador) con acceso personalizado
- **PWA**: Instalable en móviles y tablets para uso en vestuario

## 🛠️ Stack Tecnológico

- **Frontend**: Next.js 15 + React 19 + TypeScript
- **Styling**: Tailwind CSS con sistema de diseño custom (Blanco #FFFFFF + Azul #0055FF)
- **Backend**: Supabase (PostgreSQL + Auth + Storage)
- **Seguridad**: Row Level Security (RLS) a nivel de base de datos
- **Despliegue**: Vercel (recomendado)

## 📋 Requisitos Previos

- **Node.js 18+** ([Descargar aquí](https://nodejs.org))
- **Cuenta de Supabase** ([Crear gratis](https://supabase.com))

## 🚀 Instalación

### 1. Instalar Dependencias

```bash
cd medical-soccer-pwa
npm install
```

### 2. Configurar Supabase

1. Crea un nuevo proyecto en [Supabase](https://supabase.com)
2. Ve a **SQL Editor** y ejecuta los scripts en este orden:
   - `supabase/schema.sql` (crea las tablas y políticas RLS)
   - `supabase/seed.sql` (datos de prueba)

### 3. Variables de Entorno

Crea un archivo `.env.local` en la raíz del proyecto:

```bash
# Supabase (obtén estos valores desde Project Settings > API)
NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=tu-anon-key-aqui
SUPABASE_SERVICE_ROLE_KEY=tu-service-role-key-aqui

# App
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Stripe (opcional - para suscripciones)
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...
```

### 4. Ejecutar en Desarrollo

```bash
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000) en tu navegador.

## 👥 Cuentas de Prueba

Los datos seed incluyen usuarios de ejemplo. Después de ejecutar `seed.sql`, crea estos usuarios manualmente en Supabase Dashboard > Authentication:

| Email | Contraseña | Rol | Permisos |
|-------|-----------|-----|----------|
| <admin@club.com> | Admin123! | admin | Acceso total |
| <fisio@club.com> | Fisio123! | fisio | Gestión de jugadores y tratamientos |
| <jugador@club.com> | Jugador123! | jugador | Solo ve sus propios datos |

## 📊 Estructura de Base de Datos

```
profiles           → Extensión de usuarios con roles
players            → Jugadores del equipo
injuries           → Historial de lesiones
treatments         → Sesiones de fisioterapia
rehab_sessions     → Sesiones de readaptación
wellness_logs      → Registro diario de bienestar (1-5)
exercise_videos    → Biblioteca de videos de ejercicios
```

Todas las tablas tienen **Row Level Security (RLS)** activado para proteger los datos según el rol del usuario.

## 🎨 Sistema de Diseño

La app usa un diseño minimalista y profesional:

- **Colores Primarios**: Blanco (#FFFFFF) y Azul (#0055FF)
- **Tipografía**: Inter (Google Fonts)
- **Animaciones**: Transiciones suaves con Tailwind
- **Iconos**: Lucide React
- **Responsive**: Diseño mobile-first optimizado para tablets en vestuario

## 🔐 Sistema de Permisos

### Admin

✅ Acceso completo a todas las funciones  
✅ Gestión de usuarios  
✅ Configuración del sistema  

### Fisioterapeuta

✅ Ver todos los jugadores  
✅ Crear/editar tratamientos  
✅ Crear/editar sesiones de readaptación  
✅ Ver historial completo  
❌ Gestión de usuarios  

### Jugador

✅ Ver su propio perfil  
✅ Ver sus tratamientos  
✅ Ver sus sesiones asignadas  
✅ Marcar sesiones como completadas  
❌ Ver otros jugadores  
❌ Crear tratamientos  

## 📱 Instalación como PWA

### En iOS (Safari)

1. Abre la app en Safari
2. Toca el botón **Compartir**
3. Selecciona **Añadir a pantalla de inicio**

### En Android (Chrome)

1. Abre la app en Chrome
2. Toca el menú (⋮)
3. Selecciona **Instalar aplicación**

## 🚢 Despliegue en Producción

### Vercel (Recomendado)

1. Conecta tu repositorio a [Vercel](https://vercel.com)
2. Configura las variables de entorno
3. Deploy automático en cada push

```bash
# O usa Vercel CLI
npm install -g vercel
vercel
```

### Variables de Entorno en Producción

Asegúrate de configurar:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `NEXT_PUBLIC_APP_URL` (tu dominio de producción)

## 💰 Preparación para Comercialización

La app está lista para integrar suscripciones con **Stripe**:

### Planes Sugeridos

- **Free**: 1 equipo, 5 jugadores máx, funciones básicas
- **Pro** ($19/mes): 3 equipos, jugadores ilimitados, reportes
- **Team** ($49/mes): Equipos ilimitados, analytics avanzados, soporte prioritario

Para activar Stripe, configura las variables de entorno de Stripe y descomenta el código en `app/api/webhooks/stripe/route.ts`.

## 📚 Próximas Funciones (Roadmap)

- [ ] Generación de informes PDF
- [ ] Gráficos de evolución de lesiones
- [ ] Sistema de notificaciones push
- [ ] Chat entre fisio y jugadores
- [ ] Integración con dispositivos wearables
- [ ] Exportación de datos a Excel

## 🐛 Solución de Problemas

### Error: "Supabase client not configured"

→ Verifica que las variables de entorno estén correctamente configuradas en `.env.local`

### Error: "Row Level Security policy violation"

→ Ejecuta `schema.sql` completo en Supabase SQL Editor

### La PWA no se instala

→ Asegúrate de estar usando HTTPS (en producción) o localhost (desarrollo)

## 📄 Licencia

Este proyecto es de código abierto bajo licencia MIT.

## 🤝 Soporte

Para soporte y consultas:

- Email: <soporte@medsoccer.app>
- Issues: [GitHub Issues](https://github.com/tu-usuario/medical-soccer-pwa/issues)

---

Desarrollado con ❤️ para profesionales del fútbol

**Status**: ✅ Production Ready | 🚀 Deployed on Vercel | 📦 Next.js 16.1.4
