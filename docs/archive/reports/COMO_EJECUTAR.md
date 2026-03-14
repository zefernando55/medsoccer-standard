# 🚀 Cómo Ejecutar MedSoccer PWA

¡Todo está listo! Aquí tienes 3 formas de ejecutar la aplicación:

---

## 🎯 Opción 1: ACCESO DIRECTO EN EL ESCRITORIO (Más Fácil)

1. **Ve a tu Escritorio** (Escritorio de Mac)

2. **Busca el archivo**: `⚽ MedSoccer.command`

3. **Haz doble click** en él

4. Se abrirá una Terminal y después de 3 segundos **tu navegador se abrirá automáticamente** en `http://localhost:3000`

5. **¡Listo!** Ya puedes usar la aplicación

**Para detener la app:**

- Ve a la Terminal que se abrió
- Presiona `Ctrl + C`
- O simplemente cierra la ventana de Terminal

---

## 💻 Opción 2: Desde Terminal (Manual)

1. **Abre Terminal** (⌘ + Espacio, escribe "Terminal")

2. **Copia y pega este comando**:

   ```bash
   cd /Users/fernandorodriguezlopez/.gemini/antigravity/scratch/medical-soccer-pwa
   ```

3. **Ejecuta la app**:

   ```bash
   ./ejecutar-app.sh
   ```

4. **Abre tu navegador** y ve a: `http://localhost:3000`

---

## 🔧 Opción 3: Con NPM (Para Desarrolladores)

```bash
cd /Users/fernandorodriguezlopez/.gemini/antigravity/scratch/medical-soccer-pwa
npm run dev
```

Abre: `http://localhost:3000`

---

## ✅ ANTES DE EJECUTAR - Checklist

Asegúrate de haber completado:

- [x] ✅ Node.js instalado (ya lo hiciste)
- [x] ✅ Dependencias instaladas (ya lo hicimos - 373 paquetes)
- [ ] ⚠️ **Supabase configurado** → Si NO lo has hecho, abre: `GUIA_SUPABASE.md`
- [ ] ⚠️ **Archivo `.env.local` creado** → Debe estar en la carpeta del proyecto

---

## 🌐 Acceder a la Aplicación

Una vez ejecutada, abre tu navegador en:

```
http://localhost:3000
```

**Usuarios de prueba** (después de configurar Supabase):

| Email | Contraseña | Rol |
|-------|-----------|-----|
| <admin@club.com> | Admin123! | Administrador |
| <fisio@club.com> | Fisio123! | Fisioterapeuta |
| <jugador@club.com> | Jugador123! | Jugador |

---

## 🛑 Cómo Detener la Aplicación

1. Ve a la ventana de Terminal donde está corriendo
2. Presiona `Ctrl + C`
3. La aplicación se detendrá

**O simplemente cierra la ventana de Terminal**

---

## 🆘 Solución de Problemas

### ❌ "Cannot find module 'next'"

```bash
npm install
```

### ❌ "Port 3000 is already in use"

Otro programa está usando el puerto 3000. Opciones:

1. Cierra otras aplicaciones que puedan usar ese puerto
2. O cambia el puerto en `package.json`:

   ```json
   "dev": "next dev -p 3001"
   ```

### ❌ "Supabase client not configured"

No configuraste Supabase. Sigue: `GUIA_SUPABASE.md`

### ❌ Pantalla en blanco

1. Abre Consola del navegador (F12)
2. Revisa errores
3. Probablemente falta configurar `.env.local`

---

## 📱 Instalar como PWA (Opcional)

Una vez que la app esté corriendo:

**En Safari (Mac):**

1. Click en menú "Compartir"
2. "Añadir a Dock"

**En Chrome:**

1. Click en el icono de instalación (⊕) en la barra de direcciones
2. "Instalar"

---

## 📂 Archivos Importantes

```
medical-soccer-pwa/
├── GUIA_SUPABASE.md          ← Guía de configuración Supabase
├── COMO_EJECUTAR.md           ← Este archivo
├── ejecutar-app.sh            ← Script de ejecución
├── .env.local                 ← TUS claves de Supabase (créalo)
└── README.md                  ← Documentación técnica
```

---

## 🎓 Próximos Pasos

1. **Configura Supabase** si no lo has hecho → `GUIA_SUPABASE.md`
2. **Ejecuta la app** → Doble click en `⚽ MedSoccer.command`
3. **Haz login** con `admin@club.com / Admin123!`
4. **Explora** el dashboard y funcionalidades

---

**¿Dudas?** Si ves algún error, cópialo y compártelo para ayudarte.
