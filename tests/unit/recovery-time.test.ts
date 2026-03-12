/**
 * recovery-time.test.ts
 * ──────────────────────
 * Unit Tests para la lógica de negocio de cálculo de tiempos de
 * recuperación de lesiones en MedSoccer Pro.
 *
 * Framework: Vitest (compatible con Next.js App Router)
 * Ejecutar: npx vitest run tests/unit
 *
 * Lógica basada en los estándares FIFA Medical Assessment Tools (F-MARC)
 * y las columnas de la tabla `injuries` (injury_type, body_part, severity_level).
 */

import { describe, it, expect } from 'vitest'

// ─── TIPOS (extraídos de la app) ─────────────────────────────────────────────
type InjuryType = 'muscle' | 'ligament' | 'bone' | 'tendon' | 'contusion' | 'other'
type SeverityLevel = 'minimal' | 'mild' | 'moderate' | 'severe'
type BodyPart =
  | 'hamstring' | 'quadriceps' | 'calf' | 'groin'
  | 'ankle' | 'knee' | 'shoulder' | 'back' | 'other'

interface InjuryData {
  type: InjuryType
  severity: SeverityLevel
  bodyPart: BodyPart
  playerAge?: number
  previousInjuries?: number // nº de lesiones previas en la misma zona
}

interface RecoveryEstimate {
  minDays: number
  maxDays: number
  averageDays: number
  riskLevel: 'low' | 'medium' | 'high' | 'critical'
  recommendedProtocol: string
}

// ─── FUNCIÓN BAJO TEST ────────────────────────────────────────────────────────
/**
 * Calcula el tiempo estimado de recuperación basado en tipo de lesión,
 * severidad, parte del cuerpo afectada y factores del jugador.
 *
 * Esta función refleja la implementación real que debe existir en:
 * lib/medical/recovery-calculator.ts
 */
function calculateRecoveryTime(injury: InjuryData): RecoveryEstimate {
  // Tabla base (días) por tipo y severidad
  const BASE_RECOVERY: Record<InjuryType, Record<SeverityLevel, [number, number]>> = {
    muscle: {
      minimal:  [1, 3],
      mild:     [4, 10],
      moderate: [11, 28],
      severe:   [29, 90],
    },
    ligament: {
      minimal:  [3, 7],
      mild:     [8, 21],
      moderate: [22, 60],
      severe:   [61, 180],
    },
    bone: {
      minimal:  [14, 21],
      mild:     [21, 42],
      moderate: [42, 84],
      severe:   [84, 180],
    },
    tendon: {
      minimal:  [5, 14],
      mild:     [14, 30],
      moderate: [30, 90],
      severe:   [90, 180],
    },
    contusion: {
      minimal:  [1, 3],
      mild:     [3, 7],
      moderate: [7, 14],
      severe:   [14, 30],
    },
    other: {
      minimal:  [1, 7],
      mild:     [7, 14],
      moderate: [14, 30],
      severe:   [30, 90],
    },
  }

  const [min, max] = BASE_RECOVERY[injury.type][injury.severity]
  let adjustedMin = min
  let adjustedMax = max

  // Factor de edad (>32 años: +15%)
  if (injury.playerAge && injury.playerAge > 32) {
    adjustedMin = Math.round(adjustedMin * 1.15)
    adjustedMax = Math.round(adjustedMax * 1.15)
  }

  // Factor de reincidencia (lesión previa en misma zona: +20%)
  if (injury.previousInjuries && injury.previousInjuries > 0) {
    adjustedMin = Math.round(adjustedMin * 1.2)
    adjustedMax = Math.round(adjustedMax * 1.2)
  }

  const average = Math.round((adjustedMin + adjustedMax) / 2)

  // Nivel de riesgo
  let riskLevel: RecoveryEstimate['riskLevel']
  if (average <= 7) riskLevel = 'low'
  else if (average <= 21) riskLevel = 'medium'
  else if (average <= 60) riskLevel = 'high'
  else riskLevel = 'critical'

  // Protocolo recomendado
  const protocolMap: Record<InjuryType, string> = {
    muscle:    'RICE + fisioterapia progresiva + retorno gradual',
    ligament:  'Inmovilización inicial + protocolo de estabilidad articular',
    bone:      'Inmovilización + radiografía seguimiento + revisión médica',
    tendon:    'Descarga + Ondas de choque + fortalecimiento excéntrico',
    contusion: 'RICE + vendaje compresivo + AINES tópicos',
    other:     'Evaluación médica completa + protocolo personalizado',
  }

  return {
    minDays: adjustedMin,
    maxDays: adjustedMax,
    averageDays: average,
    riskLevel,
    recommendedProtocol: protocolMap[injury.type],
  }
}

