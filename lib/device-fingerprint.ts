/**
 * Device Fingerprinting Utility
 * Generates a unique identifier for the current device/browser
 */

export async function generateDeviceFingerprint(): Promise<string> {
    const components: string[] = []

    // 1. User Agent
    components.push(navigator.userAgent)

    // 2. Screen resolution
    components.push(`${screen.width}x${screen.height}x${screen.colorDepth}`)

    // 3. Timezone
    components.push(Intl.DateTimeFormat().resolvedOptions().timeZone)

    // 4. Language
    components.push(navigator.language)

    // 5. Platform
    components.push(navigator.platform)

    // 6. Hardware concurrency (CPU cores)
    components.push(String(navigator.hardwareConcurrency || 'unknown'))

    // 7. Device memory (if available)
    const deviceMemory = (navigator as any).deviceMemory
    components.push(String(deviceMemory || 'unknown'))

    // 8. Canvas fingerprint (more unique)
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (ctx) {
        ctx.textBaseline = 'top'
        ctx.font = '14px Arial'
        ctx.fillText('MedSoccer Pro 🏥⚽', 2, 2)
        components.push(canvas.toDataURL())
    }

    // 9. WebGL fingerprint
    const webglCanvas = document.createElement('canvas')
    const gl = webglCanvas.getContext('webgl') || webglCanvas.getContext('experimental-webgl')
    if (gl) {
        const debugInfo = (gl as any).getExtension('WEBGL_debug_renderer_info')
        if (debugInfo) {
            components.push((gl as any).getParameter(debugInfo.UNMASKED_VENDOR_WEBGL))
            components.push((gl as any).getParameter(debugInfo.UNMASKED_RENDERER_WEBGL))
        }
    }

    // Combine all components and hash
    const fingerprint = await hashString(components.join('|||'))
    return fingerprint
}

/**
 * Hash a string using SHA-256
 */
async function hashString(str: string): Promise<string> {
    const encoder = new TextEncoder()
    const data = encoder.encode(str)
    const hashBuffer = await crypto.subtle.digest('SHA-256', data)
    const hashArray = Array.from(new Uint8Array(hashBuffer))
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
    return hashHex
}

/**
 * Get a human-readable device name
 */
export function getDeviceName(): string {
    const ua = navigator.userAgent

    // Detect OS
    let os = 'Unknown OS'
    if (ua.includes('Win')) os = 'Windows'
    else if (ua.includes('Mac')) os = 'macOS'
    else if (ua.includes('Linux')) os = 'Linux'
    else if (ua.includes('Android')) os = 'Android'
    else if (ua.includes('iOS') || ua.includes('iPhone') || ua.includes('iPad')) os = 'iOS'

    // Detect Browser
    let browser = 'Unknown Browser'
    if (ua.includes('Firefox')) browser = 'Firefox'
    else if (ua.includes('Chrome') && !ua.includes('Edg')) browser = 'Chrome'
    else if (ua.includes('Safari') && !ua.includes('Chrome')) browser = 'Safari'
    else if (ua.includes('Edg')) browser = 'Edge'
    else if (ua.includes('Opera') || ua.includes('OPR')) browser = 'Opera'

    return `${browser} en ${os}`
}

/**
 * Get current IP address (requires external service)
 */
export async function getIPAddress(): Promise<string> {
    try {
        const response = await fetch('https://api.ipify.org?format=json')
        const data = await response.json()
        return data.ip || 'unknown'
    } catch (error) {
        console.error('Error getting IP:', error)
        return 'unknown'
    }
}
