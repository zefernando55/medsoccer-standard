
const { createClient } = require('@supabase/supabase-js')
require('dotenv').config({ path: '.env.local' })

async function debugRiki() {
    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)
    const { data: config } = await supabase.from('integrations_config').select('*').eq('platform', 'vald').single()
    const { client_id, client_secret, tenant_id } = config.credentials

    const authResponse = await fetch(`https://security.valdperformance.com/connect/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ grant_type: 'client_credentials', client_id, client_secret })
    })
    const authData = await authResponse.json()
    const headers = { 'Authorization': `Bearer ${authData.access_token}`, 'Accept': 'application/json' }

    const rikiId = "895df2c2-a54d-40d2-9549-ed24431854e9"
    const syncFrom = '2024-01-01T00:00:00Z'

    console.log('--- ForceFrame ---')
    const ffUrl = `https://prd-euw-api-externalforceframe.valdperformance.com/tests/v2?tenantId=${tenant_id}&profileId=${rikiId}&modifiedFromUtc=${syncFrom}`
    const ffRes = await fetch(ffUrl, { headers })
    console.log('FF Status:', ffRes.status)
    const ffText = await ffRes.text()
    console.log('FF Body length:', ffText.length)
    if (ffText) console.log('FF Body:', ffText.substring(0, 500))

    console.log('\n--- ForceDecks ---')
    const fdUrl = `https://prd-euw-api-extforcedecks.valdperformance.com/tests?tenantId=${tenant_id}&profileId=${rikiId}&modifiedFromUtc=${syncFrom}`
    const fdRes = await fetch(fdUrl, { headers })
    console.log('FD Status:', fdRes.status)
    const fdText = await fdRes.text()
    console.log('FD Body length:', fdText.length)
    if (fdText) console.log('FD Body:', fdText.substring(0, 500))
}

debugRiki()
