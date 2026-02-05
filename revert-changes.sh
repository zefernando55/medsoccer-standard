#!/bin/bash
# Script para revertir todos los cambios en los archivos modificados

echo "Revirtiendo cambios en InjuryCalendar.tsx..."
git checkout HEAD -- "components/InjuryCalendar.tsx"

echo "Revirtiendo cambios en InjuriesPageClient.tsx..."
git checkout HEAD -- "components/InjuriesPageClient.tsx"

echo "Revirtiendo cambios en ReadaptationSessionForm.tsx..."
git checkout HEAD -- "components/ReadaptationSessionForm.tsx"

echo "Revirtiendo cambios en app/(dashboard)/injuries/page.tsx..."
git checkout HEAD -- "app/(dashboard)/injuries/page.tsx"

echo "Revirtiendo cambios en lib/i18n/dictionaries/es.ts..."
git checkout HEAD -- "lib/i18n/dictionaries/es.ts"

echo "✅ Todos los cambios revertidos. La aplicación debería funcionar como en Vercel."