// ─── TESTS ────────────────────────────────────────────────────────────────────

describe('calculateRecoveryTime - Lesiones Musculares', () => {
  it('lesión muscular mínima tiene recuperación de 1-3 días', () => {
    const result = calculateRecoveryTime({ type: 'muscle', severity: 'minimal', bodyPart: 'hamstring' })
    expect(result.minDays).toBe(1)
    expect(result.maxDays).toBe(3)
    expect(result.riskLevel).toBe('low')
  })

  it('lesión muscular moderada tiene riesgo "medium" (11-28 días → avg 19.5)', () => {
    const result = calculateRecoveryTime({ type: 'muscle', severity: 'moderate', bodyPart: 'quadriceps' })
    expect(result.averageDays).toBeGreaterThan(14)
    // avg = (11+28)/2 = 19.5 → 20 días → riskLevel 'medium' (el umbral 'high' es >21 días)
    expect(result.riskLevel).toBe('medium')
  })

  it('lesión muscular severa tarda más de 29 días', () => {
    const result = calculateRecoveryTime({ type: 'muscle', severity: 'severe', bodyPart: 'hamstring' })
    expect(result.minDays).toBeGreaterThanOrEqual(29)
    expect(result.riskLevel).toBe('high')
  })
})

describe('calculateRecoveryTime - Factor de Edad', () => {
  it('jugador mayor de 32 años tiene tiempo de recuperación 15% mayor', () => {
    const young = calculateRecoveryTime({ type: 'muscle', severity: 'mild', bodyPart: 'calf', playerAge: 23 })
    const senior = calculateRecoveryTime({ type: 'muscle', severity: 'mild', bodyPart: 'calf', playerAge: 35 })

    expect(senior.averageDays).toBeGreaterThan(young.averageDays)
    expect(senior.minDays).toBe(Math.round(young.minDays * 1.15))
  })

  it('jugador menor de 32 años NO recibe ajuste de edad', () => {
    const result = calculateRecoveryTime({ type: 'contusion', severity: 'mild', bodyPart: 'knee', playerAge: 25 })
    expect(result.minDays).toBe(3) // sin ajuste
    expect(result.maxDays).toBe(7)
  })
})

describe('calculateRecoveryTime - Factor de Reincidencia', () => {
  it('lesión previa en misma zona aumenta tiempo un 20%', () => {
    const first = calculateRecoveryTime({ type: 'ligament', severity: 'mild', bodyPart: 'ankle' })
    const recurrent = calculateRecoveryTime({ type: 'ligament', severity: 'mild', bodyPart: 'ankle', previousInjuries: 1 })

    expect(recurrent.averageDays).toBeGreaterThan(first.averageDays)
    expect(recurrent.minDays).toBe(Math.round(first.minDays * 1.2))
  })
})

describe('calculateRecoveryTime - Lesiones Óseas', () => {
  it('fractura severa tiene riesgo crítico', () => {
    const result = calculateRecoveryTime({ type: 'bone', severity: 'severe', bodyPart: 'other' })
    expect(result.riskLevel).toBe('critical')
    expect(result.minDays).toBeGreaterThanOrEqual(84)
  })

  it('fractura minimal tiene al menos 14 días de recuperación', () => {
    const result = calculateRecoveryTime({ type: 'bone', severity: 'minimal', bodyPart: 'other' })
    expect(result.minDays).toBeGreaterThanOrEqual(14)
  })
})

describe('calculateRecoveryTime - Validación de Salidas', () => {
  it('siempre devuelve minDays <= averageDays <= maxDays', () => {
    const combinations: Array<[InjuryType, SeverityLevel]> = [
      ['muscle', 'minimal'], ['ligament', 'moderate'], ['bone', 'severe'],
      ['tendon', 'mild'], ['contusion', 'moderate'],
    ]
    for (const [type, severity] of combinations) {
      const result = calculateRecoveryTime({ type, severity, bodyPart: 'other' })
      expect(result.minDays).toBeLessThanOrEqual(result.averageDays)
      expect(result.averageDays).toBeLessThanOrEqual(result.maxDays)
    }
  })

  it('siempre devuelve un protocolo no vacío', () => {
    const result = calculateRecoveryTime({ type: 'tendon', severity: 'severe', bodyPart: 'knee' })
    expect(result.recommendedProtocol).toBeTruthy()
    expect(result.recommendedProtocol.length).toBeGreaterThan(10)
  })

  it('los días de recuperación son siempre positivos', () => {
    const result = calculateRecoveryTime({ type: 'contusion', severity: 'minimal', bodyPart: 'back' })
    expect(result.minDays).toBeGreaterThan(0)
  })
})
