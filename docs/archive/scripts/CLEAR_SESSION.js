// Script para limpiar sesión de Supabase en desarrollo

// Ejecutar en la consola del navegador (F12 → Console)

// 1. Limpiar localStorage
localStorage.clear()

// 2. Limpiar sessionStorage
sessionStorage.clear()

// 3. Limpiar cookies de Supabase
document.cookie.split(";").forEach(function (c) {
    document.cookie = c.replace(/^ +/, "").replace(/=.*/, "=;expires=" + new Date().toUTCString() + ";path=/");
});

// 4. Recargar la página
window.location.href = '/login'

console.log('✅ Sesión limpiada. Redirigiendo a login...')
