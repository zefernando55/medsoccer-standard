# Mejoras en Consultas Médicas - Historial Persistente

## ✅ Cambios Completados

### 1. **Pantalla 2: Motivo y Evaluación Médica**

- ✅ Cambiado "Notas Profesionales" → **"Evaluación"**

### 2. **Pantalla 4: Información Adicional**

- ✅ Eliminada sección de **Información de Seguro**
- ✅ Eliminada sección de **Urgencia**
- ✅ Ahora solo contiene: Carga de archivos + Consentimiento

### 3. **Nuevas Tablas de Base de Datos** (SQL Creado)

Se han creado 6 tablas para historial médico persistente:

#### `player_allergies` - Alergias

- Alérgeno, severidad (leve/moderada/grave), reacción
- Fecha de diagnóstico, notas
- Flag `is_active` para alergias que ya no aplican

#### `player_medications` - Medicación Actual

- Nombre del medicamento, dosificación, frecuencia
- Razón, fechas de inicio/fin
- Flag `is_active` para medicación actual vs histórica

#### `player_surgeries` - Cirugías Previas

- Tipo de cirugía, parte del cuerpo, fecha
- Hospital, cirujano, complicaciones
- Notas de recuperación

#### `player_chronic_conditions` - Enfermedades Crónicas

- Nombre de la condición, fecha de diagnóstico
- Severidad, tratamiento
- Flag `is_controlled`

#### `player_family_history` - Antecedentes Familiares

- Relación (padre, madre, hermano, abuelo)
- Condición, edad de inicio
- Notas adicionales

#### `player_habits` - Hábitos

- Tipo: tabaco, alcohol, drogas, café, ejercicio, sueño, dieta, otro
- Frecuencia, cantidad
- Fechas de inicio/fin
- Flag `is_current` para hábitos actuales vs pasados

## 🔄 Próximos Pasos (Pendientes)

### 1. **Ejecutar Migración SQL**

```sql
-- Archivo: supabase/migrations/20260212000021_medical_history_tables.sql
-- Ejecutar en Supabase Dashboard → SQL Editor
```

### 2. **Actualizar Pantalla 3 del Formulario**

Transformar cada campo de texto libre en un **portal de registros históricos**:

#### Componente: `MedicalHistoryPortal.tsx`

```tsx
// Para cada tipo de antecedente (alergias, medicaciones, etc.)
- Mostrar lista de registros existentes del jugador
- Botón "+ Añadir Nuevo"
- Modal para añadir/editar cada registro
- Asociar registro con la consulta actual
```

#### Flujo de Usuario

```
1. Médico abre consulta para Jugador A
2. En Pantalla 3, ve:
   - Alergias: "Penicilina (2023)", "Polen (2024)"
   - Medicación: "Ibuprofeno 400mg (Actual)"
   - Cirugías: "Menisco rodilla izq. (2022)"
3. Médico añade nueva alergia: "Mariscos"
4. Al guardar consulta, se crea registro en player_allergies
5. Próxima consulta del Jugador A ya mostrará las 3 alergias
```

### 3. **Crear Componentes de Portal**

#### `AllergiesPortal.tsx`

- Lista de alergias del jugador
- Formulario: Alérgeno, Severidad, Reacción, Fecha
- Marcar como inactiva

#### `MedicationsPortal.tsx`

- Lista de medicaciones (actuales y pasadas)
- Formulario: Medicamento, Dosis, Frecuencia, Razón, Fechas
- Marcar como activa/inactiva

#### `SurgeriesPortal.tsx`

- Lista de cirugías
- Formulario: Tipo, Parte del cuerpo, Fecha, Hospital, Cirujano, Complicaciones

#### `ChronicConditionsPortal.tsx`

- Lista de condiciones crónicas
- Formulario: Condición, Fecha diagnóstico, Severidad, Tratamiento, Controlada

#### `FamilyHistoryPortal.tsx`

- Lista de antecedentes familiares
- Formulario: Relación, Condición, Edad de inicio

#### `HabitsPortal.tsx`

- Lista de hábitos (actuales y pasados)
- Formulario: Tipo, Frecuencia, Cantidad, Fechas, Actual/Pasado

### 4. **Actualizar `MedicalConsultationForm.tsx`**

Reemplazar campos de texto libre en Pantalla 3 con los portales:

```tsx
{/* STEP 3: MEDICAL HISTORY */}
{step === 3 && (
    <div className="space-y-6">
        <AllergiesPortal 
            playerId={formData.player_id} 
            consultationId={consultationId}
        />
        <MedicationsPortal 
            playerId={formData.player_id} 
            consultationId={consultationId}
        />
        <SurgeriesPortal 
            playerId={formData.player_id} 
            consultationId={consultationId}
        />
        <ChronicConditionsPortal 
            playerId={formData.player_id} 
            consultationId={consultationId}
        />
        <FamilyHistoryPortal 
            playerId={formData.player_id} 
            consultationId={consultationId}
        />
        <HabitsPortal 
            playerId={formData.player_id} 
            consultationId={consultationId}
        />
    </div>
)}
```

### 5. **Actualizar Lógica de Guardado**

Modificar `handleSubmit` para:

- Ya NO guardar `medical_history` como JSON en `medical_consultations`
- Los registros ya están guardados individualmente en sus tablas
- Solo asociar `consultation_id` a los registros creados durante esta consulta

## 📊 Estructura de Datos

### Antes (Actual)

```json
{
  "medical_history": {
    "allergies": "Penicilina, Polen",
    "medications": "Ibuprofeno 400mg",
    "surgeries": "Menisco 2022",
    ...
  }
}
```

❌ Se pierde entre consultas

### Después (Nuevo)

```sql
-- player_allergies
| id | player_id | allergen | severity | diagnosed_date | is_active |
|----|-----------|----------|----------|----------------|-----------|
| 1  | abc-123   | Penicilina | grave  | 2023-01-15     | true      |
| 2  | abc-123   | Polen      | moderada | 2024-03-20   | true      |

-- player_medications
| id | player_id | medication_name | dosage | is_active |
|----|-----------|-----------------|--------|-----------|
| 1  | abc-123   | Ibuprofeno      | 400mg  | true      |
```

✅ Persiste entre consultas

## 🎯 Beneficios

1. **Historial Completo**: Cada jugador tiene un historial médico acumulativo
2. **Trazabilidad**: Cada registro sabe de qué consulta proviene
3. **Evolución Temporal**: Fechas de inicio/fin, estados activos/inactivos
4. **Búsqueda y Filtrado**: Queries SQL eficientes
5. **Reportes**: Estadísticas de alergias comunes, medicaciones más usadas, etc.

## 🚀 ¿Continuar?

¿Quieres que proceda a crear los componentes de portal para la Pantalla 3?

Esto incluirá:

1. Componentes individuales para cada tipo de antecedente
2. Modales de añadir/editar
3. Integración con el formulario de consulta
4. Lógica de carga y guardado

---

**Recuerda ejecutar el SQL primero** antes de probar los nuevos componentes. 🔐
