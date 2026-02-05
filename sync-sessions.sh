#!/bin/bash
# Script para copiar las sesiones de producción a local

echo "🔄 Copiando sesiones de producción a base de datos local..."

# Primero, exporta las sesiones de producción
npx supabase db dump --db-url "$DATABASE_URL" --data-only -f backup_sessions.sql -t sessions

# Luego, impórtalas a tu base de datos local
npx supabase db reset
psql "$LOCAL_DATABASE_URL" < backup_sessions.sql

echo "✅ Sesiones copiadas correctamente"
