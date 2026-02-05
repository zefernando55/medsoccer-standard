# ✅ Implementación Completa: Vinculación de Carga Externa con Sesiones

## 🎯 Objetivo Completado

Los datos de GPS/Catapult ahora se vinculan automáticamente con las sesiones de readaptación y prevención, mostrando toda la información de carga externa directamente en la vista de cada sesión.

---

## 📦 Cambios Implementados

### 1. **Base de Datos** ✅

**Archivo**: `supabase/migrations/20260203000001_link_external_load_to_sessions.sql`

**Cambios**:

- ✅ Añadida columna `session_id` a la tabla `external_load`
- ✅ Añadida columna `matched_automatically` (boolean) para saber si fue vinculación automática
- ✅ Añadida columna `match_confidence` (0-100) para medir la calidad del match
- ✅ Creado trigger automático que vincula datos al importar desde Catapult
- ✅ Creado índice en `session_id` para optimizar consultas
- ✅ Backfill automático de datos históricos existentes

**Lógica de Matching**:

```
Confianza 95%: Misma fecha + tipo coincidente (Rehab→readaptation, Training→prevention)
Confianza 75%: Misma fecha, cualquier tipo
Confianza 50%: Dentro de ±1 día
```

Solo vincula automáticamente si confianza ≥ 75%

---

### 2. **Backend - Consulta de Sesión** ✅

**Archivo**: `app/(dashboard)/sessions/[id]/page.tsx`

**Cambios**:

- ✅ Actualizada consulta de `external_load` para priorizar `session_id`
- ✅ Fallback a búsqueda por `player_id` + `date` si no hay vinculación directa
- ✅ Consulta optimizada con operador `.or()` de Supabase

**Antes**:

```typescript
.eq('player_id', session.player_id)
.eq('date', session.session_date)
```

**Después**:

```typescript
.or(`session_id.eq.${id},and(player_id.eq.${session.player_id},date.eq.${session.session_date.split('T')[0]})`)
```

---

### 3. **Frontend - Componente de Readaptación** ✅

**Archivo**: `components/ReadaptationSessionForm.tsx`

**Cambios**:

- ✅ Añadido badge visual "Vinculado" con nivel de confianza
- ✅ Mostrar `session_label` de Catapult (ej: "MD-1", "Readapt")
- ✅ Iconos de enlace (LinkIcon) para indicar vinculación automática
- ✅ Colores distintivos:
  - 🟢 Verde esmeralda: Datos vinculados automáticamente
  - 🔵 Azul: Session label de Catapult

**Aspecto Visual**:

```
┌─────────────────────────────────────────────────────────┐
│ 🔵 Rendimiento Externo (GPS)                           │
│ Sincronización automática de carga externa             │
│ [🔗 Vinculado (95%)] [MD-1]                            │
└─────────────────────────────────────────────────────────┘
```

---

### 4. **Frontend - Componente de Prevención** ✅

**Archivo**: `components/SessionForm.tsx`

**Cambios**:

- ✅ Mismo sistema de badges que ReadaptationSessionForm
- ✅ Indicador de vinculación automática
- ✅ Mostrar confianza del match

---

## 🚀 Cómo Funciona

### Flujo Automático (Recomendado)

1. **Creas una sesión** de readaptación/prevención para un jugador el 28/01/2026
2. **Importas datos de Catapult** (que incluyen actividad del 28/01)
3. **El trigger automático** vincula los datos si:
   - ✅ Mismo jugador
   - ✅ Misma fecha
   - ✅ Tipo compatible (opcional, pero mejora confianza)
4. **Aparece automáticamente** en la vista de la sesión con badge verde

### Flujo Manual (Si es necesario)

Si necesitas vincular manualmente:

```sql
UPDATE external_load 
SET session_id = 'ID_DE_LA_SESION',
    matched_automatically = FALSE,
    match_confidence = 100.0
WHERE player_id = 'ID_DEL_JUGADOR'
  AND date = '2026-01-28';
```

---

## 📊 Datos Mostrados en la Sesión

Cuando hay datos de GPS vinculados, se muestra:

### Métricas de Volumen

