# 🚀 Guía de Publicación Apple App Store - Medsoccer Pro

Esta guía contiene los pasos técnicos finales y la información necesaria para superar la revisión de Apple (App Store Review Guidelines).

## 1. 👥 Cuenta de Prueba (MANDATORIO)

Apple requiere una cuenta de usuario real para probar la app. No sirve un "Sign Up" vacío.

* **Email**: `test-apple@medsoccerpro.com`
* **Password**: `Medsoccer2026!`
* **Contenido**: Asegúrate de que este jugador tenga al menos:
  * Una sesión programada para "Hoy" en el calendario.
  * Algún historial de lesiones o valoraciones para que el revisor vea datos reales.

## 2. 🖼️ Activos Visuales (Assets)

Los archivos actuales en `./assets` son placeholders de baja resolución. Debes reemplazarlos:

* **Icono**: `icon.png` (1024x1024px, sin transparencias).
* **Splash**: `splash-icon.png` (Mínimo 1242x2436px).
* **Adaptive Icon (Android)**: `adaptive-icon.png` e `icon.png`.

## 3. 📄 URLs Legales y de Soporte

He configurado la app para que use estos dominios. Asegúrate de que estén operativos:

* **Política de Privacidad**: `https://medsoccerpro.com/privacy`
* **Términos de Servicio**: `https://medsoccerpro.com/terms`
* **Soporte (Marketing URL)**: `https://medsoccerpro.com`

## 4. 🔑 Permisos (infoPlist)

Ya están configurados en `app.json`, pero recuerda que si añades nuevas funciones (ej. Bluetooth), debemos añadir el mensaje correspondiente.

* **FaceID**: Configurado.
* **Cámara**: Configurado.
* **Galería**: Configurado.

## 5. 🛠️ Comandos de Compilación (EAS Build)

Para generar el archivo `.ipa` para subir a TestFlight:

```bash
# 1. Instalar EAS CLI si no lo tienes
npm install -g eas-cli

# 2. Login en Expo
eas login

# 3. Configurar el proyecto (si es la primera vez)
eas build:configure

# 4. Compilar para producción (iOS)
eas build --platform ios --profile production
```

## 6. ⚠️ Puntos Críticos de Rechazo (Evitarlos)

1. **Eliminación de Cuenta**: Ya implementada en Ajustes de Seguridad ✅.
2. **Manejo de Errores**: La app no debe cerrarse inesperadamente (crash) si no hay internet (implementado modo offline ✅).
3. **Metadatos**: La descripción en App Store Connect debe coincidir con las funciones de la app.

---

*Generado por Antigravity AI Assistant para Medsoccer Pro.*
