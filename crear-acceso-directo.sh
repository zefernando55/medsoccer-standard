#!/bin/bash

# Script para crear acceso directo en el Escritorio
# Este script creará un icono en tu escritorio para ejecutar MedSoccer

# Colores
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}Creando acceso directo en el Escritorio...${NC}"

# Crear el archivo .command (se ejecuta con doble click en macOS)
DESKTOP_PATH="$HOME/Desktop/⚽ MedSoccer.command"
PROJECT_SCRIPT="/Users/fernandorodriguezlopez/.gemini/antigravity/scratch/medical-soccer-pwa/ejecutar-app.sh"

# Crear el acceso directo
cat > "$DESKTOP_PATH" << 'EOF'
#!/bin/bash
/Users/fernandorodriguezlopez/.gemini/antigravity/scratch/medical-soccer-pwa/ejecutar-app.sh
EOF

# Dar permisos de ejecución
chmod +x "$DESKTOP_PATH"

echo -e "${GREEN}✅ Acceso directo creado en el Escritorio${NC}"
echo ""
echo "Ahora puedes:"
echo "1. Ir a tu Escritorio"
echo "2. Hacer doble click en '⚽ MedSoccer.command'"
echo "3. La app se ejecutará automáticamente"
echo ""
