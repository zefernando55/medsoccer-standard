#!/bin/bash
cd mobile
echo "🧹 Limpiando proyecto móvil..."
rm -rf node_modules
rm -rf package-lock.json
rm -rf .expo
rm -rf .metro
watchman watch-del-all 2>/dev/null
npm cache clean --force

echo "📦 Instalando dependencias desde cero..."
npm install --legacy-peer-deps

echo "✨ Listo. Ahora intenta arrancar de nuevo."
