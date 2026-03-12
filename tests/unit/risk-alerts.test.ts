/**
 * risk-alerts.test.ts
 * ────────────────────
 * Unit Tests para el sistema de alertas de riesgo de lesión de MedSoccer Pro.
 *
 * Lógica basada en:
 * - Scores de carga (ACWR - Acute:Chronic Workload Ratio)
 * - Wellness Index (RPE + Bienestar)
 * - Historial de lesiones
 * - Fatiga acumulada
 */

import { describe, it, expect } from 'vitest'

// ─── TIPOS ────────────────────────────────────────────────────────────────────
interface WorkloadData {
  acuteLoad: number   // Carga semana actual (UA)
  chronicLoad: number // Carga media 4 semanas (UA)
}

interface WellnessData {
  sleepQuality: number   // 1-5
  muscleSoreness: number // 1-5 (5 = muy dolorido)
  fatigue: number        // 1-5 (5 = muy fatigado)
  mood: number           // 1-5
  stress: number         // 1-5 (5 = muy estresado)
}

interface RiskAlert {
  level: 'safe' | 'caution' | 'danger' | 'critical'
  score: number          // 0-100
  triggers: string[]     // Razones del alerta
  recommendation: string
}

// ─── FUNCIÓN BAJO TEST ────────────────────────────────────────────────────────
function calculateRiskAlert(
  workload: WorkloadData,
  wellness: WellnessData,
  previousInjuries30Days: number = 0
): RiskAlert {
  const triggers: string[] = []
  let score = 0

  // 1. ACWR (Acute:Chronic Workload Ratio)
  // Zona segura: 0.8 - 1.3 | Riesgo: <0.8 o >1.3 | Crítico: >1.5
  const acwr = workload.chronicLoad > 0
    ? workload.acuteLoad / workload.chronicLoad
    : 0

  if (acwr > 1.5) {
    score += 40
    triggers.push(`ACWR crítico: ${acwr.toFixed(2)} (>1.5) - Carga demasiado alta`)
  } else if (acwr > 1.3) {
    score += 25
    triggers.push(`ACWR elevado: ${acwr.toFixed(2)} (>1.3) - Zona de riesgo`)
  } else if (acwr < 0.8 && workload.chronicLoad > 0) {
    score += 10
    triggers.push(`ACWR bajo: ${acwr.toFixed(2)} (<0.8) - Desentrenamiento`)
  }

  // 2. Wellness Index
  const wellnessScore = (
    (6 - wellness.muscleSoreness) +
    (6 - wellness.fatigue) +
    wellness.sleepQuality +
    wellness.mood +
    (6 - wellness.stress)
  ) / 5 // Escala 1-5, mayor = mejor

  if (wellnessScore < 2.5) {
    score += 30
    triggers.push(`Bienestar muy bajo: ${wellnessScore.toFixed(1)}/5`)
  } else if (wellnessScore < 3.0) {
    score += 15
    triggers.push(`Bienestar bajo: ${wellnessScore.toFixed(1)}/5`)
  }

  // 3. Músculo dolorido específico (alta correlación con lesión)
  if (wellness.muscleSoreness >= 4) {
    score += 20
    triggers.push(`Dolor muscular severo (${wellness.muscleSoreness}/5)`)
  }

  // 4. Lesiones recientes (últimos 30 días)
  if (previousInjuries30Days > 0) {
    score += previousInjuries30Days * 15
    triggers.push(`${previousInjuries30Days} lesión(es) en los últimos 30 días`)
  }

  // Determinar nivel
  let level: RiskAlert['level']
  let recommendation: string

  if (score >= 70) {
    level = 'critical'
    recommendation = 'DETENER entrenamiento. Evaluación médica inmediata obligatoria.'
  } else if (score >= 45) {
    level = 'danger'
    recommendation = 'Reducir intensidad 40%. Monitoreo diario. Considerar descanso.'
  } else if (score >= 20) {
    level = 'caution'
    recommendation = 'Precaución. Monitorear bienestar. Reducir cargas de impacto.'
  } else {
    level = 'safe'
    recommendation = 'Jugador en zona verde. Continuar protocolo normal.'
  }

  return { level, score: Math.min(score, 100), triggers, recommendation }
}

// ─── TESTS ────────────────────────────────────────────────────────────────────

