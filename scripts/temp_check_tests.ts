
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

async function check() {
    const { data: config } = await supabase.from('integrations_config').select('*').eq('platform', 'vald').single();
    const { client_id, client_secret, tenant_id } = config.credentials;

    const authResponse = await fetch(`https://security.valdperformance.com/connect/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ grant_type: 'client_credentials', client_id, client_secret })
    });
    const authData = await authResponse.json();
    const headers = { 'Authorization': `Bearer ${authData.access_token}`, 'Accept': 'application/json' };

    const syncFrom = '2025-07-09T00:00:00Z';
    const url = `https://prd-euw-api-externalforceframe.valdperformance.com/tests/v2?tenantId=${tenant_id}&modifiedFromUtc=${syncFrom}`;

    const res = await fetch(url, { headers });
    const data = await res.json();
    const tests = data.tests || [];
    console.log(`First test date: ${tests[0].modifiedDateUtc}`);
    console.log(`Last test date: ${tests[tests.length - 1].modifiedDateUtc}`);
}

check();