- ✅ Distancia Total (m)
- ✅ Player Load (ua)
- ✅ Distancia/min (m/min)

### Métricas de Intensidad

- ✅ Velocidad Máxima (km/h)
- ✅ HSR Total (m)
- ✅ HSR por bandas (21-24, 24-28, +28 km/h)
- ✅ Esfuerzos HSR (n)

### Métricas Neuromusculares

- ✅ Aceleraciones +3 (n)
- ✅ Deceleraciones +3 (n)
- ✅ HMLD (m)

### Métricas Fisiológicas

- ✅ FC Máxima (bpm y %)
- ✅ Tiempo en Zona Roja (min)
- ✅ Running Imbalance (%)

**Cada métrica incluye**:

- 📊 Valor absoluto
- 📈 Porcentaje respecto al máximo en partido
- 🚦 Semáforo de intensidad (verde/naranja/rojo)

---

## 🔍 Verificación

### Ver datos vinculados automáticamente

```sql
SELECT 
    el.date,
    p.name as jugador,
    s.session_type,
    el.session_label,
    el.match_confidence,
    el.matched_automatically
FROM external_load el
JOIN players p ON p.id = el.player_id
LEFT JOIN sessions s ON s.id = el.session_id
WHERE el.matched_automatically = TRUE
ORDER BY el.date DESC
LIMIT 20;
```

### Ver datos SIN vincular

```sql
SELECT 
    el.date,
    p.name as jugador,
    el.session_label,
    el.total_distance,
    el.max_speed
FROM external_load el
JOIN players p ON p.id = el.player_id
WHERE el.session_id IS NULL
ORDER BY el.date DESC
LIMIT 20;
```

---

## 🎨 Ejemplo de Uso

### En el código

```typescript
// Los datos ya vienen vinculados desde el servidor
const { data: session } = await supabase
  .from('sessions')
  .select(`
    *,
    external_load (
      total_distance,
      max_speed,
      hsr_total,
      player_load,
      matched_automatically,
      match_confidence,
      session_label
    )
  `)
  .eq('id', sessionId)
  .single();

// Mostrar en UI
{session.external_load && (
  <div>
    <h3>Datos GPS</h3>
    {session.external_load.matched_automatically && (
      <Badge>Vinculado ({session.external_load.match_confidence}%)</Badge>
    )}
    <p>Distancia: {session.external_load.total_distance}m</p>
  </div>
)}
```

---

## 🛠️ Próximos Pasos Sugeridos

1. **Dashboard de Vinculación**
   - Crear vista para revisar/corregir vinculaciones automáticas
   - Permitir vincular/desvincular manualmente desde UI

2. **Alertas de Datos No Vinculados**
   - Notificar cuando hay datos GPS sin sesión asociada
   - Sugerir sesiones candidatas para vincular

3. **Estadísticas de Vinculación**
   - Mostrar % de sesiones con datos GPS
   - Identificar jugadores con datos faltantes

4. **Mejoras en el Matching**
   - Considerar hora de inicio de sesión
   - Usar tags de Catapult para mejorar precisión

---

## 📝 Notas Importantes

- ✅ **Retrocompatibilidad**: Las sesiones sin datos GPS siguen funcionando normalmente
- ✅ **Performance**: Índices optimizados para consultas rápidas
- ✅ **Flexibilidad**: Puedes vincular/desvincular manualmente si es necesario
- ✅ **Auditoría**: Todas las vinculaciones automáticas quedan registradas con su nivel de confianza
- ✅ **Datos históricos**: El backfill vinculó automáticamente datos existentes

---

## 🎉 Resultado Final

Ahora cuando abres una sesión de readaptación o prevención:

1. **Si hay datos GPS del mismo día** → Se muestran automáticamente
2. **Badge verde** → Indica que fue vinculación automática
3. **Porcentaje de confianza** → Muestra qué tan seguro es el match
4. **Session label** → Muestra el código de Catapult (MD-1, etc.)
5. **Todas las métricas GPS** → Visibles con semáforo de intensidad

**¡El sistema está completamente funcional y listo para usar!** 🚀
