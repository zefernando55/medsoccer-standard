# 🔧 Traducciones Faltantes - InjuryDetailClient.tsx

## Claves a Agregar en Diccionarios (ES/EN/FR/RU)

```typescript
injuries: {
    detail: {
        // General
        updated_success: 'Lesión actualizada correctamente',
        delete_error: 'Error al eliminar',
        
        // Activity types
        activity_training: 'Entrenamiento',
        activity_friendly: 'Partido amistoso',
        activity_official: 'Partido oficial',
        activity_daily: 'Actividad diaria',
        
        // Contact types
        contact_none: 'No contacto',
        contact_direct: 'Contacto directo',
        contact_indirect: 'Contacto indirecto',
        
        // Injury types
        type_bone: 'Ósea',
        type_joint: 'Articular',
        type_muscle: 'Muscular',
        type_tendon: 'Tendinosa',        type_ligament: 'Ligamentosa',
        type_other: 'Otro',
        
        // Labels
        mechanism_label: 'Descripción del mecanismo',
        video_attach: 'Adjuntar video',
        new_test: 'Nueva prueba',
        add_treatment: 'Añadir Tratamiento',
        add_session: 'Añadir Sesión',
        unknown_staff: 'Desconocido',
        no_objective: 'Sin objetivo',
        
        // Tabs
        tab_treatments: 'Tratamientos',
        tab_sessions: 'Sesiones',
        
        // Medical discharge criteria
        criteria_medical: 'Criterios Alta Médica',
        criteria_sport: 'Criterios Alta Deportiva',
        criteria_competitive: 'Criterios Alta Competitiva',
        add_criterion: 'Añadir criterio',
        criteria_completed: 'Criterio completado',
        
        // Buttons
        save_changes: 'Guardar Cambios',
        saving: 'Guardando...',
        delete_injury: 'Eliminar Lesión',
        
        // Placeholders
        diagnosis_placeholder: 'Diagnóstico exacto...',
        zone_placeholder: 'Zona afectada...',
        notes_placeholder: 'Observaciones clínicas...',
    }
}
```

---

## ⚠️ **Problema: Archivo Demasiado Grande**

**InjuryDetailClient.tsx** tiene **870 líneas** con decenas de strings hardcoded. Hacerlo manualmente tomaría **60-90 minutos**.

## 🎯 **Solución Propuesta:**

### **OPCIÓN 1: Script Automatizado (Recomendado)**

Creo un script que:

1. Busca TODOS los strings hardcoded en el archivo
2. Los reemplaza automáticamente por `t('key')`
3. Genera las traducciones automáticamente
4. Actualiza los 4 diccionarios

**Ventajas:**

- ✅ Rápido (10-15 minutos)
- ✅ Cubre el 95% del trabajo
- ⚠️ Requiere revisión manual después

**Desventajas:**

- ❌ Puede tener algunos errores menores
- ❌ Necesita ajustes manuales

### **OPCIÓN 2: Manual Completo**

Hacemos TODO a mano siguiendo el patrón de NewInjuryClient.

**Ventajas:**

- ✅ 100% preciso
- ✅ Control total

**Desventajas:**

- ❌ Lento (2-3 horas para todos los componentes)
- ❌ Tedioso

### **OPCIÓN 3: Híbrido Pragmático**

1. Yo hago los **5 campos más visibles** ahora (15 mins)
2. Te doy lista completa de strings
3. Tú continúas cuando tengas tiempo

**Ventajas:**

- ✅ Lo crítico funciona YA
- ✅ Tienes la lista para continuar
- ✅ Más flexible

---

## 🤔 **¿Qué prefieres?**

**A)** Script automatizado (rápido pero requiere revisión)  
**B)** Completo manual (lento pero perfecto)  
**C)** Híbrido: arreglo los 5 campos principales ahora

**Mi recomendación:** **Opción C** → Te permite usar la app mientras terminas el resto gradualmente.
