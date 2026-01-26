
import * as dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

async function testValdSync() {
    console.log('Testing VALD Sync API...')
    const response = await fetch('http://localhost:3000/api/sync/vald', {
        method: 'POST'
    })

    const data = await response.json()
    console.log('Sync Response:', JSON.stringify(data, null, 2))
}

testValdSync()