describe('calculateRiskAlert - ACWR (Workload Ratio)', () => {
  const goodWellness: WellnessData = {
    sleepQuality: 4, muscleSoreness: 2, fatigue: 2, mood: 4, stress: 2
  }

  it('ACWR en zona segura (1.0) = nivel safe', () => {
    const result = calculateRiskAlert({ acuteLoad: 500, chronicLoad: 500 }, goodWellness)
    expect(result.level).toBe('safe')
    expect(result.triggers.some(t => t.includes('ACWR'))).toBe(false)
  })

  it('ACWR > 1.5 activa alerta crítica', () => {
    const result = calculateRiskAlert({ acuteLoad: 900, chronicLoad: 500 }, goodWellness)
    expect(result.triggers.some(t => t.includes('ACWR crítico'))).toBe(true)
    expect(result.score).toBeGreaterThanOrEqual(40)
  })

  it('ACWR entre 1.3 y 1.5 activa alerta de riesgo (caution o danger)', () => {
    const result = calculateRiskAlert({ acuteLoad: 700, chronicLoad: 500 }, goodWellness)
    expect(result.level).toMatch(/caution|danger/)
    expect(result.triggers.some(t => t.includes('ACWR elevado'))).toBe(true)
  })

  it('ACWR < 0.8 activa alerta de desentrenamiento', () => {
    const result = calculateRiskAlert({ acuteLoad: 300, chronicLoad: 500 }, goodWellness)
    expect(result.triggers.some(t => t.includes('Desentrenamiento'))).toBe(true)
  })

  it('carga crónica = 0 no causa división por cero', () => {
    expect(() =>
      calculateRiskAlert({ acuteLoad: 500, chronicLoad: 0 }, goodWellness)
    ).not.toThrow()
  })
})

describe('calculateRiskAlert - Wellness Index', () => {
  const normalWorkload: WorkloadData = { acuteLoad: 500, chronicLoad: 500 }

  it('bienestar óptimo = nivel safe', () => {
    const wellness: WellnessData = { sleepQuality: 5, muscleSoreness: 1, fatigue: 1, mood: 5, stress: 1 }
    const result = calculateRiskAlert(normalWorkload, wellness)
    expect(result.level).toBe('safe')
  })

  it('fatiga extrema + dolor muscular severo = danger o critical', () => {
    const wellness: WellnessData = { sleepQuality: 1, muscleSoreness: 5, fatigue: 5, mood: 2, stress: 5 }
    const result = calculateRiskAlert(normalWorkload, wellness)
    expect(result.level).toMatch(/danger|critical/)
    expect(result.score).toBeGreaterThanOrEqual(45)
  })

  it('dolor muscular >= 4 siempre activa trigger específico', () => {
    const wellness: WellnessData = { sleepQuality: 4, muscleSoreness: 4, fatigue: 2, mood: 4, stress: 2 }
    const result = calculateRiskAlert(normalWorkload, wellness)
    expect(result.triggers.some(t => t.includes('Dolor muscular severo'))).toBe(true)
  })
})

describe('calculateRiskAlert - Lesiones Recientes', () => {
  const normalWorkload: WorkloadData = { acuteLoad: 500, chronicLoad: 500 }
  const goodWellness: WellnessData = { sleepQuality: 4, muscleSoreness: 2, fatigue: 2, mood: 4, stress: 2 }

  it('0 lesiones recientes no suma puntos de riesgo', () => {
    const result = calculateRiskAlert(normalWorkload, goodWellness, 0)
    expect(result.triggers.some(t => t.includes('lesión'))).toBe(false)
  })

  it('1 lesión en últimos 30 días sube el nivel de riesgo', () => {
    const result = calculateRiskAlert(normalWorkload, goodWellness, 1)
    expect(result.score).toBeGreaterThan(0)
    expect(result.triggers.some(t => t.includes('30 días'))).toBe(true)
  })

  it('2 lesiones en 30 días con ACWR alto = critical', () => {
    const result = calculateRiskAlert({ acuteLoad: 800, chronicLoad: 500 }, goodWellness, 2)
    expect(result.level).toMatch(/danger|critical/)
  })
})

describe('calculateRiskAlert - Salidas Válidas', () => {
  it('score siempre entre 0 y 100', () => {
    const extremeWellness: WellnessData = { sleepQuality: 1, muscleSoreness: 5, fatigue: 5, mood: 1, stress: 5 }
    const result = calculateRiskAlert({ acuteLoad: 1000, chronicLoad: 400 }, extremeWellness, 3)
    expect(result.score).toBeGreaterThanOrEqual(0)
    expect(result.score).toBeLessThanOrEqual(100)
  })

  it('siempre devuelve una recomendación no vacía', () => {
    const result = calculateRiskAlert({ acuteLoad: 500, chronicLoad: 500 }, {
      sleepQuality: 3, muscleSoreness: 3, fatigue: 3, mood: 3, stress: 3
    })
    expect(result.recommendation).toBeTruthy()
  })

  it('nivel safe nunca tiene recomendación de detener entrenamiento', () => {
    const result = calculateRiskAlert({ acuteLoad: 500, chronicLoad: 500 }, {
      sleepQuality: 5, muscleSoreness: 1, fatigue: 1, mood: 5, stress: 1
    })
    if (result.level === 'safe') {
      expect(result.recommendation).not.toContain('DETENER')
    }
  })
})
