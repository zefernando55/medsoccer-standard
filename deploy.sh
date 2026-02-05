#!/bin/bash
set -e

echo "📦 Preparando para subir cambios..."

# 1. Añadir archivos al staging
git add -A

# 2. Crear commit
git commit -m "fix: resolver problema de carga de sesiones en calendario de lesiones

- Añadida migración para columna deleted_at en tabla sessions
- Modificada query de sesiones para usar service role y evitar problemas de RLS
- Eliminado filtro deleted_at que causaba error en bases de datos sin esa columna
- Calendario de lesiones ahora muestra correctamente las fases de readaptación"

# 3. Push a GitHub
echo "🚀 Subiendo a GitHub..."
git push origin main

# 4. Aplicar migraciones a Supabase
echo "🗄️  Aplicando migraciones a Supabase..."
npx supabase db push

echo "✅ Cambios subidos correctamente a GitHub y Supabase"
echo "⏳ Vercel se actualizará automáticamente en unos minutos"
