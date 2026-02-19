#!/usr/bin/env node
// Script para buscar IDs de jugador en Catapult y VALD usando las credenciales de integrations_config

const SUPABASE_URL = 'https://dvlzetgbrweqqwmoqgiw.supabase.co'
const SERVICE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImR2bHpldGdicndlcXF3bW9xZ2l3Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NzA5MzY4MiwiZXhwIjoyMDgyNjY5NjgyfQ.IjBGwSziFLMiaocNWbo2kn1BUNhXSmqjfXUrcvEr-Ic'

const TARGET = 'parreno' // búsqueda insensible

async function getConfig(platform) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/integrations_config?platform=eq.${platform}&select=*`, {
        headers: {
            'apikey': SERVICE_KEY,
            'Authorization': `Bearer ${SERVICE_KEY}`,
            'Content-Type': 'application/json'
        }
    })
    const data = await res.json()
    return data?.[0] || null
}

async function searchCatapult() {
    console.log('\n🔵 CATAPULT ─────────────────────────')
    const config = await getConfig('catapult')
    if (!config) { console.log('❌ Sin configuración Catapult en BD'); return }

    const { api_token, region_prefix } = config.credentials || {}
    const region = region_prefix || 'eu'
    const url = `https://connect-${region}.catapultsports.com/api/v6/athletes`
    console.log(`   Llamando: ${url}`)

    const res = await fetch(url, {
        headers: { 'Authorization': `Bearer ${api_token}`, 'Accept': 'application/json' }
    })

    if (!res.ok) {
        const txt = await res.text()
        console.log(`❌ Error ${res.status}: ${txt}`)
        return
    }

    const athletes = await res.json()
    console.log(`   Total atletas: ${Array.isArray(athletes) ? athletes.length : '?'}`)

    const match = (Array.isArray(athletes) ? athletes : []).filter(a => {
        const name = (a.name || `${a.first_name || ''} ${a.last_name || ''}`).toLowerCase()
        return name.includes(TARGET)
    })

    if (match.length === 0) {
        console.log('⚠️  Germán Parreño NO encontrado')
        // Mostrar todos para inspección manual
        const list = (Array.isArray(athletes) ? athletes : []).map(a => `  - ${a.id} | ${a.name || `${a.first_name} ${a.last_name}`}`)
        console.log('   Jugadores disponibles:\n' + list.join('\n'))
    } else {
        match.forEach(a => {
            console.log(`\n✅ ENCONTRADO CATAPULT:`)
            console.log(`   Nombre : ${a.name || `${a.first_name} ${a.last_name}`}`)
            console.log(`   ID     : ${a.id}`)
        })
    }
}

async function searchVALD() {
    console.log('\n🟣 VALD ─────────────────────────────')
    const config = await getConfig('vald')
    if (!config) { console.log('❌ Sin configuración VALD en BD'); return }

    const { client_id, client_secret, tenant_id, region = 'eu' } = config.credentials || {}
    const regionMap = { eu: 'euw', us: 'use', au: 'aue' }
    const prefix = regionMap[region] || 'euw'

    // Auth
    console.log('   Autenticando en VALD...')
    const authRes = await fetch('https://security.valdperformance.com/connect/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ grant_type: 'client_credentials', client_id, client_secret })
    })

    if (!authRes.ok) {
        const txt = await authRes.text()
        console.log(`❌ Auth error ${authRes.status}: ${txt}`)
        return
    }

    const { access_token } = await authRes.json()
    const headers = { 'Authorization': `Bearer ${access_token}`, 'Accept': 'application/json' }

    // Profiles
    const url = `https://prd-${prefix}-api-externalprofile.valdperformance.com/profiles?tenantId=${tenant_id}`
    console.log(`   Llamando: ${url}`)
    const res = await fetch(url, { headers })

    let profiles = []
    if (res.ok) {
        const data = await res.json()
        profiles = data.profiles || data.athletes || (Array.isArray(data) ? data : data.data || [])
    } else {
        // Fallback ForceDecks
        const fdUrl = `https://prd-${prefix}-api-extforcedecks.valdperformance.com/profiles?tenantId=${tenant_id}`
        console.log(`   Fallback: ${fdUrl}`)
        const res2 = await fetch(fdUrl, { headers })
        if (res2.ok) {
            const data = await res2.json()
            profiles = data.profiles || data.athletes || (Array.isArray(data) ? data : data.data || [])
        } else {
            console.log(`❌ Error VALD ${res.status}`)
            return
        }
    }

    console.log(`   Total perfiles: ${profiles.length}`)

    const match = profiles.filter(p => {
        const name = (p.name || `${p.firstName || ''} ${p.lastName || ''}`).toLowerCase()
        return name.includes(TARGET)
    })

    if (match.length === 0) {
        console.log('⚠️  Germán Parreño NO encontrado')
        const list = profiles.map(p => `  - ${p.id || p.profileId} | ${p.name || `${p.firstName} ${p.lastName}`}`)
        console.log('   Perfiles disponibles:\n' + list.join('\n'))
    } else {
        match.forEach(p => {
            console.log(`\n✅ ENCONTRADO VALD:`)
            console.log(`   Nombre : ${p.name || `${p.firstName} ${p.lastName}`}`)
            console.log(`   ID     : ${p.id || p.profileId || p.athleteId}`)
        })
    }
}

async function main() {
    console.log('🔍 Buscando "Germán Parreño" en plataformas externas...')
    await searchCatapult()
    await searchVALD()
    console.log('\n────────────────────────────────────\n')
}

main().catch(console.error)
