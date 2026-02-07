import { differenceInDays, subDays, isSameDay, format, parseISO } from 'date-fns'

/* -------------------------------------------------------------------------- */
/*                                  TYPES                                     */
/* -------------------------------------------------------------------------- */

export interface DailyLoad {
    date: string // YYYY-MM-DD
    load: number // RPE * Duration
}

export interface WellnessLog {
    log_date: string // YYYY-MM-DD
    sleep_quality: number
    stress_level: number
    fatigue_level: number
    pain_level: number
    mood_level?: number
}

export interface WellnessMetrics {
    score: number // 0-100 or 1-5 normalized
    sleep: number
    stress: number
    fatigue: number
    pain: number
    mood: number
}

/* -------------------------------------------------------------------------- */
/*                              CALCULATIONS                                  */
/* -------------------------------------------------------------------------- */

/**
 * Calculates raw Daily Load (Arbitrary Units)
 */
export const calculateDailyLoad = (rpe: number, duration: number): number => {
    return (rpe || 0) * (duration || 0)
}

/**
 * Calculates the Wellness Score (0-100) based on available metrics.
 * Higher is better.
 * Some inputs might be inverted in meaning (e.g. fatigue 5 = high fatigue = bad) 
 * but standard wellness questionnaires usually align 5 = best or 1 = best.
 * We adhere to the schema comments:
 * sleep: 1=Muy mal, 5=Excelente (High is good)
 * stress: 1=Muy bajo, 5=Muy alto (Low is good) -> Invert
 * fatigue: 1=Muy baja, 5=Muy alta (Low is good) -> Invert
 * pain: 1=Sin dolor, 5=Dolor intenso (Low is good) -> Invert
 * mood: 1=Muy bajo, 5=Excelente (High is good)
 */
export const calculateWellnessScore = (log: WellnessLog): WellnessMetrics => {
    // Normalize all to "High is Good" (5 points scale)
    const sleep = log.sleep_quality || 3
    const stress = 6 - (log.stress_level || 3) // Invert: 1->5, 5->1
    const fatigue = 6 - (log.fatigue_level || 3) // Invert
    const pain = 6 - (log.pain_level || 3) // Invert
    const mood = log.mood_level || 3

    // Calculate 0-100 Score
    const totalPoints = sleep + stress + fatigue + pain + mood
    const maxPoints = 25 // 5 metrics * 5 max
    const score = Math.round((totalPoints / maxPoints) * 100)

    return {
        score,
        sleep,
        stress,
        fatigue,
        pain,
        mood,
    }
}

/**
 * Calculates Classic ACWR (Acute:Chronic Workload Ratio)
 * Acute: Rolling average of last 7 days
 * Chronic: Rolling average of last 28 days
 */
export const calculateACWR = (
    dailyLoads: DailyLoad[],
    targetDate: string
): { acute: number; chronic: number; ratio: number } => {
    // Sort logs by date just in case
    const sortedLoads = [...dailyLoads].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())

    const target = parseISO(targetDate)

    // Helper to get average load for a window
    const getAverageLoad = (days: number) => {
        let total = 0
        // Window includes target date? Usually yes in rolling averages
        for (let i = 0; i < days; i++) {
            const d = subDays(target, i)
            const dateStr = format(d, 'yyyy-MM-dd')
            const log = sortedLoads.find(l => l.date === dateStr)
            total += log?.load || 0
        }
        return total / days
    }

    const acute = getAverageLoad(7)
    const chronic = getAverageLoad(28)
    const ratio = chronic === 0 ? 0 : Number((acute / chronic).toFixed(2))

    return { acute, chronic, ratio }
}

/**
 * Calculates ACWR using EWMA (Exponentially Weighted Moving Average)
 * More sensitive to recent changes.
 * Recommended Lambda: Acute ~0.35 (similar to 7d), Chronic ~0.10 (similar to 28d)
 */
