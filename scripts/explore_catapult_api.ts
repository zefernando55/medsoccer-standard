
import dotenv from 'dotenv'
dotenv.config({ path: '.env.local' })

const api_token = 'eyJ0eXAiOiJKV1QiLCJhbGciOiJSUzI1NiIsImtpZCI6ImU3NzY0MDAzODU1YjlmZWNlOGMxYzIyY2U0YWIxNjlkIn0.eyJhdWQiOiI0NjFiMTExMS02ZjdhLTRkYmItOWQyOS0yMzAzOWZlMjI4OGUiLCJqdGkiOiI2MDkwNTE3MjY1NWRhM2MyZTgwYzYyZmU3ZTRiOWMxYTY2OTlhMmFhOTJlYzQwNjJkZGU2ZjRjOTJiMDMyYjg4MDRiYWIwNjBjYzk1Yjk2MCIsImlhdCI6MTc2OTI0NDMwOS4yNDEwNDcsIm5iZiI6MTc2OTI0NDMwOS4yNDEwNDksImV4cCI6NDkyMjg0NDMwOS4yMzMwNjMsInN1YiI6ImE1YzllNWQyLTVjNTAtNDBkZC1iY2VkLTkxOTcwYzBhMGZmOSIsInNjb3BlcyI6WyJjb25uZWN0Il0sImlzcyI6Imh0dHBzOi8vYmFja2VuZC1ldS5vcGVuZmllbGQuY2F0YXB1bHRzcG9ydHMuY29tIiwiY29tLmNhdGFwdWx0c3BvcnRzIjp7Im9wZW5maWVsZCI6eyJjdXN0b21lcnMiOlt7InJlbGF0aW9uIjoiYXV0aCIsImlkIjozMzUyfV19fX0.Lfp_UcL64eqdjLbCOk8Sqjoyz9XNzS0ai1bJLYQvDwU2r-WGLP6Z_t7kLjgmS2J5GrIPgw0UtpWe4G2ySqC607EoN3G0Z7diSJa5AYlYg7wwdPtMN0R8PgROu-2Kt3ls30eue58kl69EuQR2PwpqkBkYhGopaTfaOtS07pWsb8WtfKXUEIprBfiSpA1mkjfcQVhbcd7wEXEz6xVWFgfknIdYyHyclBCh5q63VakOEKLmt9y0v5WlP3Yw1Aw2jBDIfQITVSE4bpf_fdWau82xBElXwt8Sjublf0066k-b0HBqtOF2z52BjEN8xosZYAcZz0BDE8IwAQUC5hbr-Prnrs0VOm99HP9EGIbGJgeH0JOgITGC9wsuqGf4HsT2e0GIQ_VdUkLKXRBteXOSpciIlwXtGvxWC5Vci0qydJ_4uI-OOdWXhhck2xhSbVTko2CX16cMQ4_W2YEQjZuJN_rbURd1UE7jgKiBnQ5ZzRWqfIUjX6LBk4BQTBlrqjulV98QIAnuMto1OOJe79T8fqmtkEQwNjO8gsjQNmpNlRx48DXvWXEn85Y6M5ntjn29kJ3m6ik3uBmxzH9nBHRl7-lLRXErvt4mjP591btkQ2xRgFdSZjFtQa3cGYbyekh6OWNrq8c2lath2tA171fHdRTxnzKwfUUAwUi56kFx7C8DeHQ'
const catapultUrl = 'https://connect-eu.catapultsports.com/api/v6'

