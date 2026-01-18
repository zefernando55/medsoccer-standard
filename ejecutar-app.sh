#!/bin/bash

# Script para ejecutar MedSoccer PWA
# Creado automáticamente

# Colores para mensajes
GREEN='\033[0;32m'
BLUE='\033[0;34m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Banner
echo -e "${BLUE}"
echo "╔═══════════════════════════════════════╗"
echo "║     ⚽ MEDSOCCER PWA                  ║"
echo "║     Gestión de Lesiones en Fútbol    ║"
echo "╚═══════════════════════════════════════╝"
echo -e "${NC}"

# Directorio del proyecto
PROJECT_DIR="/Users/fernandorodriguezlopez/.gemini/antigravity/scratch/medical-soccer-pwa"

# Ir al directorio del proyecto
cd "$PROJECT_DIR" || {
    echo -e "${RED}❌ Error: No se pudo encontrar el directorio del proyecto${NC}"
    exit 1
}

# Verificar que existe .env.local
if [ ! -f ".env.local" ]; then
    echo -e "${RED}❌ Error: No existe el archivo .env.local${NC}"
    echo ""
    echo "Por favor, configura Supabase primero:"
    echo "1. Abre: GUIA_SUPABASE.md"
    echo "2. Sigue los pasos para configurar Supabase"
    echo "3. Vuelve a ejecutar este script"
    echo ""
    read -p "Presiona Enter para salir..."
    exit 1
fi

# Verificar que node_modules existe
if [ ! -d "node_modules" ]; then
    echo -e "${BLUE}📦 Instalando dependencias por primera vez...${NC}"
    npm install
    echo ""
fi

# Iniciar el servidor
echo -e "${GREEN}🚀 Iniciando MedSoccer PWA...${NC}"
echo ""
echo -e "La aplicación se abrirá en: ${BLUE}http://localhost:3000${NC}"
echo ""
echo -e "${GREEN}✅ Servidor corriendo. NO CIERRES esta ventana.${NC}"
echo ""
echo "Para detener el servidor: Presiona Ctrl+C"
echo ""
echo "═══════════════════════════════════════"
echo ""

# Abrir el navegador automáticamente después de 3 segundos
(sleep 3 && open http://localhost:3000) &

# Ejecutar Next.js
npm run dev
