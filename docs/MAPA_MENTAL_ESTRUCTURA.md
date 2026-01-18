# Mapa Mental de Estructura: Medical Soccer Ecosystem

Este documento detalla la arquitectura y funcionalidades de las dos vertientes de la plataforma: el **Dashboard Web** (para cuerpo técnico y médico) y la **App Móvil/PWA** (para los jugadores).

---

## 1. App Web (Panel de Control - Staff Médico/Técnico)

La aplicación web está diseñada para la gestión centralizada de datos clínicos y de rendimiento.

### 👥 Gestión de Plantilla

- **Listado General:** Visualización rápida del estado de disponibilidad de cada jugador.
- **Ficha Médica:** Perfil individual con antecedentes, datos biométricos y estado actual.
- **Registro de Jugadores:** Formulario para altas de nuevos integrantes.

### 🏥 Centro Médico y Readaptación

- **Gestión de Lesiones:** Sistema con mapa corporal interactivo para localizar y detallar diagnósticos.
- **Planificación de Tratamientos:** Registro diario de fisioterapia y procesos de recuperación.
- **Historial Clínico:** Seguimiento longitudinal de la salud del deportista.

### 📈 Rendimiento y Wellness

- **Monitorización RPE:** Seguimiento del Índice de Esfuerzo Percibido por los jugadores.
- **Cuestionarios Wellness:** Análisis de sueño, estrés, fatiga y dolor.
- **Evaluaciones Físicas:** Registro de antropometrías (grasa/peso) y tests de campo.

### 📅 Calendario y Planificación

- **Calendario Médico:** Agenda de citas, cirugías y sesiones de rehabilitación.
- **Eventos de Equipo:** Planificación de entrenamientos y viajes.

### ✉️ Centro de Comunicación

- **Avisos Automáticos:** Envío de recordatorios (Wellness, RPE).
- **Notificaciones Push:** Comunicación directa y masiva a la plantilla.

---

## 2. App Móvil (Portal del Jugador)

Orientada a la simplicidad y el registro rápido de datos por parte del futbolista.

### 🏠 Dashboard de Inicio

- **Status Diario:** Resumen del plan del día.
- **Alertas Pendientes:** Identificación de cuestionarios sin completar.

### ⚡ Formularios de Reporte

- **Wellness Matutino:** Registro rápido de sensaciones al despertar (1-5).
- **Reporte RPE Post-Entrenamiento:** Declaración de la intensidad de la sesión.

### 📅 Mi Agenda (Calendario)

- **Horarios:** Visualización de sus citas médicas y entrenamientos personales.
- **Detalles:** Lugar, hora y requisitos de cada actividad.

### 🔔 Comunicación y Perfil

- **Bandeja de Entrada:** Recepción de instrucciones del cuerpo técnico.
- **Historial Personal:** Acceso a sus propios datos de evolución y lesiones.

---

## Arquitectura de Datos (Supabase)

Toda la información reside en una base de datos unificada, permitiendo que un dato registrado en la App Móvil por un jugador (ej. un 10 en dolor) genere una alerta instantánea en el Dashboard del Staff Médico.
