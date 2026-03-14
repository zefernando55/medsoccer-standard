# Configuración de Email en Supabase

## Problema Actual

Los emails de recuperación de contraseña no están llegando.

## Solución

### Opción 1: Usar SMTP personalizado (Recomendado para producción)

1. Ve a **Supabase Dashboard** → **Project Settings** → **Auth**
2. Scroll hasta **SMTP Settings**
3. Activa **Enable Custom SMTP**
4. Configura con tu proveedor de email:
   - **Gmail**:
     - Host: `smtp.gmail.com`
     - Port: `587`
     - Username: tu email de Gmail
     - Password: App Password (no tu contraseña normal)
   - **SendGrid, Mailgun, etc.**: Usa sus credenciales SMTP

### Opción 2: Verificar Email Templates

1. Ve a **Authentication** → **Email Templates**
2. Verifica que el template de **Reset Password** esté configurado
3. Asegúrate de que la URL de redirección sea correcta:

   ```
   {{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=recovery
   ```

### Opción 3: Desarrollo Local (Temporal)

Para desarrollo, puedes ver los emails en los logs:

1. Ve a **Supabase Dashboard** → **Logs** → **Auth Logs**
2. Busca el evento de "password_recovery"
3. Copia el link de recuperación directamente

## Verificar Rate Limits

Si has intentado muchas veces:

1. Ve a **Authentication** → **Rate Limits**
2. Verifica que no estés bloqueado temporalmente
3. Espera 1 hora o aumenta los límites

## Testing

Después de configurar SMTP, prueba:

```sql
-- Forzar envío de email de recuperación
SELECT auth.send_password_recovery_email('zefernando55@icloud.com');
```

## Configuración de Seguridad Adicional

### Habilitar 2FA (Próximo paso)

1. **Authentication** → **Providers**
2. Activar **Phone Auth** o **TOTP (Authenticator App)**
3. Configurar en el perfil de usuario
