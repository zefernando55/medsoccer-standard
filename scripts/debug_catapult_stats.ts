
import dotenv from 'dotenv'
dotenv.config({ path: '.env.local' })

const api_token = 'eyJ0eXAiOiJKV1QiLCJhbGciOiJSUzI1NiIsImtpZCI6ImU3NzY0MDAzODU1YjlmZWNlOGMxYzIyY2U0YWIxNjlkIn0.eyJhdWQiOiI0NjFiMTExMS02ZjdhLTRkYmItOWQyOS0yMzAzOWZlMjI4OGUiLCJqdGkiOiI2MDkwNTE3MjY1NWRhM2MyZTgwYzYyZmU3ZTRiOWMxYTY2OTlhMmFhOTJlYzQwNjJkZGU2ZjRjOTJiMDMyYjg4MDRiYWIwNjBjYzk1Yjk2MCIsImlhdCI6MTc2OTI0NDMwOS4yNDEwNDcsIm5iZiI6MTc2OTI0NDMwOS4yNDEwNDksImV4cCI6NDkyMjg0NDMwOS4yMzMwNjMsInN1YiI6ImE1YzllNWQyLTVjNTAtNDBkZC1iY2VkLTkxOTcwYzBhMGZmOSIsInNjb3BlcyI6WyJjb25uZWN0Il0sImlzcyI6Imh0dHBzOi8vYmFja2VuZC1ldS5vcGVuZmllbGQuY2F0YXB1bHRzcG9ydHMuY29tIiwiY29tLmNhdGFwdWx0c3BvcnRzIjp7Im9wZW5maWVsZCI6eyJjdXN0b21lcnMiOlt7InJlbGF0aW9uIjoiYXV0aCIsImlkIjozMzUyfV19fX0.Lfp_UcL64eqdjLbCOk8Sqjoyz9XNzS0ai1bJLYQvDwU2r-WGLP6Z_t7kLjgmS2J5GrIPgw0UtpWe4G2ySqC607EoN3G0Z7diSJa5AYlYg7wwdPtMN0R8PgROu-2Kt3ls30eue58kl69EuQR2PwpqkBkYhGopaTfaOtS07pWsb8WtfKXUEIprBfiSpA1mkjfcQVhbcd7wEXEz6xVWFgfknIdYyHyclBCh5q63VakOEKLmt9y0v5WlP3Yw1Aw2jBDIfQITVSE4bpf_fdWau82xBElXwt8Sjublf0066k-b0HBqtOF2z52BjEN8xosZYAcZz0BDE8IwAQUC5hbr-Prnrs0VOm99HP9EGIbGJgeH0JOgITGC9wsuqGf4HsT2e0GIQ_VdUkLKXRBteXOSpciIlwXtGvxWC5Vci0qydJ_4uI-OOdWXhhck2xhSbVTko2CX16cMQ4_W2YEQjZuJN_rbURd1UE7jgKiBnQ5ZzRWqfIUjX6LBk4BQTBlrqjulV98QIAnuMto1OOJe79T8fqmtkEQwNjO8gsjQNmpNlRx48DXvWXEn85Y6M5ntjn29kJ3m6ik3uBmxzH9nBHRl7-lLRXErvt4mjP591btkQ2xRgFdSZjFtQa3cGYbyekh6OWNrq8c2lath2tA171fHdRTxnzKwfUUAwUi56kFx7C8DeHQ'
const catapultUrl = 'https://connect-eu.catapultsports.com/api/v6'
const activityId = '1468b9c4-0200-40b8-84ec-5975db52bb70'

async function test() {
    console.log('Testing variation 1: standard request')
    const res1 = await fetch(catapultUrl + '/stats', {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + api_token, 'Content-Type': 'application/json' },
        body: JSON.stringify({
            filter: [{ name: 'activity_id', comparison: '=', value: activityId }],
            group_by: ['athlete_id'],
            stats: ['total_distance']
        })
    })
    console.log('Status 1:', res1.status)
    if (!res1.ok) console.log('Error 1:', await res1.text())
    else console.log('Data 1:', await res1.json())

    console.log('\nTesting variation 2: simple group by period')
    const res2 = await fetch(catapultUrl + '/stats', {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + api_token, 'Content-Type': 'application/json' },
        body: JSON.stringify({
            filter: [{ name: 'activity_id', comparison: '=', value: activityId }],
            group_by: ['period_id', 'athlete_id'],
            stats: ['total_distance']
        })
    })
    console.log('Status 2:', res2.status)
    if (!res2.ok) console.log('Error 2:', await res2.text())
    else {
        const d = await res2.json()
        console.log('Data 2 count:', d.data?.length)
    }
}

test()