export const calculateEWMA = (
    dailyLoads: DailyLoad[],
    targetDate: string
): { acute: number; chronic: number; ratio: number } => {
    const sortedLoads = [...dailyLoads].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())

    // We need to iterate from the beginning of available data or a reasonable lookback
    // to build up the EWMA value correctly.
    // For simplicity, we assume dailyLoads contains enough history.

    const lambdaAcute = 2 / (7 + 1) // ~0.25 for 7 days
    const lambdaChronic = 2 / (28 + 1) // ~0.069 for 28 days

    let acuteEWMA = 0
    let chronicEWMA = 0

    // Iterate through all days up to targetDate found in dataset
    // Ideally we iterate day by day filling gaps with 0
    if (sortedLoads.length === 0) return { acute: 0, chronic: 0, ratio: 0 }

    const firstDate = parseISO(sortedLoads[0].date)
    const lastDate = parseISO(targetDate)
    const totalDays = differenceInDays(lastDate, firstDate)

    for (let i = 0; i <= totalDays; i++) {
        const currentDate = subDays(lastDate, totalDays - i) // moving forward
        const dateStr = format(currentDate, 'yyyy-MM-dd')
        const dayLoad = sortedLoads.find(l => l.date === dateStr)?.load || 0

        // EWMA Formula: (Load * Lambda) + ((1 - Lambda) * PreviousEWMA)
        // Initialize with first load if strictly starting, or just run from 0
        if (i === 0) {
            acuteEWMA = dayLoad
            chronicEWMA = dayLoad
        } else {
            acuteEWMA = (dayLoad * lambdaAcute) + ((1 - lambdaAcute) * acuteEWMA)
            chronicEWMA = (dayLoad * lambdaChronic) + ((1 - lambdaChronic) * chronicEWMA)
        }
    }

    const ratio = chronicEWMA === 0 ? 0 : Number((acuteEWMA / chronicEWMA).toFixed(2))

    return { acute: acuteEWMA, chronic: chronicEWMA, ratio }
}

/**
 * Calculates Weekly Monotony & Strain
 * Monotony = Daily Mean / Standard Deviation
 * Strain = Total Weekly Load * Monotony
 */
export const calculateMonotonyAndStrain = (
    dailyLoads: DailyLoad[],
    targetDate: string
): { monotony: number; strain: number; weeklyLoad: number } => {
    // Get last 7 days loads including target date
    const target = parseISO(targetDate)
    const loads: number[] = []

    for (let i = 0; i < 7; i++) {
        const d = subDays(target, i)
        const dateStr = format(d, 'yyyy-MM-dd')
        const log = dailyLoads.find(l => l.date === dateStr)
        loads.push(log?.load || 0)
    }

    const total = loads.reduce((a, b) => a + b, 0)
    const mean = total / 7

    // Standard Deviation
    const squareDiffs = loads.map(value => Math.pow(value - mean, 2))
    const avgSquareDiff = squareDiffs.reduce((a, b) => a + b, 0) / 7
    const stdDev = Math.sqrt(avgSquareDiff)

    // Avoid division by zero
    const monotony = stdDev === 0 ? 0 : Number((mean / stdDev).toFixed(2))
    const strain = Number((total * monotony).toFixed(0))

    return { monotony, strain, weeklyLoad: total }
}

/**
 * Determines Alerts Status based on metrics
 */
export const getLoadStatus = (acwr: number, wellnessScore: number): { status: 'success' | 'warning' | 'destructive', labelKey: string } => {
    if (acwr > 1.5 || (acwr > 1.3 && wellnessScore < 40)) {
        return { status: 'destructive', labelKey: 'status_risk' }
    }
    if (acwr < 0.8 || (acwr > 1.2 && wellnessScore < 60)) {
        return { status: 'warning', labelKey: 'status_caution' }
    }
    return { status: 'success', labelKey: 'status_optimal' }
}
