
import * as dotenv from 'dotenv'
dotenv.config({ path: '.env.local' })

async function testCatapultSync() {
    console.log('Testing Catapult Sync API...')
    const response = await fetch('http://localhost:3000/api/sync/catapult', {
        method: 'POST'
    })

    // Check if it's a redirect or something else
    if (response.status === 200) {
        const data = await response.json()
        console.log('Sync Response:', JSON.stringify(data, null, 2))
    } else {
        console.log('Status Code:', response.status)
        const text = await response.text()
        console.log('Response:', text.substring(0, 500))
    }
}

testCatapultSync()
