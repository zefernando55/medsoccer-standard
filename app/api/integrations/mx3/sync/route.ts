import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'

export async function POST(req: Request) {
    const supabase = await createClient()

    try {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

        const { data: profile } = await supabase.from('profiles').select('current_organization_id').eq('id', user.id).single()
        const organizationId = profile?.current_organization_id
        if (!organizationId) return NextResponse.json({ error: 'No organization active' }, { status: 400 })

        const { data: config } = await supabase
            .from('integrations_config')
            .select('credentials')
            .eq('platform', 'mx3')
            .eq('organization_id', organizationId)
            .single()

        if (!config) return NextResponse.json({ error: 'MX3 not configured' }, { status: 400 })

        const { api_token, base_url } = config.credentials

        // 1. Get Players and Mappings
        const { data: players } = await supabase.from('players').select('id, name').eq('organization_id', organizationId).is('deleted_at', null)
        const { data: mappings } = await supabase.from('player_external_mapping').select('player_id, external_id').eq('platform_name', 'mx3')
        const mappingStore = new Map(mappings?.map(m => [m.external_id, m.player_id]) || [])

        // 2. Fetch Measurements correctly (Both servers)
        const fetchM = async (url: string) => {
            try {
                const res = await fetch(url, { headers: { 'Accept': 'application/json' }, cache: 'no-store' })
                if (!res.ok) return []
                const d = await res.json()
                return d.data || d.measurements || (Array.isArray(d) ? d : [])
            } catch { return [] }
        }

        const cleanBase = base_url.endsWith('/') ? base_url.slice(0, -1) : base_url
        const servers = [`${cleanBase}/measurements?key=${api_token}&limit=1000`, `https://api-apse2.mx3.app/v1/measurements?key=${api_token}&limit=1000`]

        let allItems: any[] = []
        for (const s of servers) {
            const page = await fetchM(s)
            if (page.length > 0) allItems = [...allItems, ...page]
        }

        // 3. Match and Process (Improved matching)
        const normalize = (s: string) => (s || '')
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "") // Remove accents
            .replace(/[#\d]+/g, '')          // Remove # and digits
            .replace(/[^a-z\s]/g, '')       // Keep letters and spaces temporarily for better splitting
            .trim()

        const getTokens = (s: string) => normalize(s).split(/\s+/).filter(t => t.length > 2)
        const getFullNorm = (s: string) => normalize(s).replace(/\s+/g, '')

        const localPlayersMap = new Map()
        players?.forEach(p => {
            const fullNorm = getFullNorm(p.name)
            const tokens = getTokens(p.name)
            if (fullNorm) localPlayersMap.set(p.id, { fullNorm, tokens, name: p.name })
        })

        const logsToProcess = new Map<string, any>()
        const unmappedNames = new Set<string>()

        for (const m of allItems) {
            const rawTime = m.Time || m.time || m.created_time || m.created_at || m.date
            const mType = (m.Type || m.type || '').toLowerCase()
            const mValue = m.Value !== undefined ? m.Value : (m.value !== undefined ? m.value : m.hydration)
            const mStatus = m.Status || m.status

            if (!rawTime || mValue === undefined) continue
            const mDateObj = new Date(rawTime)
            if (isNaN(mDateObj.getTime())) continue

            const mx3Id = m.user?.user_id || m.user_id || m.userId
            const firstName = m.user?.name_first || m.user_first_name || ''
            const lastName = m.user?.name_last || m.user_last_name || ''
            const mx3Name = firstName || lastName ? `${firstName} ${lastName}`.trim() : (m.user_name || m.userName || m.Name || 'Unknown')

            let playerId = mappingStore.get(mx3Id)

            if (!playerId && mx3Name !== 'Unknown') {
                const normMx3 = getFullNorm(mx3Name)
                const tokensMx3 = getTokens(mx3Name)

                // Try Exact Normalized Match
                for (const [pId, pInfo] of localPlayersMap.entries()) {
                    if (normMx3 === pInfo.fullNorm || normMx3.includes(pInfo.fullNorm) || pInfo.fullNorm.includes(normMx3)) {
                        playerId = pId
                        break
                    }
                }

                // Try Token Match (if still no playerId and we have tokens)
                if (!playerId && tokensMx3.length > 0) {
                    for (const [pId, pInfo] of localPlayersMap.entries()) {
                        const sharedTokens = tokensMx3.filter(t => pInfo.tokens.includes(t))
                        if (sharedTokens.length > 0) {
                            playerId = pId
                            break
                        }
                    }
                }
            }

            if (!playerId) {
                if (mx3Name !== 'Unknown') unmappedNames.add(mx3Name)
                continue
            }

            const dateStr = mDateObj.toISOString().split('T')[0]
            const key = `${playerId}_${dateStr}`

            if (!logsToProcess.has(key)) {
                logsToProcess.set(key, {
                    organization_id: organizationId, player_id: playerId, date: dateStr, updated_at: new Date().toISOString(),
                    sosm: null, sosm_baseline: null, hydration_status: null
                })
            }

            const log = logsToProcess.get(key)
            if (mType.includes('hydration') || mType.includes('sosm') || mType === '') {
                log.sosm = mValue
            } else if (mType.includes('baseline')) {
                log.sosm_baseline = mValue
            }
            if (mStatus) log.hydration_status = mStatus
        }

        // 4. MANUAL UPSERT (Safe against missing DB constraint)
        const finalItems = Array.from(logsToProcess.values()).filter(it => it.sosm !== null || it.sosm_baseline !== null)
        let syncedCount = 0

        for (const item of finalItems) {
            const { data: existing } = await supabase
                .from('hydration_logs')
                .select('id')
                .eq('player_id', item.player_id)
                .eq('date', item.date)
                .maybeSingle()

            if (existing) {
                const { error: updateError } = await supabase
                    .from('hydration_logs')
                    .update({
                        sosm: item.sosm,
                        sosm_baseline: item.sosm_baseline,
                        hydration_status: item.hydration_status,
                        updated_at: item.updated_at
                    })
                    .eq('id', existing.id)
                if (!updateError) syncedCount++
            } else {
                const { error: insertError } = await supabase
                    .from('hydration_logs')
                    .insert([item])
                if (!insertError) syncedCount++
            }
        }

        return NextResponse.json({
            success: true,
            syncedCount,
            totalFound: allItems.length,
            unmappedNames: Array.from(unmappedNames).slice(0, 10)
        })

    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 })
    }
}