async function exploreAPI() {
    console.log('🔍 Explorando endpoints de Catapult API...\n')

    // 1. Probar endpoint de athlete_stats
    console.log('1️⃣ Probando /athlete_stats...')
    try {
        const res1 = await fetch(`${catapultUrl}/athlete_stats?start_time=1769212800&end_time=1769299200`, {
            headers: { 'Authorization': `Bearer ${api_token}`, 'Accept': 'application/json' }
        })
        console.log(`   Status: ${res1.status}`)
        if (res1.ok) {
            const data = await res1.json()
            console.log(`   ✅ Datos recibidos:`, Array.isArray(data) ? `${data.length} registros` : typeof data)
            if (Array.isArray(data) && data.length > 0) {
                console.log(`   Ejemplo:`, JSON.stringify(data[0], null, 2))
            }
        } else {
            console.log(`   ❌ Error:`, await res1.text())
        }
    } catch (e: any) {
        console.log(`   ❌ Excepción:`, e.message)
    }

    console.log('\n2️⃣ Probando /activity_stats...')
    try {
        const res2 = await fetch(`${catapultUrl}/activity_stats?start_time=1769212800`, {
            headers: { 'Authorization': `Bearer ${api_token}`, 'Accept': 'application/json' }
        })
        console.log(`   Status: ${res2.status}`)
        if (res2.ok) {
            const data = await res2.json()
            console.log(`   ✅ Datos recibidos:`, Array.isArray(data) ? `${data.length} registros` : typeof data)
            if (Array.isArray(data) && data.length > 0) {
                console.log(`   Ejemplo:`, JSON.stringify(data[0], null, 2))
            }
        } else {
            console.log(`   ❌ Error:`, await res2.text())
        }
    } catch (e: any) {
        console.log(`   ❌ Excepción:`, e.message)
    }

    console.log('\n3️⃣ Probando /periods de una actividad específica...')
    try {
        const activityId = '1468b9c4-0200-40b8-84ec-5975db52bb70' // S 137
        const res3 = await fetch(`${catapultUrl}/activities/${activityId}/periods`, {
            headers: { 'Authorization': `Bearer ${api_token}`, 'Accept': 'application/json' }
        })
        console.log(`   Status: ${res3.status}`)
        if (res3.ok) {
            const data = await res3.json()
            console.log(`   ✅ Datos recibidos:`, Array.isArray(data) ? `${data.length} períodos` : typeof data)
            if (Array.isArray(data) && data.length > 0) {
                console.log(`   Ejemplo:`, JSON.stringify(data[0], null, 2))
            }
        } else {
            console.log(`   ❌ Error:`, await res3.text())
        }
    } catch (e: any) {
        console.log(`   ❌ Excepción:`, e.message)
    }

    console.log('\n4️⃣ Probando GET /stats con query params...')
    try {
        const res4 = await fetch(`${catapultUrl}/stats?activity_id=1468b9c4-0200-40b8-84ec-5975db52bb70&stat=total_distance`, {
            headers: { 'Authorization': `Bearer ${api_token}`, 'Accept': 'application/json' }
        })
        console.log(`   Status: ${res4.status}`)
        if (res4.ok) {
            const data = await res4.json()
            console.log(`   ✅ Datos recibidos:`, typeof data)
            console.log(`   Data:`, JSON.stringify(data, null, 2).substring(0, 500))
        } else {
            console.log(`   ❌ Error:`, await res4.text())
        }
    } catch (e: any) {
        console.log(`   ❌ Excepción:`, e.message)
    }

    console.log('\n5️⃣ Probando /reports...')
    try {
        const res5 = await fetch(`${catapultUrl}/reports?start_time=1769212800`, {
            headers: { 'Authorization': `Bearer ${api_token}`, 'Accept': 'application/json' }
        })
        console.log(`   Status: ${res5.status}`)
        if (res5.ok) {
            const data = await res5.json()
            console.log(`   ✅ Datos recibidos:`, Array.isArray(data) ? `${data.length} reportes` : typeof data)
        } else {
            console.log(`   ❌ Error:`, await res5.text())
        }
    } catch (e: any) {
        console.log(`   ❌ Excepción:`, e.message)
    }

    console.log('\n6️⃣ Probando /data_sets...')
    try {
        const activityId = '1468b9c4-0200-40b8-84ec-5975db52bb70'
        const res6 = await fetch(`${catapultUrl}/activities/${activityId}/data_sets`, {
            headers: { 'Authorization': `Bearer ${api_token}`, 'Accept': 'application/json' }
        })
        console.log(`   Status: ${res6.status}`)
        if (res6.ok) {
            const data = await res6.json()
            console.log(`   ✅ Datos recibidos:`, Array.isArray(data) ? `${data.length} data sets` : typeof data)
            if (Array.isArray(data) && data.length > 0) {
                console.log(`   Ejemplo:`, JSON.stringify(data[0], null, 2))
            }
        } else {
            console.log(`   ❌ Error:`, await res6.text())
        }
    } catch (e: any) {
        console.log(`   ❌ Excepción:`, e.message)
    }
}

exploreAPI()
